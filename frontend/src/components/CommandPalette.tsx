import { CalendarDays, Columns3, CornerDownLeft, Plus, Search, Table2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardTree, Card } from "@/api/types/board";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VIEWS, type ViewName } from "@/hooks/useViewParam";
import { allCards } from "@/lib/filters";
import { cn } from "@/lib/utils";

type Action =
  | { kind: "open"; card: Card; columnName: string }
  | { kind: "create"; title: string; columnName: string }
  | { kind: "view"; view: ViewName };

interface CommandPaletteProps {
  tree: BoardTree;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenCard: (card: Card) => void;
  onCreateCard: (columnId: number, title: string) => void;
  onSetView: (view: ViewName) => void;
}

const VIEW_ICONS = { board: Columns3, table: Table2, calendar: CalendarDays };

/**
 * Cmd-K: jump to a card, create one, or switch views without reaching for the
 * mouse. Searches the cached tree, so it costs nothing to open.
 */
export function CommandPalette({
  tree,
  open,
  onOpenChange,
  onOpenCard,
  onCreateCard,
  onSetView,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  // New cards land in the first column — the board's inbox.
  const firstColumn = tree.columns[0];

  const actions = useMemo<Action[]>(() => {
    const text = query.trim().toLowerCase();
    const columnName = new Map(tree.columns.map((c) => [c.id, c.name]));

    const cards: Action[] = allCards(tree)
      .filter((card) => !text || card.title.toLowerCase().includes(text))
      .slice(0, 8)
      .map((card) => ({
        kind: "open",
        card,
        columnName: columnName.get(card.columnId) ?? "",
      }));

    const views: Action[] = VIEWS.filter(
      (view) => !text || view.includes(text),
    ).map((view) => ({ kind: "view", view }));

    const create: Action[] =
      text && firstColumn
        ? [{ kind: "create", title: query.trim(), columnName: firstColumn.name }]
        : [];

    return [...cards, ...create, ...views];
  }, [query, tree, firstColumn]);

  useEffect(() => setSelected(0), [query]);

  // Reset when reopened, so the palette never starts on last time's query.
  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
    }
  }, [open]);

  const run = (action: Action) => {
    onOpenChange(false);
    if (action.kind === "open") onOpenCard(action.card);
    else if (action.kind === "view") onSetView(action.view);
    else if (firstColumn) onCreateCard(firstColumn.id, action.title);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((i) => Math.min(i + 1, actions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const action = actions[selected];
      if (action) run(action);
    }
  };

  // Keep the highlighted row in view when arrowing past the fold.
  useEffect(() => {
    listRef.current
      ?.querySelectorAll("li")
      [selected]?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[20%] gap-0 p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">Command palette</DialogTitle>

        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search cards, or type a new card title…"
            aria-label="Command palette"
            className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        <ul ref={listRef} className="max-h-80 overflow-y-auto p-1.5">
          {actions.length === 0 && (
            <li className="px-2 py-6 text-center text-sm text-muted-foreground">
              Nothing matches.
            </li>
          )}

          {actions.map((action, index) => {
            const active = index === selected;
            return (
              <li key={keyOf(action)}>
                <button
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => run(action)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm",
                    active && "bg-muted",
                  )}
                >
                  <Glyph action={action} />
                  <span className="min-w-0 flex-1 truncate">{labelOf(action)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {hintOf(action)}
                  </span>
                  {active && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function Glyph({ action }: { action: Action }) {
  if (action.kind === "create") return <Plus className="size-4 shrink-0 text-muted-foreground" />;
  if (action.kind === "view") {
    const Icon = VIEW_ICONS[action.view];
    return <Icon className="size-4 shrink-0 text-muted-foreground" />;
  }
  return <Search className="size-4 shrink-0 text-muted-foreground" />;
}

function keyOf(action: Action): string {
  if (action.kind === "open") return `card-${action.card.id}`;
  if (action.kind === "view") return `view-${action.view}`;
  return "create";
}

function labelOf(action: Action): string {
  if (action.kind === "open") return action.card.title;
  if (action.kind === "view") return `Switch to ${action.view}`;
  return `Create "${action.title}"`;
}

function hintOf(action: Action): string {
  if (action.kind === "open") return action.columnName;
  if (action.kind === "view") return "View";
  return action.columnName;
}
