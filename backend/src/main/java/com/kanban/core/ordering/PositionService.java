package com.kanban.core.ordering;

import com.kanban.core.error.BadRequestException;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Fractional-index arithmetic for ordered sibling groups (columns on a board,
 * cards in a column, items in a checklist).
 *
 * <p>A row's order is a {@code double}, not a contiguous rank. Dropping a row
 * between two neighbours stores the midpoint of their positions, so a drag
 * writes exactly one row instead of renumbering everything after it.
 *
 * <p>The cost is precision: each midpoint halves the gap, so a pathological
 * sequence of drops into the same slot eventually exhausts what a double can
 * represent. {@link #needsRebalance} detects that, and {@link #rebalance}
 * hands back evenly spread positions for the whole group — the one case where
 * a move does rewrite every sibling.
 */
@Service
public class PositionService {

    /** Spacing used when appending, and when spreading a rebalanced group. */
    public static final double STEP = 1000.0;

    /**
     * Gap below which a group is respread. Well above the point where doubles
     * actually collapse, so rebalancing happens on a comfortable schedule
     * rather than at the edge of precision loss.
     */
    public static final double MIN_GAP = 1e-6;

    /** Position for the first row of an empty group. */
    public double first() {
        return STEP;
    }

    /** Position after the last row, given the current maximum (null if empty). */
    public double append(Double currentMax) {
        return currentMax == null ? first() : currentMax + STEP;
    }

    /** Position before the first row, given the current minimum (null if empty). */
    public double prepend(Double currentMin) {
        return currentMin == null ? first() : currentMin - STEP;
    }

    /**
     * Position for a row dropped between two neighbours. Either bound may be
     * null, meaning "no neighbour on that side" — dropping at the head or tail
     * of the group.
     *
     * @throws BadRequestException if the neighbours are in the wrong order,
     *         which means the client sent ids that are not actually adjacent
     */
    public double between(Double before, Double after) {
        if (before == null && after == null) return first();
        if (before == null) return prepend(after);
        if (after == null) return append(before);
        if (before >= after) {
            throw new BadRequestException(
                    "Cannot place between positions " + before + " and " + after
                            + ": neighbours are not in ascending order");
        }
        return before + (after - before) / 2;
    }

    /**
     * Whether {@code positions} (ascending, as stored) has grown too tight to
     * keep splitting. Callers check this after a move and respread the group
     * when it returns true.
     */
    public boolean needsRebalance(List<Double> positions) {
        for (int i = 1; i < positions.size(); i++) {
            if (positions.get(i) - positions.get(i - 1) < MIN_GAP) return true;
        }
        return false;
    }

    /**
     * Evenly spread positions for a group of {@code size} rows, in their
     * current order: {@code STEP, 2*STEP, ...}. The caller applies these to the
     * rows it already holds in order.
     */
    public List<Double> rebalance(int size) {
        return java.util.stream.IntStream.rangeClosed(1, size)
                .mapToObj(i -> i * STEP)
                .toList();
    }
}
