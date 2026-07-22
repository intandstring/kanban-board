package com.kanban.modules.board;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BoardColumnRepository extends JpaRepository<BoardColumn, Long> {

    List<BoardColumn> findByBoardIdOrderByPositionAsc(Long boardId);

    Optional<BoardColumn> findFirstByBoardIdOrderByPositionDesc(Long boardId);
}
