package com.kanban.modules.board;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CardPriorityRepository extends JpaRepository<CardPriority, String> {

    List<CardPriority> findAllByOrderBySortOrderAsc();
}
