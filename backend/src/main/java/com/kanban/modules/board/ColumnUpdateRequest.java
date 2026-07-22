package com.kanban.modules.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** A column's editable fields. Position changes go through the move endpoint. */
public record ColumnUpdateRequest(
        @NotBlank @Size(max = 120) String name,
        @Positive Integer wipLimit) {
}
