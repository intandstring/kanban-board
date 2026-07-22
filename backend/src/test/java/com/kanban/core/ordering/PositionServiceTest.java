package com.kanban.core.ordering;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.kanban.core.error.BadRequestException;
import java.util.List;
import org.junit.jupiter.api.Test;

class PositionServiceTest {

    private final PositionService positions = new PositionService();

    @Test
    void firstRowOfAnEmptyGroupGetsTheStep() {
        assertThat(positions.append(null)).isEqualTo(PositionService.STEP);
        assertThat(positions.prepend(null)).isEqualTo(PositionService.STEP);
        assertThat(positions.between(null, null)).isEqualTo(PositionService.STEP);
    }

    @Test
    void appendAndPrependStepPastTheEdges() {
        assertThat(positions.append(1000.0)).isEqualTo(2000.0);
        assertThat(positions.prepend(1000.0)).isEqualTo(0.0);
    }

    @Test
    void dropBetweenNeighboursTakesTheMidpoint() {
        assertThat(positions.between(1000.0, 2000.0)).isEqualTo(1500.0);
    }

    @Test
    void dropAtAnEdgeUsesOnlyTheNeighbourItHas() {
        assertThat(positions.between(null, 1000.0)).isEqualTo(0.0);
        assertThat(positions.between(3000.0, null)).isEqualTo(4000.0);
    }

    /** Neighbours out of order means the client sent ids that are not adjacent. */
    @Test
    void neighboursInTheWrongOrderAreRejected() {
        assertThatThrownBy(() -> positions.between(2000.0, 1000.0))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("ascending");
        assertThatThrownBy(() -> positions.between(1000.0, 1000.0))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void comfortableGapsNeedNoRebalance() {
        assertThat(positions.needsRebalance(List.of(1000.0, 2000.0, 3000.0))).isFalse();
        assertThat(positions.needsRebalance(List.of())).isFalse();
        assertThat(positions.needsRebalance(List.of(1000.0))).isFalse();
    }

    @Test
    void collapsedGapsNeedRebalance() {
        assertThat(positions.needsRebalance(List.of(1000.0, 1000.0 + 1e-9, 2000.0))).isTrue();
    }

    /**
     * The failure mode fractional indexing is prone to: dropping into the same
     * slot over and over halves the gap each time. The service must notice
     * before doubles stop being able to represent the split.
     */
    @Test
    void repeatedMidpointInsertsEventuallyTriggerRebalance() {
        double low = 1000.0;
        double high = 2000.0;
        int splits = 0;
        while (!positions.needsRebalance(List.of(low, high)) && splits < 200) {
            high = positions.between(low, high);
            splits++;
        }

        assertThat(positions.needsRebalance(List.of(low, high))).isTrue();
        // Doubles have ~52 bits of mantissa, so the collapse must be detected
        // well inside that budget rather than at the precision cliff.
        assertThat(splits).isLessThan(52);
    }

    @Test
    void rebalanceSpreadsAGroupEvenlyAndAscending() {
        List<Double> spread = positions.rebalance(4);

        assertThat(spread).containsExactly(1000.0, 2000.0, 3000.0, 4000.0);
        assertThat(positions.needsRebalance(spread)).isFalse();
    }
}
