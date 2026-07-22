package com.kanban.modules.board;

import java.time.LocalDate;

/**
 * A calendar drag. Null clears the date, returning the card to the unscheduled
 * rail — so this is deliberately not {@code @NotNull}.
 */
public record CardRescheduleRequest(LocalDate dueDate) {
}
