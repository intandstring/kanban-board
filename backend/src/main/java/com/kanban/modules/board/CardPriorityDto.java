package com.kanban.modules.board;

/** The shared lookup shape plus the colour the frontend renders the badge in. */
public record CardPriorityDto(
        String code, String label, int sortOrder, boolean isDefault, String color) {

    static CardPriorityDto from(CardPriority priority) {
        return new CardPriorityDto(
                priority.getCode(),
                priority.getLabel(),
                priority.getSortOrder(),
                priority.isDefault(),
                priority.getColor());
    }
}
