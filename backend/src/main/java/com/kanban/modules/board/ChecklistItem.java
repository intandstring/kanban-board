package com.kanban.modules.board;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "checklist_item")
public class ChecklistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "card_id", nullable = false)
    private Long cardId;

    @Column(nullable = false, length = 300)
    private String text;

    @Column(nullable = false)
    private boolean done;

    /** Fractional index within the card — see PositionService. */
    @Column(nullable = false)
    private double position;

    protected ChecklistItem() {
    }

    public ChecklistItem(Long cardId, String text, boolean done, double position) {
        this.cardId = cardId;
        this.text = text;
        this.done = done;
        this.position = position;
    }

    public void update(String text, boolean done) {
        this.text = text;
        this.done = done;
    }

    public Long getId() {
        return id;
    }

    public Long getCardId() {
        return cardId;
    }

    public String getText() {
        return text;
    }

    public boolean isDone() {
        return done;
    }

    public double getPosition() {
        return position;
    }
}
