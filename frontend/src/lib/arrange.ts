import type { BoardTree, Card, CardMove, ColumnMove } from "@/api/types/board";

/**
 * Pure rearrangement of a board tree.
 *
 * Two places need the same answer to "where does this land": the drag preview
 * while the pointer is still down, and the optimistic cache write when it is
 * released. They must agree, or the card visibly jumps on drop — so the rule
 * lives here once, and mirrors what PositionService does on the server.
 */

/** Index a card lands at within `siblings`, given the neighbours it was dropped between. */
function targetIndex(
  siblings: { id: number }[],
  beforeId: number | null | undefined,
  afterId: number | null | undefined,
): number {
  if (beforeId != null) {
    const at = siblings.findIndex((s) => s.id === beforeId);
    if (at >= 0) return at + 1;
  }
  if (afterId != null) {
    const at = siblings.findIndex((s) => s.id === afterId);
    if (at >= 0) return at;
    return 0;
  }
  // Neither neighbour resolved: both null means an empty column (index 0),
  // and a stale id is treated the same way rather than guessing.
  return beforeId != null ? siblings.length : 0;
}

export function moveCardInTree(
  tree: BoardTree,
  cardId: number,
  { columnId, beforeId, afterId }: CardMove,
): BoardTree {
  const card = findCard(tree, cardId);
  if (!card) return tree;

  return {
    ...tree,
    columns: tree.columns.map((column) => {
      const without = column.cards.filter((c) => c.id !== cardId);
      if (column.id !== columnId) return { ...column, cards: without };

      const cards = [...without];
      cards.splice(targetIndex(without, beforeId, afterId), 0, { ...card, columnId });
      return { ...column, cards };
    }),
  };
}

export function moveColumnInTree(
  tree: BoardTree,
  columnId: number,
  { beforeId, afterId }: ColumnMove,
): BoardTree {
  const moving = tree.columns.find((c) => c.id === columnId);
  if (!moving) return tree;

  const without = tree.columns.filter((c) => c.id !== columnId);
  const columns = [...without];
  columns.splice(targetIndex(without, beforeId, afterId), 0, moving);
  return { ...tree, columns };
}

/**
 * Index-based placement, used while a drag is in flight. dnd-kit reports what
 * the pointer is over, which is an index — neighbour ids are only derived once
 * the card is dropped and the move has to be sent.
 */
export function placeCardAt(
  tree: BoardTree,
  cardId: number,
  columnId: number,
  index: number,
): BoardTree {
  const card = findCard(tree, cardId);
  if (!card) return tree;

  return {
    ...tree,
    columns: tree.columns.map((column) => {
      const without = column.cards.filter((c) => c.id !== cardId);
      if (column.id !== columnId) return { ...column, cards: without };

      const cards = [...without];
      cards.splice(Math.max(0, Math.min(index, without.length)), 0, { ...card, columnId });
      return { ...column, cards };
    }),
  };
}

export function placeColumnAt(tree: BoardTree, columnId: number, index: number): BoardTree {
  const moving = tree.columns.find((c) => c.id === columnId);
  if (!moving) return tree;

  const without = tree.columns.filter((c) => c.id !== columnId);
  const columns = [...without];
  columns.splice(Math.max(0, Math.min(index, without.length)), 0, moving);
  return { ...tree, columns };
}

export function findCard(tree: BoardTree, cardId: number): Card | undefined {
  for (const column of tree.columns) {
    const card = column.cards.find((c) => c.id === cardId);
    if (card) return card;
  }
  return undefined;
}

export function findColumnOfCard(tree: BoardTree, cardId: number) {
  return tree.columns.find((column) => column.cards.some((c) => c.id === cardId));
}

/**
 * Turns "this card sits at index i of this column" into the neighbour ids the
 * move endpoints expect. The card itself is excluded from its own neighbours.
 */
export function neighboursAt(
  siblings: { id: number }[],
  index: number,
  movedId: number,
): { beforeId: number | null; afterId: number | null } {
  const without = siblings.filter((s) => s.id !== movedId);
  return {
    beforeId: index > 0 ? (without[index - 1]?.id ?? null) : null,
    afterId: without[index]?.id ?? null,
  };
}
