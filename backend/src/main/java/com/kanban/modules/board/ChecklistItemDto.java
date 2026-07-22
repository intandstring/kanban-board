package com.kanban.modules.board;

public record ChecklistItemDto(Long id, String text, boolean done, double position) {

    static ChecklistItemDto from(ChecklistItem item) {
        return new ChecklistItemDto(
                item.getId(), item.getText(), item.isDone(), item.getPosition());
    }
}
