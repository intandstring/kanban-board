import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import type { BoardTree, Card, CardPriority } from "@/api/types/board";
import { formatDueDate, isOverdue } from "@/lib/dates";
import { badgeClasses, dotClasses } from "@/lib/palette";
import { cn } from "@/lib/utils";

type SortKey = "title" | "column" | "priority" | "dueDate" | "createdAt";

interface TableViewProps {
  tree: BoardTree;
  priorities: CardPriority[];
  onOpenCard: (card: Card) => void;
}

/**
 * Every card on the board as one sortable list — the view for "what is
 * actually on my plate", which columns deliberately hide by splitting things up.
 *
 * Reads the same filtered tree the board does; no fetching of its own.
 */
export function TableView({ tree, priorities, onOpenCard }: TableViewProps) {
  const [sort, setSort] = useState<SortKey>("dueDate");
  const [ascending, setAscending] = useState(true);

  const columnName = useMemo(
    () => new Map(tree.columns.map((column) => [column.id, column.name])),
    [tree.columns],
  );
  const priorityRank = useMemo(
    () => new Map(priorities.map((p) => [p.code, p.sortOrder])),
    [priorities],
  );

  const rows = useMemo(() => {
    const cards = tree.columns.flatMap((column) => column.cards);
    const direction = ascending ? 1 : -1;

    return [...cards].sort((a, b) => {
      switch (sort) {
        case "title":
          return direction * a.title.localeCompare(b.title);
        case "column":
          return (
            direction *
            (tree.columns.findIndex((c) => c.id === a.columnId) -
              tree.columns.findIndex((c) => c.id === b.columnId))
          );
        case "priority":
          return (
            direction *
            ((priorityRank.get(a.priority) ?? 0) - (priorityRank.get(b.priority) ?? 0))
          );
        case "createdAt":
          return direction * a.createdAt.localeCompare(b.createdAt);
        case "dueDate":
        default:
          // Undated cards sort last whichever way the column is pointing —
          // "no date" is not an extreme date, it is the absence of one.
          if (a.dueDate == null && b.dueDate == null) return 0;
          if (a.dueDate == null) return 1;
          if (b.dueDate == null) return -1;
          return direction * a.dueDate.localeCompare(b.dueDate);
      }
    });
  }, [tree.columns, sort, ascending, priorityRank]);

  const header = (key: SortKey, label: string, className?: string) => (
    <th className={cn("px-3 py-2 text-left font-medium", className)}>
      <button
        className="flex items-center gap-1 hover:text-foreground"
        onClick={() => {
          if (sort === key) setAscending(!ascending);
          else {
            setSort(key);
            setAscending(true);
          }
        }}
      >
        {label}
        {sort === key &&
          (ascending ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
      </button>
    </th>
  );

  if (rows.length === 0) {
    return <p className="p-6 text-sm text-muted-foreground">No cards match the current filter.</p>;
  }

  return (
    <div className="h-full overflow-auto">
      <table className="w-full min-w-[42rem] text-sm">
        <thead className="sticky top-0 bg-background text-xs text-muted-foreground shadow-[0_1px_0_var(--border)]">
          <tr>
            {header("title", "Card")}
            {header("column", "Column", "w-32")}
            {header("priority", "Priority", "w-28")}
            {header("dueDate", "Due", "w-28")}
            <th className="w-40 px-3 py-2 text-left font-medium">Labels</th>
            <th className="w-20 px-3 py-2 text-left font-medium">Checklist</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((card) => {
            const priority = priorities.find((p) => p.code === card.priority);
            const done = card.checklist.filter((item) => item.done).length;
            const overdue = isOverdue(card.dueDate) && !card.completedAt;

            return (
              <tr
                key={card.id}
                tabIndex={0}
                role="button"
                aria-label={card.title}
                onClick={() => onOpenCard(card)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpenCard(card);
                  }
                }}
                className="cursor-pointer border-b last:border-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
              >
                <td className={cn("px-3 py-2", card.completedAt && "text-muted-foreground")}>
                  {card.title}
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  {columnName.get(card.columnId)}
                </td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span
                      className={cn("size-2 rounded-full", dotClasses(priority?.color ?? "slate"))}
                    />
                    {priority?.label ?? card.priority}
                  </span>
                </td>
                <td className={cn("px-3 py-2 text-muted-foreground", overdue && "text-destructive")}>
                  {card.dueDate ? formatDueDate(card.dueDate) : "—"}
                </td>
                <td className="px-3 py-2">
                  <span className="flex flex-wrap gap-1">
                    {tree.labels
                      .filter((label) => card.labelIds.includes(label.id))
                      .map((label) => (
                        <span
                          key={label.id}
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[11px] leading-none font-medium",
                            badgeClasses(label.color),
                          )}
                        >
                          {label.name}
                        </span>
                      ))}
                  </span>
                </td>
                <td className="px-3 py-2 text-muted-foreground tabular-nums">
                  {card.checklist.length > 0 ? `${done}/${card.checklist.length}` : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
