package com.kanban.modules.board;

import com.kanban.modules.board.CardLabel.CardLabelId;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CardLabelRepository extends JpaRepository<CardLabel, CardLabelId> {

    /** One query for the whole board tree — every card's labels at once. */
    List<CardLabel> findByIdCardIdIn(Collection<Long> cardIds);

    void deleteByIdCardIdAndIdLabelId(Long cardId, Long labelId);
}
