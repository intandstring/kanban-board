package com.kanban.modules.board;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * @param labelIds ids into the board's {@code labels}; the frontend resolves
 *                 name and colour locally rather than repeating them per card
 * @param checklist the full items, not a count — the card dialog opens from the
 *                 cached tree without a follow-up request
 */
public record CardDto(
        Long id,
        Long columnId,
        String title,
        String description,
        String priority,
        LocalDate dueDate,
        double position,
        Instant createdAt,
        Instant completedAt,
        List<Long> labelIds,
        List<ChecklistItemDto> checklist) {

    static CardDto from(Card card, List<Long> labelIds, List<ChecklistItemDto> checklist) {
        return new CardDto(
                card.getId(),
                card.getColumnId(),
                card.getTitle(),
                card.getDescription(),
                card.getPriority(),
                card.getDueDate(),
                card.getPosition(),
                card.getCreatedAt(),
                card.getCompletedAt(),
                labelIds,
                checklist);
    }
}
