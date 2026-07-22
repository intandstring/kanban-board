package com.kanban.modules.board;

import java.time.Instant;

/** A board without its contents — what the board switcher lists. */
public record BoardSummaryDto(Long id, String name, int sortOrder, Instant createdAt) {

    static BoardSummaryDto from(Board board) {
        return new BoardSummaryDto(
                board.getId(), board.getName(), board.getSortOrder(), board.getCreatedAt());
    }
}
