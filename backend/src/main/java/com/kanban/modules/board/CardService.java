package com.kanban.modules.board;

import com.kanban.core.error.BadRequestException;
import com.kanban.core.error.NotFoundException;
import com.kanban.core.ordering.PositionService;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cards, their labels, and their checklists. */
@Service
@Transactional
public class CardService {

    private final CardRepository cards;
    private final BoardColumnRepository columns;
    private final LabelRepository labels;
    private final CardLabelRepository cardLabels;
    private final ChecklistItemRepository checklistItems;
    private final CardPriorityRepository priorities;
    private final PositionService positions;

    public CardService(CardRepository cards, BoardColumnRepository columns, LabelRepository labels,
                       CardLabelRepository cardLabels, ChecklistItemRepository checklistItems,
                       CardPriorityRepository priorities, PositionService positions) {
        this.cards = cards;
        this.columns = columns;
        this.labels = labels;
        this.cardLabels = cardLabels;
        this.checklistItems = checklistItems;
        this.priorities = priorities;
        this.positions = positions;
    }

    // ---- cards -----------------------------------------------------------

    public CardDto createCard(CardRequest request) {
        BoardColumn column = requireColumn(request.columnId());
        double position = positions.append(
                cards.findByColumnIdOrderByPositionAsc(column.getId()).stream()
                        .map(Card::getPosition)
                        .max(Double::compare)
                        .orElse(null));

        Card card = cards.save(new Card(
                column.getId(),
                request.title(),
                request.description(),
                resolvePriority(request.priority()),
                request.dueDate(),
                position));
        card.markCompleted(isLastColumn(column));
        return toDto(card);
    }

    public CardDto updateCard(Long id, CardUpdateRequest request) {
        Card card = requireCard(id);
        card.update(
                request.title(),
                request.description(),
                resolvePriority(request.priority()),
                request.dueDate());
        return toDto(card);
    }

    public void deleteCard(Long id) {
        cards.delete(requireCard(id));
    }

    /**
     * Moves a card to a column and a slot named by its new neighbours. Returns
     * the destination column's cards, since a rebalance may have repositioned
     * all of them.
     */
    public List<CardDto> moveCard(Long id, CardMoveRequest request) {
        Card card = requireCard(id);
        BoardColumn destination = requireColumn(request.columnId());

        Double before = neighbourPosition(request.beforeId(), destination.getId(), id);
        Double after = neighbourPosition(request.afterId(), destination.getId(), id);

        card.moveTo(destination.getId(), positions.between(before, after));
        card.markCompleted(isLastColumn(destination));
        cards.flush();

        rebalanceColumn(destination.getId());
        return cards.findByColumnIdOrderByPositionAsc(destination.getId()).stream()
                .map(this::toDto)
                .toList();
    }

    /** Used by the calendar view, where a drag changes the date and nothing else. */
    public CardDto rescheduleCard(Long id, CardRescheduleRequest request) {
        Card card = requireCard(id);
        card.reschedule(request.dueDate());
        return toDto(card);
    }

    // ---- labels ----------------------------------------------------------

    public CardDto attachLabel(Long cardId, Long labelId) {
        Card card = requireCard(cardId);
        Label label = labels.findById(labelId)
                .orElseThrow(() -> new NotFoundException("Label " + labelId + " not found"));

        BoardColumn column = requireColumn(card.getColumnId());
        if (!label.getBoardId().equals(column.getBoardId())) {
            throw new BadRequestException("Label " + labelId + " belongs to a different board");
        }
        // Re-attaching an existing label is a no-op rather than an error: the
        // UI toggles labels, and a double click should not 400.
        if (currentLabelIds(cardId).contains(labelId)) {
            return toDto(card);
        }
        cardLabels.save(new CardLabel(cardId, labelId));
        cardLabels.flush();
        return toDto(card);
    }

    public CardDto detachLabel(Long cardId, Long labelId) {
        Card card = requireCard(cardId);
        cardLabels.deleteByIdCardIdAndIdLabelId(cardId, labelId);
        cardLabels.flush();
        return toDto(card);
    }

