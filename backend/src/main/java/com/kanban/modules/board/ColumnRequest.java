package com.kanban.modules.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * @param wipLimit null means no limit
 */
public record ColumnRequest(
        @NotNull Long boardId,
        @NotBlank @Size(max = 120) String name,
        @Positive Integer wipLimit) {
}
