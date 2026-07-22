package com.kanban.modules.board;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LabelRepository extends JpaRepository<Label, Long> {

    List<Label> findByBoardIdOrderByNameAsc(Long boardId);

    boolean existsByBoardIdAndNameIgnoreCase(Long boardId, String name);
}
