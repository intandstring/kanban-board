package com.kanban.modules.board;

import java.util.List;

public record ColumnDto(
        Long id,
        String name,
        double position,
        Integer wipLimit,
        List<CardDto> cards) {
}
