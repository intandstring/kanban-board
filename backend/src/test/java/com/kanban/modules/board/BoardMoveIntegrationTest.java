package com.kanban.modules.board;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.kanban.core.error.BadRequestException;
import com.kanban.core.ordering.PositionService;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Move semantics against a real Postgres. Ordering is the one piece of this
 * backend with arithmetic worth distrusting, so it is exercised end to end —
 * service, JPA, and schema — rather than against mocked repositories.
 */
@SpringBootTest
@Testcontainers
class BoardMoveIntegrationTest {

    @Container
    private static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired
    private BoardService boardService;

    @Autowired
    private CardService cardService;

    @Autowired
    private CardRepository cards;

    @Autowired
    private BoardColumnRepository columns;

    private Long boardId;
    private Long todo;
    private Long doing;
    private Long done;

    @BeforeEach
    void freshBoard() {
        boardId = boardService.createBoard(new BoardRequest("Test board")).id();
        todo = boardService.createColumn(new ColumnRequest(boardId, "Todo", null)).id();
        doing = boardService.createColumn(new ColumnRequest(boardId, "Doing", 3)).id();
        done = boardService.createColumn(new ColumnRequest(boardId, "Done", null)).id();
    }

    private Long addCard(Long columnId, String title) {
        return cardService.createCard(new CardRequest(columnId, title, null, null, null)).id();
    }

    private List<String> titlesIn(Long columnId) {
        return cards.findByColumnIdOrderByPositionAsc(columnId).stream()
                .map(Card::getTitle)
                .toList();
    }

    // ---- ordering --------------------------------------------------------

    @Test
    void newCardsAppendInCreationOrder() {
        addCard(todo, "A");
        addCard(todo, "B");
        addCard(todo, "C");

        assertThat(titlesIn(todo)).containsExactly("A", "B", "C");
    }

    @Test
    void aCardDroppedBetweenTwoNeighboursLandsBetweenThem() {
        Long a = addCard(todo, "A");
        Long b = addCard(todo, "B");
        addCard(todo, "C");

        // Drag C up between A and B.
        Long c = cards.findByColumnIdOrderByPositionAsc(todo).get(2).getId();
        cardService.moveCard(c, new CardMoveRequest(todo, a, b));

        assertThat(titlesIn(todo)).containsExactly("A", "C", "B");
    }

    /**
     * The payoff of fractional indexing: a reorder must not renumber the rows
     * it did not touch.
     */
    @Test
    void aMoveWritesOnlyTheMovedRow() {
        Long a = addCard(todo, "A");
        Long b = addCard(todo, "B");
        Long c = addCard(todo, "C");
        double posA = cards.findById(a).orElseThrow().getPosition();
        double posB = cards.findById(b).orElseThrow().getPosition();

        cardService.moveCard(c, new CardMoveRequest(todo, a, b));

        assertThat(cards.findById(a).orElseThrow().getPosition()).isEqualTo(posA);
        assertThat(cards.findById(b).orElseThrow().getPosition()).isEqualTo(posB);
        assertThat(cards.findById(c).orElseThrow().getPosition()).isBetween(posA, posB);
    }

    @Test
    void aCardMovesBetweenColumns() {
        Long a = addCard(todo, "A");
        addCard(doing, "X");

        cardService.moveCard(a, new CardMoveRequest(doing, null, null));

        assertThat(titlesIn(todo)).isEmpty();
        assertThat(titlesIn(doing)).contains("A");
    }

    @Test
    void droppingAtTheHeadAndTailOfAColumn() {
        Long a = addCard(todo, "A");
        Long b = addCard(todo, "B");
        Long c = addCard(todo, "C");

        cardService.moveCard(c, new CardMoveRequest(todo, null, a));
        assertThat(titlesIn(todo)).containsExactly("C", "A", "B");

        cardService.moveCard(c, new CardMoveRequest(todo, b, null));
        assertThat(titlesIn(todo)).containsExactly("A", "B", "C");
    }

