/**
 * Mirrors the backend DTOs in `com.kanban.modules.board` exactly. Keep the
 * field names and nullability in step with the Java records — these types are
 * the contract, not a convenience shape.
 */

export interface BoardSummary {
  id: number;
  name: string;
  sortOrder: number;
  createdAt: string;
}

/**
 * The whole board, from `GET /api/boards/{id}`. Board, table, and calendar all
 * render from this one cached object — never refetch to switch views.
 */
export interface BoardTree {
  id: number;
  name: string;
  columns: Column[];
  labels: Label[];
}

export interface Column {
  id: number;
  name: string;
  position: number;
  /** null means no WIP limit; the limit is advisory and never blocks a move. */
  wipLimit: number | null;
  cards: Card[];
}

export interface Card {
  id: number;
  columnId: number;
  title: string;
  description: string | null;
  priority: string;
  /** ISO date (YYYY-MM-DD), or null when unscheduled. */
  dueDate: string | null;
  position: number;
  createdAt: string;
  completedAt: string | null;
  /** Ids into the board's `labels`; name and colour are resolved locally. */
  labelIds: number[];
  checklist: ChecklistItem[];
}

export interface Label {
  id: number;
  name: string;
  color: string;
}

export interface ChecklistItem {
  id: number;
  text: string;
  done: boolean;
  position: number;
}

export interface CardPriority {
  code: string;
  label: string;
  sortOrder: number;
  isDefault: boolean;
  color: string;
}

// ---- request bodies -------------------------------------------------------

export interface CardCreate {
  columnId: number;
  title: string;
  description?: string | null;
  priority?: string | null;
  dueDate?: string | null;
}

export interface CardUpdate {
  title: string;
  description?: string | null;
  priority?: string | null;
  dueDate?: string | null;
}

/**
 * A move names its new neighbours; the server computes the position. Null on
 * either side means "no neighbour there" — the head or tail of the column.
 */
export interface CardMove {
  columnId: number;
  beforeId?: number | null;
  afterId?: number | null;
}

export interface ColumnCreate {
  boardId: number;
  name: string;
  wipLimit?: number | null;
}

export interface ColumnUpdate {
  name: string;
  wipLimit?: number | null;
}

export interface ColumnMove {
  beforeId?: number | null;
  afterId?: number | null;
}

export interface LabelCreate {
  boardId: number;
  name: string;
  color: string;
}
