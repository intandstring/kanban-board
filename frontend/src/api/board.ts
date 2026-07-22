import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { api } from "@/api/client";
import { moveCardInTree, moveColumnInTree } from "@/lib/arrange";
import type {
  BoardSummary,
  BoardTree,
  Card,
  CardCreate,
  CardMove,
  CardPriority,
  CardUpdate,
  ChecklistItem,
  Column,
  ColumnCreate,
  ColumnMove,
  ColumnUpdate,
  Label,
  LabelCreate,
} from "@/api/types/board";

export const boardKeys = {
  all: ["boards"] as const,
  tree: (boardId: number) => ["board", boardId] as const,
  priorities: ["card-priorities"] as const,
};

// ---- queries --------------------------------------------------------------

export function useBoards() {
  return useQuery({
    queryKey: boardKeys.all,
    queryFn: () => api<BoardSummary[]>("/api/boards"),
  });
}

/**
 * The single fetch every view reads from. Nothing else loads cards — the board,
 * table, and calendar all render this object, so switching views is a render,
 * not a request.
 */
export function useBoardTree(boardId: number | undefined) {
  return useQuery({
    queryKey: boardKeys.tree(boardId!),
    queryFn: () => api<BoardTree>(`/api/boards/${boardId}`),
    enabled: boardId != null,
  });
}

export function useCardPriorities() {
  return useQuery({
    queryKey: boardKeys.priorities,
    queryFn: () => api<CardPriority[]>("/api/card-priorities"),
    // Lookup data: changing it means running a migration.
    staleTime: Infinity,
  });
}

// ---- cache helpers --------------------------------------------------------

/** Applies `update` to the cached tree, leaving the cache untouched if absent. */
function patchTree(
  client: QueryClient,
  boardId: number,
  update: (tree: BoardTree) => BoardTree,
) {
  const previous = client.getQueryData<BoardTree>(boardKeys.tree(boardId));
  if (previous) client.setQueryData(boardKeys.tree(boardId), update(previous));
  return previous;
}

function mapColumns(tree: BoardTree, fn: (column: Column) => Column): BoardTree {
  return { ...tree, columns: tree.columns.map(fn) };
}

// ---- card mutations -------------------------------------------------------

/**
 * The drag mutation. Optimistic by necessity, not for polish: a card that
 * snapped back to its old slot for a round trip would make every drag feel
 * broken. On failure the whole tree is restored and the error surfaces as a
 * toast; on settle we refetch so the server's positions win.
 */
export function useMoveCard(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, move }: { cardId: number; move: CardMove }) =>
      api<Card[]>(`/api/cards/${cardId}/move`, {
        method: "PATCH",
        body: JSON.stringify(move),
      }),
    onMutate: async ({ cardId, move }) => {
      await client.cancelQueries({ queryKey: boardKeys.tree(boardId) });
      const previous = patchTree(client, boardId, (tree) =>
        moveCardInTree(tree, cardId, move),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        client.setQueryData(boardKeys.tree(boardId), context.previous);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useCreateCard(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CardCreate) =>
      api<Card>("/api/cards", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (card) => {
      patchTree(client, boardId, (tree) =>
        mapColumns(tree, (column) =>
          column.id === card.columnId
            ? { ...column, cards: [...column.cards, card] }
            : column,
        ),
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useUpdateCard(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, body }: { cardId: number; body: CardUpdate }) =>
      api<Card>(`/api/cards/${cardId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (card) => {
      patchTree(client, boardId, (tree) =>
        mapColumns(tree, (column) => ({
          ...column,
          cards: column.cards.map((c) => (c.id === card.id ? card : c)),
        })),
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

/**
 * The calendar's drag: changes the due date and nothing else. Optimistic for
 * the same reason board drags are — the card must land on the day it was
 * dropped on, immediately.
 */
export function useRescheduleCard(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, dueDate }: { cardId: number; dueDate: string | null }) =>
      api<Card>(`/api/cards/${cardId}/schedule`, {
        method: "PATCH",
        body: JSON.stringify({ dueDate }),
      }),
    onMutate: async ({ cardId, dueDate }) => {
      await client.cancelQueries({ queryKey: boardKeys.tree(boardId) });
      const previous = patchTree(client, boardId, (tree) =>
        mapColumns(tree, (column) => ({
          ...column,
          cards: column.cards.map((c) => (c.id === cardId ? { ...c, dueDate } : c)),
        })),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        client.setQueryData(boardKeys.tree(boardId), context.previous);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useDeleteCard(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (cardId: number) =>
      api<void>(`/api/cards/${cardId}`, { method: "DELETE" }),
    onSuccess: (_result, cardId) => {
      patchTree(client, boardId, (tree) =>
        mapColumns(tree, (column) => ({
          ...column,
          cards: column.cards.filter((c) => c.id !== cardId),
        })),
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

// ---- column mutations -----------------------------------------------------

export function useCreateColumn(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ColumnCreate) =>
      api<Column>("/api/columns", { method: "POST", body: JSON.stringify(body) }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useUpdateColumn(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ columnId, body }: { columnId: number; body: ColumnUpdate }) =>
      api<Column>(`/api/columns/${columnId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useDeleteColumn(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (columnId: number) =>
      api<void>(`/api/columns/${columnId}`, { method: "DELETE" }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

/** Column reorder, optimistic for the same reason card moves are. */
export function useMoveColumn(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ columnId, move }: { columnId: number; move: ColumnMove }) =>
      api<Column[]>(`/api/columns/${columnId}/move`, {
        method: "PATCH",
        body: JSON.stringify(move),
      }),
    onMutate: async ({ columnId, move }) => {
      await client.cancelQueries({ queryKey: boardKeys.tree(boardId) });
      const previous = patchTree(client, boardId, (tree) =>
        moveColumnInTree(tree, columnId, move),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        client.setQueryData(boardKeys.tree(boardId), context.previous);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

// ---- checklist mutations --------------------------------------------------

/**
 * Checklist items live inside the board tree, so every one of these just
 * refetches it. They fire from an open dialog, not from a drag, so the extra
 * round trip is invisible.
 */
export function useAddChecklistItem(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, text }: { cardId: number; text: string }) =>
      api<ChecklistItem>(`/api/cards/${cardId}/checklist`, {
        method: "POST",
        body: JSON.stringify({ text, done: false }),
      }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useUpdateChecklistItem(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text, done }: { id: number; text: string; done: boolean }) =>
      api<ChecklistItem>(`/api/checklist/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ text, done }),
      }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useDeleteChecklistItem(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/api/checklist/${id}`, { method: "DELETE" }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

// ---- label mutations ------------------------------------------------------

export function useCreateLabel(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: LabelCreate) =>
      api<Label>("/api/labels", { method: "POST", body: JSON.stringify(body) }),
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}

export function useToggleCardLabel(boardId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      cardId,
      labelId,
      attached,
    }: {
      cardId: number;
      labelId: number;
      attached: boolean;
    }) =>
      api<Card>(`/api/cards/${cardId}/labels/${labelId}`, {
        method: attached ? "DELETE" : "POST",
      }),
    onSuccess: (card) => {
      patchTree(client, boardId, (tree) =>
        mapColumns(tree, (column) => ({
          ...column,
          cards: column.cards.map((c) => (c.id === card.id ? card : c)),
        })),
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: boardKeys.tree(boardId) }),
  });
}
