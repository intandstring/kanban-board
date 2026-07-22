package com.kanban.modules.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * @param priority a {@code card_priority} code; null falls back to the lookup
 *                 table's default row
 */
public record CardRequest(
        @NotNull Long columnId,
        @NotBlank @Size(max = 200) String title,
        String description,
        @Size(max = 16) String priority,
        LocalDate dueDate) {
}
