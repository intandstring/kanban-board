package com.kanban.modules.board;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * A card's editable fields. Column and position changes go through the move
 * endpoint, so a title edit can never reorder the board by accident.
 */
public record CardUpdateRequest(
        @NotBlank @Size(max = 200) String title,
        String description,
        @Size(max = 16) String priority,
        LocalDate dueDate) {
}
