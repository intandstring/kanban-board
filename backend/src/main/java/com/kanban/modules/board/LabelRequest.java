package com.kanban.modules.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record LabelRequest(
        @NotNull Long boardId,
        @NotBlank @Size(max = 64) String name,
        @NotBlank @Size(max = 16) String color) {
}
