package com.kanban.modules.board;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A column on a board. Named BoardColumn because {@code Column} is taken by
 * JPA, and the table is {@code board_column} because {@code column} is a
 * reserved word in SQL.
 */
@Entity
@Table(name = "board_column")
public class BoardColumn {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "board_id", nullable = false)
    private Long boardId;

    @Column(nullable = false, length = 120)
    private String name;

    /** Fractional index within the board — see PositionService. */
    @Column(nullable = false)
    private double position;

    /** Null means no limit. Advisory: the API never rejects a move over it. */
    @Column(name = "wip_limit")
    private Integer wipLimit;

    protected BoardColumn() {
    }

    public BoardColumn(Long boardId, String name, double position, Integer wipLimit) {
        this.boardId = boardId;
        this.name = name;
        this.position = position;
        this.wipLimit = wipLimit;
    }

    public void update(String name, Integer wipLimit) {
        this.name = name;
        this.wipLimit = wipLimit;
    }

    public void moveTo(double position) {
        this.position = position;
    }

    public Long getId() {
        return id;
    }

    public Long getBoardId() {
        return boardId;
    }

    public String getName() {
        return name;
    }

    public double getPosition() {
        return position;
    }

    public Integer getWipLimit() {
        return wipLimit;
    }
}
