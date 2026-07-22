import { useState } from "react";
import {
  useBoardTree,
  useBoards,
  useCardPriorities,
  useCreateCard,
  useCreateColumn,
  useDeleteColumn,
  useMoveCard,
  useMoveColumn,
  useUpdateColumn,
} from "@/api/board";
import type { Card } from "@/api/types/board";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BoardView } from "@/components/views/BoardView";

export function BoardPage() {
  const { data: boards, isPending: boardsPending } = useBoards();
  // Single-user, one board for now: the first board is the board. A switcher
  // goes here when a second one earns its keep.
  const boardId = boards?.[0]?.id;

  const { data: tree, isPending } = useBoardTree(boardId);
  const { data: priorities = [] } = useCardPriorities();

  const [openCard, setOpenCard] = useState<Card | null>(null);

  const moveCard = useMoveCard(boardId!);
  const moveColumn = useMoveColumn(boardId!);
  const createCard = useCreateCard(boardId!);
  const createColumn = useCreateColumn(boardId!);
  const updateColumn = useUpdateColumn(boardId!);
  const deleteColumn = useDeleteColumn(boardId!);

  if (boardsPending || isPending) {
    return <Shell>Loading…</Shell>;
  }

  if (!boardId || !tree) {
    return <Shell>No board yet.</Shell>;
  }

  return (
    <div className="flex h-svh flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-5 py-3">
        <h1 className="text-base font-semibold">{tree.name}</h1>
        <ThemeToggle />
      </header>

      <main className="min-h-0 flex-1">
        <BoardView
          tree={tree}
          priorities={priorities}
          onMoveCard={(cardId, columnId, beforeId, afterId) =>
            moveCard.mutate({ cardId, move: { columnId, beforeId, afterId } })
          }
          onMoveColumn={(columnId, beforeId, afterId) =>
            moveColumn.mutate({ columnId, move: { beforeId, afterId } })
          }
          onAddCard={(columnId, title) => createCard.mutate({ columnId, title })}
          onAddColumn={() => createColumn.mutate({ boardId, name: "New column" })}
          onRenameColumn={(columnId, name) =>
            updateColumn.mutate({
              columnId,
              body: {
                name,
                wipLimit: tree.columns.find((c) => c.id === columnId)?.wipLimit ?? null,
              },
            })
          }
          onDeleteColumn={(columnId) => deleteColumn.mutate(columnId)}
          onOpenCard={setOpenCard}
        />
      </main>

      {/* The card dialog arrives in phase 4; opening is wired up already. */}
      {openCard && null}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-svh flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-5 py-3">
        <h1 className="text-base font-semibold">Kanban</h1>
        <ThemeToggle />
      </header>
      <main className="p-6 text-sm text-muted-foreground">{children}</main>
    </div>
  );
}
