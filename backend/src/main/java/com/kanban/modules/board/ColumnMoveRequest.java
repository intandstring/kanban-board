package com.kanban.modules.board;

/**
 * Where a column landed, named by its new neighbours rather than by a position.
 * The client knows what it dropped between; the server owns the arithmetic.
 *
 * <p>Both null means the board had no other columns. A null {@code beforeId}
 * means it landed first, a null {@code afterId} means it landed last.
 */
public record ColumnMoveRequest(Long beforeId, Long afterId) {
}
