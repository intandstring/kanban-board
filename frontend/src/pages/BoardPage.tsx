import { CalendarDays, Columns3, Command, Table2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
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
  useRescheduleCard,
  useToggleCardLabel,
  useUpdateCard,
  useUpdateChecklistItem,
  useUpdateColumn,
} from "@/api/board";
import type { Card } from "@/api/types/board";
import { CommandPalette } from "@/components/CommandPalette";
import { FilterBar } from "@/components/FilterBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CardDialog } from "@/components/card/CardDialog";
import { BoardView } from "@/components/views/BoardView";
import { CalendarView } from "@/components/views/CalendarView";
import { TableView } from "@/components/views/TableView";
import { useHotkey } from "@/hooks/useHotkey";
import { VIEWS, useViewParam, type ViewName } from "@/hooks/useViewParam";
import { EMPTY_FILTERS, allCards, filterTree } from "@/lib/filters";
import { cn } from "@/lib/utils";

const VIEW_ICONS: Record<ViewName, typeof Columns3> = {
  board: Columns3,
  table: Table2,
  calendar: CalendarDays,
};

export function BoardPage() {
  const { data: boards, isPending: boardsPending } = useBoards();
  // Single-user, one board for now: the first board is the board. A switcher
  // goes here when a second one earns its keep.
  const boardId = boards?.[0]?.id;

  const { data: tree, isPending } = useBoardTree(boardId);
  const { data: priorities = [] } = useCardPriorities();

  const [view, setView] = useViewParam();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // The id, not the card: every mutation refetches the tree and replaces the
  // card objects, and the dialog must show the fresh one.
  const [openCardId, setOpenCardId] = useState<number | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useHotkey("k", useCallback(() => setPaletteOpen((open) => !open), []));

  const moveCard = useMoveCard(boardId!);
  const moveColumn = useMoveColumn(boardId!);
  const createCard = useCreateCard(boardId!);
  const updateCard = useUpdateCard(boardId!);
  const rescheduleCard = useRescheduleCard(boardId!);
  const deleteCard = useDeleteCard(boardId!);
  const createColumn = useCreateColumn(boardId!);
  const updateColumn = useUpdateColumn(boardId!);
  const deleteColumn = useDeleteColumn(boardId!);
  const toggleLabel = useToggleCardLabel(boardId!);
  const addChecklistItem = useAddChecklistItem(boardId!);
  const updateChecklistItem = useUpdateChecklistItem(boardId!);
  const deleteChecklistItem = useDeleteChecklistItem(boardId!);

  // One filtered tree, shared by all three views. This is the whole point of
  // the single board-tree fetch: switching views re-renders, never refetches.
  const filtered = useMemo(
    () => (tree ? filterTree(tree, filters) : undefined),
    [tree, filters],
  );

  if (boardsPending || isPending) return <Shell>Loading…</Shell>;
  if (!boardId || !tree || !filtered) return <Shell>No board yet.</Shell>;

  // Resolved from the tree, not the filtered copy: a card being edited must not
  // vanish from the dialog because the edit pushed it out of the filter.
  const openCard: Card | undefined = openCardId
    ? allCards(tree).find((c) => c.id === openCardId)
    : undefined;

  return (
    <div className="flex h-svh flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-5 py-3">
        <h1 className="text-base font-semibold">{tree.name}</h1>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <Command className="size-3" />K
          </button>

          <nav aria-label="View" className="flex rounded-lg border p-0.5">
            {VIEWS.map((name) => {
              const Icon = VIEW_ICONS[name];
              return (
                <button
                  key={name}
                  aria-current={view === name}
                  onClick={() => setView(name)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm capitalize",
                    view === name
                      ? "bg-muted font-medium"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {name}
                </button>
              );
            })}
          </nav>
          <ThemeToggle />
        </div>
      </header>

      <FilterBar
        filters={filters}
        labels={tree.labels}
        priorities={priorities}
        matched={allCards(filtered).length}
        total={allCards(tree).length}
        onChange={setFilters}
      />

      <main className="min-h-0 flex-1">
        {view === "board" && (
          <BoardView
            tree={filtered}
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
        )}

        {view === "table" && (
          <TableView
            tree={filtered}
            priorities={priorities}
            onOpenCard={(card) => setOpenCardId(card.id)}
          />
        )}

        {view === "calendar" && (
          <CalendarView
            tree={filtered}
            priorities={priorities}
            onOpenCard={(card) => setOpenCardId(card.id)}
            onReschedule={(cardId, dueDate) => rescheduleCard.mutate({ cardId, dueDate })}
          />
        )}
      </main>

      <CommandPalette
        tree={tree}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onOpenCard={(card) => setOpenCardId(card.id)}
        onCreateCard={(columnId, title) => createCard.mutate({ columnId, title })}
        onSetView={setView}
      />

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
          onAddChecklistItem={(text) => addChecklistItem.mutate({ cardId: openCard.id, text })}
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