    /**
     * Repeatedly dropping into the same slot collapses the gap. The service
     * must respread the column instead of losing the order to rounding.
     */
    @Test
    void repeatedDropsIntoTheSameSlotRebalanceTheColumn() {
        Long a = addCard(todo, "A");
        Long b = addCard(todo, "B");
        Long mover = addCard(todo, "M");

        for (int i = 0; i < 80; i++) {
            cardService.moveCard(mover, new CardMoveRequest(todo, a, b));
        }

        // Order survived, and the positions are no longer collapsed.
        assertThat(titlesIn(todo)).containsExactly("A", "M", "B");
        List<Double> positions = cards.findByColumnIdOrderByPositionAsc(todo).stream()
                .map(Card::getPosition)
                .toList();
        assertThat(new PositionService().needsRebalance(positions)).isFalse();
    }

    @Test
    void columnsReorderByNamingNeighbours() {
        boardService.moveColumn(done, new ColumnMoveRequest(null, todo));

        assertThat(columns.findByBoardIdOrderByPositionAsc(boardId).stream()
                .map(BoardColumn::getName).toList())
                .containsExactly("Done", "Todo", "Doing");
    }

    // ---- validation ------------------------------------------------------

    @Test
    void aNeighbourFromAnotherColumnIsRejected() {
        Long a = addCard(todo, "A");
        Long x = addCard(doing, "X");

        assertThatThrownBy(() -> cardService.moveCard(a, new CardMoveRequest(todo, x, null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("not in column");
    }

    @Test
    void aCardCannotBeItsOwnNeighbour() {
        Long a = addCard(todo, "A");

        assertThatThrownBy(() -> cardService.moveCard(a, new CardMoveRequest(todo, a, null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("own neighbour");
    }

    @Test
    void anUnknownPriorityIsRejected() {
        assertThatThrownBy(() -> cardService.createCard(
                new CardRequest(todo, "A", null, "CATASTROPHIC", null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Unknown priority");
    }

    // ---- completion ------------------------------------------------------

    @Test
    void aCardIsCompleteOnlyWhileItSitsInTheLastColumn() {
        Long a = addCard(todo, "A");
        assertThat(cards.findById(a).orElseThrow().getCompletedAt()).isNull();

        cardService.moveCard(a, new CardMoveRequest(done, null, null));
        assertThat(cards.findById(a).orElseThrow().getCompletedAt()).isNotNull();

        cardService.moveCard(a, new CardMoveRequest(doing, null, null));
        assertThat(cards.findById(a).orElseThrow().getCompletedAt()).isNull();
    }

    /** Adding a column past the last one changes which cards count as done. */
    @Test
    void aNewLastColumnRestampsCompletion() {
        Long a = addCard(todo, "A");
        cardService.moveCard(a, new CardMoveRequest(done, null, null));
        assertThat(cards.findById(a).orElseThrow().getCompletedAt()).isNotNull();

        boardService.createColumn(new ColumnRequest(boardId, "Archived", null));

        assertThat(cards.findById(a).orElseThrow().getCompletedAt()).isNull();
    }

    // ---- the board tree --------------------------------------------------

    @Test
    void theTreeCarriesColumnsCardsLabelsAndChecklists() {
        Long a = addCard(todo, "A");
        Long labelId = boardService.createLabel(new LabelRequest(boardId, "bug", "red")).id();
        cardService.attachLabel(a, labelId);
        cardService.addChecklistItem(a, new ChecklistItemRequest("step one", false));

        BoardTreeDto tree = boardService.getTree(boardId);

        assertThat(tree.columns()).hasSize(3);
        assertThat(tree.labels()).extracting(LabelDto::name).contains("bug");

        CardDto card = tree.columns().getFirst().cards().getFirst();
        assertThat(card.title()).isEqualTo("A");
        assertThat(card.labelIds()).containsExactly(labelId);
        assertThat(card.checklist()).extracting(ChecklistItemDto::text).containsExactly("step one");
    }

    @Test
    void attachingTheSameLabelTwiceIsANoOp() {
        Long a = addCard(todo, "A");
        Long labelId = boardService.createLabel(new LabelRequest(boardId, "chore", "slate")).id();

        cardService.attachLabel(a, labelId);
        CardDto card = cardService.attachLabel(a, labelId);

        assertThat(card.labelIds()).containsExactly(labelId);
    }
}
