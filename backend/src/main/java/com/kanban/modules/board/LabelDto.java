package com.kanban.modules.board;

public record LabelDto(Long id, String name, String color) {

    static LabelDto from(Label label) {
        return new LabelDto(label.getId(), label.getName(), label.getColor());
    }
}