    // ---- checklist -------------------------------------------------------

    public ChecklistItemDto addChecklistItem(Long cardId, ChecklistItemRequest request) {
        requireCard(cardId);
        double position = positions.append(checklistItems
                .findFirstByCardIdOrderByPositionDesc(cardId)
                .map(ChecklistItem::getPosition)
                .orElse(null));
        ChecklistItem item = checklistItems.save(
                new ChecklistItem(cardId, request.text(), request.done(), position));
        return ChecklistItemDto.from(item);
    }

    public ChecklistItemDto updateChecklistItem(Long id, ChecklistItemRequest request) {
        ChecklistItem item = checklistItems.findById(id)
                .orElseThrow(() -> new NotFoundException("Checklist item " + id + " not found"));
        item.update(request.text(), request.done());
        return ChecklistItemDto.from(item);
    }

    public void deleteChecklistItem(Long id) {
        ChecklistItem item = checklistItems.findById(id)
                .orElseThrow(() -> new NotFoundException("Checklist item " + id + " not found"));
        checklistItems.delete(item);
    }

    // ---- internals -------------------------------------------------------

    private Card requireCard(Long id) {
        return cards.findById(id).orElseThrow(() -> new NotFoundException("Card " + id + " not found"));
    }

    private BoardColumn requireColumn(Long id) {
        return columns.findById(id)
                .orElseThrow(() -> new NotFoundException("Column " + id + " not found"));
    }

    /** Position of a named neighbour, checked to be in the destination column. */
    private Double neighbourPosition(Long neighbourId, Long columnId, Long movedId) {
        if (neighbourId == null) return null;
        if (neighbourId.equals(movedId)) {
            throw new BadRequestException("A card cannot be its own neighbour");
        }
        Card neighbour = requireCard(neighbourId);
        if (!neighbour.getColumnId().equals(columnId)) {
            throw new BadRequestException(
                    "Card " + neighbourId + " is not in column " + columnId);
        }
        return neighbour.getPosition();
    }

    private void rebalanceColumn(Long columnId) {
        List<Card> ordered = cards.findByColumnIdOrderByPositionAsc(columnId);
        List<Double> current = ordered.stream().map(Card::getPosition).toList();
        if (!positions.needsRebalance(current)) return;

        List<Double> spread = positions.rebalance(ordered.size());
        for (int i = 0; i < ordered.size(); i++) {
            Card card = ordered.get(i);
            card.moveTo(card.getColumnId(), spread.get(i));
        }
        cards.flush();
    }

    /** The rightmost column of a board is its terminal one — cards there are done. */
    private boolean isLastColumn(BoardColumn column) {
        return columns.findFirstByBoardIdOrderByPositionDesc(column.getBoardId())
                .map(last -> last.getId().equals(column.getId()))
                .orElse(false);
    }

    private String resolvePriority(String requested) {
        if (requested == null || requested.isBlank()) {
            return priorities.findAllByOrderBySortOrderAsc().stream()
                    .filter(CardPriority::isDefault)
                    .findFirst()
                    .map(CardPriority::getCode)
                    .orElse(CardPriority.DEFAULT);
        }
        if (!priorities.existsById(requested)) {
            throw new BadRequestException("Unknown priority '" + requested + "'");
        }
        return requested;
    }

    private List<Long> currentLabelIds(Long cardId) {
        return cardLabels.findByIdCardIdIn(List.of(cardId)).stream()
                .map(CardLabel::getLabelId)
                .toList();
    }

    private CardDto toDto(Card card) {
        cards.flush();
        List<ChecklistItemDto> checklist = checklistItems
                .findByCardIdOrderByPositionAsc(card.getId()).stream()
                .map(ChecklistItemDto::from)
                .toList();
        List<Long> labelIds = currentLabelIds(card.getId()).stream()
                .sorted(Comparator.naturalOrder())
                .toList();
        return CardDto.from(card, labelIds, checklist);
    }
}
