package com.kanban.modules.board;

import com.kanban.core.lookup.LookupEntry;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * Priority levels, owned by the database. Adding one is an INSERT in a new
 * migration, not a code change — nothing branches on a specific level.
 */
@Entity
@Table(name = "card_priority")
public class CardPriority extends LookupEntry {

    /** Applied to a new card when the request does not name a priority. */
    public static final String DEFAULT = "MEDIUM";

    @Column(nullable = false, length = 16)
    private String color;

    protected CardPriority() {
    }

    public String getColor() {
        return color;
    }
}
