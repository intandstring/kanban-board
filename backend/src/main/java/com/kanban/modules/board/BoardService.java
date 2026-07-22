package com.kanban.modules.board;

import com.kanban.core.error.BadRequestException;
import com.kanban.core.error.NotFoundException;
import com.kanban.core.ordering.PositionService;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Boards, their columns, and their labels. Cards live in {@link CardService}. */
@Service
@Transactional
public class BoardService {

    private final BoardRepository boards;
    private final BoardColumnRepository columns;
    private final CardRepository cards;
    private final CardLabelRepository cardLabels;
    private final ChecklistItemRepository checklistItems;
    private final LabelRepository labels;
    private final CardPriorityRepository priorities;
    private final PositionService positions;

    public BoardService(BoardRepository boards, BoardColumnRepository columns, CardRepository cards,
                        CardLabelRepository cardLabels, ChecklistItemRepository checklistItems,
                        LabelRepository labels, CardPriorityRepository priorities,
                        PositionService positions) {
        this.boards = boards;
        this.columns = columns;
        this.cards = cards;
        this.cardLabels = cardLabels;
        this.checklistItems = checklistItems;
        this.labels = labels;
        this.priorities = priorities;
        this.positions = positions;
    }

    // ---- boards ----------------------------------------------------------

    @Transactional(readOnly = true)
    public List<BoardSummaryDto> listBoards() {
        return boards.findAllByOrderBySortOrderAscIdAsc().stream().map(BoardSummaryDto::from).toList();
    }

    /**
     * The whole board in one response: four queries regardless of how many
     * cards there are, then assembled in memory. Every view renders from this.
     */
    @Transactional(readOnly = true)
    public BoardTreeDto getTree(Long boardId) {
        Board board = requireBoard(boardId);

        List<BoardColumn> boardColumns = columns.findByBoardIdOrderByPositionAsc(boardId);
        List<Long> columnIds = boardColumns.stream().map(BoardColumn::getId).toList();

        List<Card> boardCards = columnIds.isEmpty()
                ? List.of()
                : cards.findByColumnIdInOrderByPositionAsc(columnIds);
        List<Long> cardIds = boardCards.stream().map(Card::getId).toList();

        Map<Long, List<Long>> labelsByCard = cardIds.isEmpty()
                ? Map.of()
                : cardLabels.findByIdCardIdIn(cardIds).stream()
                        .collect(Collectors.groupingBy(
                                CardLabel::getCardId,
                                Collectors.mapping(CardLabel::getLabelId, Collectors.toList())));

        Map<Long, List<ChecklistItemDto>> checklistByCard = cardIds.isEmpty()
                ? Map.of()
                : checklistItems.findByCardIdInOrderByPositionAsc(cardIds).stream()
                        .collect(Collectors.groupingBy(
                                ChecklistItem::getCardId,
                                Collectors.mapping(ChecklistItemDto::from, Collectors.toList())));

        Map<Long, List<CardDto>> cardsByColumn = boardCards.stream()
                .map(card -> CardDto.from(
                        card,
                        labelsByCard.getOrDefault(card.getId(), List.of()),
                        checklistByCard.getOrDefault(card.getId(), List.of())))
                .collect(Collectors.groupingBy(CardDto::columnId));

        List<ColumnDto> columnDtos = boardColumns.stream()
                .map(column -> new ColumnDto(
                        column.getId(),
                        column.getName(),
                        column.getPosition(),
                        column.getWipLimit(),
                        cardsByColumn.getOrDefault(column.getId(), List.of())))
                .toList();

        return new BoardTreeDto(
                board.getId(),
                board.getName(),
                columnDtos,
                labels.findByBoardIdOrderByNameAsc(boardId).stream().map(LabelDto::from).toList());
    }

    public BoardSummaryDto createBoard(BoardRequest request) {
        int nextOrder = boards.findAllByOrderBySortOrderAscIdAsc().stream()
                .mapToInt(Board::getSortOrder)
                .max()
                .orElse(-1) + 1;
        return BoardSummaryDto.from(boards.save(new Board(request.name(), nextOrder)));
    }

    public BoardSummaryDto renameBoard(Long id, BoardRequest request) {
        Board board = requireBoard(id);
        board.rename(request.name());
        return BoardSummaryDto.from(board);
    }

    public void deleteBoard(Long id) {
        boards.delete(requireBoard(id));
    }

    // ---- columns ---------------------------------------------------------

    public ColumnDto createColumn(ColumnRequest request) {
        requireBoard(request.boardId());
        double position = positions.append(columns
                .findFirstByBoardIdOrderByPositionDesc(request.boardId())
                .map(BoardColumn::getPosition)
                .orElse(null));
        BoardColumn column = columns.save(
                new BoardColumn(request.boardId(), request.name(), position, request.wipLimit()));
        // A new last column changes which cards count as done.
        refreshCompletion(request.boardId());
        return toDto(column, List.of());
    }

