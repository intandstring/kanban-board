import { useState } from "react";
import {
  useAddChecklistItem,
  useBoardTree,
  useBoards,
  useCardPriorities,
  useCreateCard,
  useCreateColumn,
  useDeleteCard,
  useDeleteChecklistItem,
  useDeleteColumn,
  useMoveCard,
  useMoveColumn,
  useToggleCardLabel,
  useUpdateCard,
  useUpdateChecklistItem,
  useUpdateColumn,
} from "@/api/board";
import type { Card } from "@/api/types/board";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CardDialog } from "@/components/card/CardDialog";
import { BoardView } from "@/components/views/BoardView";

export function BoardPage() {
  const { data: boards, isPending: boardsPending } = useBoards();
  // Single-user, one board for now: the first board is the board. A switcher
  // goes here when a second one earns its keep.
  const boardId = boards?.[0]?.id;

  const { data: tree, isPending } = useBoardTree(boardId);
  const { data: priorities = [] } = useCardPriorities();

  // The id, not the card: every mutation refetches the tree and replaces the
  // card objects, and the dialog must show the fresh one.
  const [openCardId, setOpenCardId] = useState<number | null>(null);

  const moveCard = useMoveCard(boardId!);
  const moveColumn = useMoveColumn(boardId!);
  const createCard = useCreateCard(boardId!);
  const updateCard = useUpdateCard(boardId!);
  const deleteCard = useDeleteCard(boardId!);
  const createColumn = useCreateColumn(boardId!);
  const updateColumn = useUpdateColumn(boardId!);
  const deleteColumn = useDeleteColumn(boardId!);
  const toggleLabel = useToggleCardLabel(boardId!);
  const addChecklistItem = useAddChecklistItem(boardId!);
  const updateChecklistItem = useUpdateChecklistItem(boardId!);
  const deleteChecklistItem = useDeleteChecklistItem(boardId!);

  if (boardsPending || isPending) {
    return <Shell>Loading…</Shell>;
  }

  if (!boardId || !tree) {
    return <Shell>No board yet.</Shell>;
  }

  // Resolved from the tree so it always reflects the latest fetch. A card
  // deleted out from under the dialog simply closes it.
  const openCard: Card | undefined = openCardId
    ? tree.columns.flatMap((column) => column.cards).find((c) => c.id === openCardId)
    : undefined;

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
          onOpenCard={(card) => setOpenCardId(card.id)}
        />
      </main>

      {openCard && (
        <CardDialog
          card={openCard}
          labels={tree.labels}
          priorities={priorities}
          onClose={() => setOpenCardId(null)}
          onSave={(patch) => updateCard.mutate({ cardId: openCard.id, body: patch })}
          onDelete={() => {
            deleteCard.mutate(openCard.id);
            setOpenCardId(null);
          }}
          onToggleLabel={(labelId, attached) =>
            toggleLabel.mutate({ cardId: openCard.id, labelId, attached })
          }
          onAddChecklistItem={(text) =>
            addChecklistItem.mutate({ cardId: openCard.id, text })
          }
          onUpdateChecklistItem={(id, text, done) =>
            updateChecklistItem.mutate({ id, text, done })
          }
          onDeleteChecklistItem={(id) => deleteChecklistItem.mutate(id)}
        />
      )}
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
