package com.kanban.modules.board;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CardRepository extends JpaRepository<Card, Long> {

    List<Card> findByColumnIdOrderByPositionAsc(Long columnId);

    /** One query for the whole board tree — the cards of every column at once. */
    List<Card> findByColumnIdInOrderByPositionAsc(Collection<Long> columnIds);

    long countByColumnId(Long columnId);
}
