-- A starter board so a fresh install opens on something usable rather than an
-- empty state. Delete the rows freely; nothing in the app depends on them.

INSERT INTO board (name, sort_order) VALUES ('My Board', 0);

INSERT INTO board_column (board_id, name, position, wip_limit)
SELECT b.id, c.name, c.position, c.wip_limit
FROM board b,
     (VALUES ('Backlog', 1000.0, NULL::INT),
             ('In Progress', 2000.0, 3),
             ('Done', 3000.0, NULL::INT)) AS c(name, position, wip_limit)
WHERE b.name = 'My Board';

INSERT INTO label (board_id, name, color)
SELECT b.id, l.name, l.color
FROM board b,
     (VALUES ('bug', 'red'),
             ('feature', 'green'),
             ('chore', 'slate')) AS l(name, color)
WHERE b.name = 'My Board';
