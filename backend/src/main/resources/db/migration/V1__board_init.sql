-- Core kanban schema: boards, columns, cards, labels, checklists.
--
-- Ordering note: every ordered table uses a DOUBLE PRECISION `position`
-- (a fractional index), not a contiguous rank. Dropping a card between two
-- neighbours stores the midpoint of their positions, so a drag writes one row
-- instead of renumbering everything below it. PositionService rebalances a
-- sibling group when repeated midpoint inserts exhaust the gap.

CREATE TABLE board (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(120) NOT NULL,
    sort_order INT          NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE board_column (
    id        BIGSERIAL PRIMARY KEY,
    board_id  BIGINT           NOT NULL REFERENCES board (id) ON DELETE CASCADE,
    name      VARCHAR(120)     NOT NULL,
    position  DOUBLE PRECISION NOT NULL,
    -- NULL = no limit. Advisory only: the UI warns when a column is over its
    -- limit, the API never rejects a move because of it.
    wip_limit INT
);

CREATE INDEX idx_board_column_board_id ON board_column (board_id);

-- Priority is a closed set that carries display data, so it is a lookup table
-- rather than an enum: adding a level is an INSERT in a new migration, not a
-- code change. MEDIUM is referenced by name when defaulting a new card.
CREATE TABLE card_priority (
    code       VARCHAR(16) PRIMARY KEY,
    label      VARCHAR(64) NOT NULL,
    sort_order INT         NOT NULL,
    -- Pre-selected when adding a card; independent of display order.
    is_default BOOLEAN     NOT NULL DEFAULT false,
    color      VARCHAR(16) NOT NULL
);

INSERT INTO card_priority (code, label, sort_order, is_default, color) VALUES
    ('LOW',    'Low',    1, false, 'slate'),
    ('MEDIUM', 'Medium', 2, true,  'blue'),
    ('HIGH',   'High',   3, false, 'amber'),
    ('URGENT', 'Urgent', 4, false, 'red');

CREATE TABLE card (
    id           BIGSERIAL PRIMARY KEY,
    column_id    BIGINT           NOT NULL REFERENCES board_column (id) ON DELETE CASCADE,
    title        VARCHAR(200)     NOT NULL,
    description  TEXT,
    priority     VARCHAR(16)      NOT NULL DEFAULT 'MEDIUM' REFERENCES card_priority (code),
    due_date     DATE,
    position     DOUBLE PRECISION NOT NULL,
    created_at   TIMESTAMPTZ      NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_card_column_id ON card (column_id);
CREATE INDEX idx_card_due_date  ON card (due_date);

CREATE TABLE label (
    id       BIGSERIAL PRIMARY KEY,
    board_id BIGINT      NOT NULL REFERENCES board (id) ON DELETE CASCADE,
    name     VARCHAR(64) NOT NULL,
    color    VARCHAR(16) NOT NULL,
    UNIQUE (board_id, name)
);

CREATE TABLE card_label (
    card_id  BIGINT NOT NULL REFERENCES card (id)  ON DELETE CASCADE,
    label_id BIGINT NOT NULL REFERENCES label (id) ON DELETE CASCADE,
    PRIMARY KEY (card_id, label_id)
);

CREATE INDEX idx_card_label_label_id ON card_label (label_id);

CREATE TABLE checklist_item (
    id       BIGSERIAL PRIMARY KEY,
    card_id  BIGINT           NOT NULL REFERENCES card (id) ON DELETE CASCADE,
    text     VARCHAR(300)     NOT NULL,
    done     BOOLEAN          NOT NULL DEFAULT false,
    position DOUBLE PRECISION NOT NULL
);

CREATE INDEX idx_checklist_item_card_id ON checklist_item (card_id);
