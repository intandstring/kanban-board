package com.kanban.modules.board;

import java.util.List;

/**
 * A board and everything on it, returned whole by {@code GET /api/boards/{id}}.
 *
 * <p>The board, table, and calendar views all render from this one cached
 * object, so switching views never triggers a fetch. Nothing here is lazy or
 * paged — a personal board is small, and the single-response contract is what
 * keeps the three views consistent with each other.
 */
public record BoardTreeDto(Long id, String name, List<ColumnDto> columns, List<LabelDto> labels) {
}
