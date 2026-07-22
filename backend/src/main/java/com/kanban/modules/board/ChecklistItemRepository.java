package com.kanban.modules.board;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChecklistItemRepository extends JpaRepository<ChecklistItem, Long> {

    List<ChecklistItem> findByCardIdOrderByPositionAsc(Long cardId);

    /** One query for the whole board tree — every card's checklist at once. */
    List<ChecklistItem> findByCardIdInOrderByPositionAsc(Collection<Long> cardIds);

    Optional<ChecklistItem> findFirstByCardIdOrderByPositionDesc(Long cardId);
}