    public ColumnDto updateColumn(Long id, ColumnUpdateRequest request) {
        BoardColumn column = requireColumn(id);
        column.update(request.name(), request.wipLimit());
        return toDto(column, List.of());
    }

    public void deleteColumn(Long id) {
        BoardColumn column = requireColumn(id);
        Long boardId = column.getBoardId();
        columns.delete(column);
        columns.flush();
        refreshCompletion(boardId);
    }

    /**
     * Reorders a column by naming its new neighbours. Returns the whole board's
     * columns because a rebalance may have repositioned all of them.
     */
    public List<ColumnDto> moveColumn(Long id, ColumnMoveRequest request) {
        BoardColumn column = requireColumn(id);
        Long boardId = column.getBoardId();

        Double before = neighbourPosition(request.beforeId(), boardId, id);
        Double after = neighbourPosition(request.afterId(), boardId, id);
        column.moveTo(positions.between(before, after));
        columns.flush();

        rebalanceColumns(boardId);
        refreshCompletion(boardId);
        return columns.findByBoardIdOrderByPositionAsc(boardId).stream()
                .map(c -> toDto(c, List.of()))
                .toList();
    }

    // ---- labels ----------------------------------------------------------

    @Transactional(readOnly = true)
    public List<LabelDto> listLabels(Long boardId) {
        requireBoard(boardId);
        return labels.findByBoardIdOrderByNameAsc(boardId).stream().map(LabelDto::from).toList();
    }

    public LabelDto createLabel(LabelRequest request) {
        requireBoard(request.boardId());
        if (labels.existsByBoardIdAndNameIgnoreCase(request.boardId(), request.name())) {
            throw new BadRequestException("Label '" + request.name() + "' already exists on this board");
        }
        return LabelDto.from(
                labels.save(new Label(request.boardId(), request.name(), request.color())));
    }

    public LabelDto updateLabel(Long id, LabelRequest request) {
        Label label = labels.findById(id)
                .orElseThrow(() -> new NotFoundException("Label " + id + " not found"));
        label.update(request.name(), request.color());
        return LabelDto.from(label);
    }

    public void deleteLabel(Long id) {
        Label label = labels.findById(id)
                .orElseThrow(() -> new NotFoundException("Label " + id + " not found"));
        labels.delete(label);
    }

    // ---- lookups ---------------------------------------------------------

    @Transactional(readOnly = true)
    public List<CardPriorityDto> listPriorities() {
        return priorities.findAllByOrderBySortOrderAsc().stream().map(CardPriorityDto::from).toList();
    }

    // ---- internals -------------------------------------------------------

    private Board requireBoard(Long id) {
        return boards.findById(id)
                .orElseThrow(() -> new NotFoundException("Board " + id + " not found"));
    }

    private BoardColumn requireColumn(Long id) {
        return columns.findById(id)
                .orElseThrow(() -> new NotFoundException("Column " + id + " not found"));
    }

    /** Position of a named neighbour, checked to be a sibling and not the moved column itself. */
    private Double neighbourPosition(Long neighbourId, Long boardId, Long movedId) {
        if (neighbourId == null) return null;
        if (neighbourId.equals(movedId)) {
            throw new BadRequestException("A column cannot be its own neighbour");
        }
        BoardColumn neighbour = requireColumn(neighbourId);
        if (!neighbour.getBoardId().equals(boardId)) {
            throw new BadRequestException("Column " + neighbourId + " is on a different board");
        }
        return neighbour.getPosition();
    }

    private void rebalanceColumns(Long boardId) {
        List<BoardColumn> ordered = columns.findByBoardIdOrderByPositionAsc(boardId);
        List<Double> current = ordered.stream().map(BoardColumn::getPosition).toList();
        if (!positions.needsRebalance(current)) return;

        List<Double> spread = positions.rebalance(ordered.size());
        for (int i = 0; i < ordered.size(); i++) {
            ordered.get(i).moveTo(spread.get(i));
        }
        columns.flush();
    }

    /**
     * Restamps {@code completed_at} across a board after its column layout
     * changed. A card is done when it sits in the rightmost column, so adding,
     * moving, or deleting a column can change the answer for every card.
     */
    private void refreshCompletion(Long boardId) {
        List<BoardColumn> ordered = columns.findByBoardIdOrderByPositionAsc(boardId);
        if (ordered.isEmpty()) return;

        Long lastColumnId = ordered.stream()
                .max(Comparator.comparingDouble(BoardColumn::getPosition))
                .orElseThrow()
                .getId();
        List<Long> columnIds = ordered.stream().map(BoardColumn::getId).toList();
        cards.findByColumnIdInOrderByPositionAsc(columnIds)
                .forEach(card -> card.markCompleted(card.getColumnId().equals(lastColumnId)));
    }

    private ColumnDto toDto(BoardColumn column, List<CardDto> cardDtos) {
        return new ColumnDto(
                column.getId(),
                column.getName(),
                column.getPosition(),
                column.getWipLimit(),
                cardDtos);
    }
}
