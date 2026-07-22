import type { BoardTree, Card } from "@/api/types/board";
import { isOverdue, parseDate, today } from "@/lib/dates";

/**
 * One filter, applied identically by all three views.
 *
 * The views differ in how they arrange cards, never in which cards they show —
 * so filtering is a pure predicate over the cached tree rather than something
 * each view reimplements. A filter set in the board survives a switch to the
 * calendar because the state lives above the views and the rule lives here.
 */
export interface Filters {
  /** Case-insensitive substring of the title. */
  text: string;
  /** Card must carry every selected label. */
  labelIds: number[];
  /** Card's priority must be one of these; empty means any. */
  priorities: string[];
  due: DueFilter;
  /** Hide cards in the board's last column. */
  hideDone: boolean;
}

export type DueFilter = "any" | "overdue" | "week" | "none";

export const EMPTY_FILTERS: Filters = {
  text: "",
  labelIds: [],
  priorities: [],
  due: "any",
  hideDone: false,
};

export function isFiltering(filters: Filters): boolean {
  return (
    filters.text.trim() !== "" ||
    filters.labelIds.length > 0 ||
    filters.priorities.length > 0 ||
    filters.due !== "any" ||
    filters.hideDone
  );
}

function matchesDue(card: Card, due: DueFilter): boolean {
  if (due === "any") return true;
  if (due === "none") return card.dueDate == null;
  if (due === "overdue") return isOverdue(card.dueDate);

  // "week": due from today through the next seven days. Overdue cards are not
  // in this window — they have their own filter.
  if (card.dueDate == null) return false;
  const days = Math.round((parseDate(card.dueDate).getTime() - today().getTime()) / 86_400_000);
  return days >= 0 && days <= 7;
}

export function matchesFilters(card: Card, filters: Filters): boolean {
  const text = filters.text.trim().toLowerCase();
  if (text && !card.title.toLowerCase().includes(text)) return false;
  if (filters.labelIds.some((id) => !card.labelIds.includes(id))) return false;
  if (filters.priorities.length > 0 && !filters.priorities.includes(card.priority)) return false;
  if (filters.hideDone && card.completedAt != null) return false;
  return matchesDue(card, filters.due);
}

/** The tree with non-matching cards removed. Columns are always kept. */
export function filterTree(tree: BoardTree, filters: Filters): BoardTree {
  if (!isFiltering(filters)) return tree;
  return {
    ...tree,
    columns: tree.columns.map((column) => ({
      ...column,
      cards: column.cards.filter((card) => matchesFilters(card, filters)),
    })),
  };
}

/** Every card on the board in column order — what the table and calendar read. */
export function allCards(tree: BoardTree): Card[] {
  return tree.columns.flatMap((column) => column.cards);
}
