package com.kanban;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Applies every migration against a real Postgres and checks the resulting schema. */
@Testcontainers
class FlywayMigrationTest {

    @Container
    private static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Test
    void allMigrationsApplyCleanly() throws Exception {
        var result = migrate();
        assertThat(result.success).isTrue();
        assertThat(result.migrationsExecuted).isEqualTo(2);

        try (Connection conn = connect()) {
            List<String> tables = new ArrayList<>();
            ResultSet rs = conn.getMetaData().getTables(null, "public", "%", new String[]{"TABLE"});
            while (rs.next()) {
                tables.add(rs.getString("TABLE_NAME"));
            }
            assertThat(tables).contains(
                    "board", "board_column", "card", "card_priority", "label", "card_label",
                    "checklist_item");

            assertThat(count(conn, "card_priority")).isEqualTo(4);
            // The starter board: one board, three columns, three labels.
            assertThat(count(conn, "board")).isEqualTo(1);
            assertThat(count(conn, "board_column")).isEqualTo(3);
            assertThat(count(conn, "label")).isEqualTo(3);
        }
    }

    /** The lookup table is the source of truth: the FK must reject unknown codes. */
    @Test
    void foreignKeyRejectsUnknownPriority() throws Exception {
        migrate();

        try (Connection conn = connect(); Statement st = conn.createStatement()) {
            long columnId = firstColumnId(conn);

            assertThatThrownBy(() -> st.executeUpdate(
                    "INSERT INTO card (column_id, title, priority, position) VALUES ("
                            + columnId + ", 'Nope', 'CATASTROPHIC', 1000)"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("card_priority");
        }
    }

    /** Deleting a board must not strand its columns, cards, labels, or checklists. */
    @Test
    void deletingABoardCascadesToEverythingOnIt() throws Exception {
        migrate();

        try (Connection conn = connect(); Statement st = conn.createStatement()) {
            long columnId = firstColumnId(conn);
            st.executeUpdate("INSERT INTO card (column_id, title, priority, position) VALUES ("
                    + columnId + ", 'Doomed', 'MEDIUM', 1000)");
            try (ResultSet rs = st.executeQuery("SELECT id FROM card WHERE title = 'Doomed'")) {
                rs.next();
                long cardId = rs.getLong(1);
                st.executeUpdate("INSERT INTO checklist_item (card_id, text, position) VALUES ("
                        + cardId + ", 'step', 1000)");
                st.executeUpdate("INSERT INTO card_label (card_id, label_id) SELECT " + cardId
                        + ", id FROM label LIMIT 1");
            }

            st.executeUpdate("DELETE FROM board");

            assertThat(count(conn, "board_column")).isZero();
            assertThat(count(conn, "card")).isZero();
            assertThat(count(conn, "label")).isZero();
            assertThat(count(conn, "card_label")).isZero();
            assertThat(count(conn, "checklist_item")).isZero();
        }
    }

    /**
     * Wipes and re-migrates. The container is shared across the class and these
     * tests mutate rows, so each one starts from a known-empty schema rather
     * than depending on execution order.
     */
    private org.flywaydb.core.api.output.MigrateResult migrate() {
        Flyway flyway = Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .cleanDisabled(false)
                .locations("classpath:db/migration")
                .load();
        flyway.clean();
        return flyway.migrate();
    }

    private Connection connect() throws SQLException {
        return DriverManager.getConnection(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
    }

    private static long firstColumnId(Connection conn) throws SQLException {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT id FROM board_column ORDER BY position LIMIT 1")) {
            rs.next();
            return rs.getLong(1);
        }
    }

    private static int count(Connection conn, String table) throws SQLException {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT count(*) FROM " + table)) {
            rs.next();
            return rs.getInt(1);
        }
    }
}
