package com.kanban.modules.board;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "card")
public class Card {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "column_id", nullable = false)
    private Long columnId;

    @Column(nullable = false, length = 200)
    private String title;

    /** Markdown. */
    @Column(columnDefinition = "text")
    private String description;

    // Code validated against the card_priority lookup table.
    @Column(nullable = false, length = 16)
    private String priority;

    @Column(name = "due_date")
    private LocalDate dueDate;

    /** Fractional index within the column — see PositionService. */
    @Column(nullable = false)
    private double position;

    /**
     * Set here rather than left to the column default, so the row we hand back
     * from a POST carries the timestamp without a re-read.
     */
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /**
     * Set when the card lands in the board's last column, cleared when it
     * leaves. The board has no explicit "done" flag, so the rightmost column
     * is the terminal one by convention.
     */
    @Column(name = "completed_at")
    private Instant completedAt;

    protected Card() {
    }

    public Card(Long columnId, String title, String description, String priority,
                LocalDate dueDate, double position) {
        this.columnId = columnId;
        this.title = title;
        this.description = description;
        this.priority = priority;
        this.dueDate = dueDate;
        this.position = position;
        this.createdAt = Instant.now();
    }

    public void update(String title, String description, String priority, LocalDate dueDate) {
        this.title = title;
        this.description = description;
        this.priority = priority;
        this.dueDate = dueDate;
    }

    public void moveTo(Long columnId, double position) {
        this.columnId = columnId;
        this.position = position;
    }

    public void reschedule(LocalDate dueDate) {
        this.dueDate = dueDate;
    }

    public void markCompleted(boolean completed) {
        if (completed && completedAt == null) {
            this.completedAt = Instant.now();
        } else if (!completed) {
            this.completedAt = null;
        }
    }

    public Long getId() {
        return id;
    }

    public Long getColumnId() {
        return columnId;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public String getPriority() {
        return priority;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public double getPosition() {
        return position;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }
}
