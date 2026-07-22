package com.kanban.modules.board;

import jakarta.validation.constraints.NotNull;

/**
 * Where a card landed: the destination column plus its new neighbours. The
 * client knows what it dropped between; the server owns the arithmetic.
 *
 * <p>Both neighbours null means the destination column was empty. A null
 * {@code beforeId} means it landed at the top, a null {@code afterId} at the
 * bottom.
 */
public record CardMoveRequest(@NotNull Long columnId, Long beforeId, Long afterId) {
}
