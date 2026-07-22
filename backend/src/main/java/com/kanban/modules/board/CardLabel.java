package com.kanban.modules.board;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.Objects;

/**
 * The card↔label join, modelled explicitly rather than as {@code @ManyToMany}.
 * The board tree loads every card's labels in one query keyed by card id, which
 * is awkward to express through an association and easy to express here.
 */
@Entity
@Table(name = "card_label")
public class CardLabel {

    @EmbeddedId
    private CardLabelId id;

    protected CardLabel() {
    }

    public CardLabel(Long cardId, Long labelId) {
        this.id = new CardLabelId(cardId, labelId);
    }

    public Long getCardId() {
        return id.getCardId();
    }

    public Long getLabelId() {
        return id.getLabelId();
    }

    @Embeddable
    public static class CardLabelId implements Serializable {

        private Long cardId;
        private Long labelId;

        protected CardLabelId() {
        }

        CardLabelId(Long cardId, Long labelId) {
            this.cardId = cardId;
            this.labelId = labelId;
        }

        Long getCardId() {
            return cardId;
        }

        Long getLabelId() {
            return labelId;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof CardLabelId that)) return false;
            return Objects.equals(cardId, that.cardId) && Objects.equals(labelId, that.labelId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(cardId, labelId);
        }
    }
}
