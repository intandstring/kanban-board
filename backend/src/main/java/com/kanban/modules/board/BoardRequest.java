package com.kanban.modules.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BoardRequest(@NotBlank @Size(max = 120) String name) {
}
