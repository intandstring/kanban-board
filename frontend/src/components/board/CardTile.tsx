import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, CheckSquare } from "lucide-react";
import type { Card, CardPriority, Label } from "@/api/types/board";
import { formatDueDate, isOverdue } from "@/lib/dates";
import { badgeClasses, dotClasses } from "@/lib/palette";
import { cn } from "@/lib/utils";

interface CardTileProps {
  card: Card;
  labels: Label[];
  priority: CardPriority | undefined;
  onOpen?: (card: Card) => void;
  /** True while this tile is the one being dragged under the cursor. */
  dragging?: boolean;
}

/**
 * A card as it appears on the board. Kept deliberately shallow — the drag
 * handle is the whole tile, so anything interactive inside it would fight the
 * pointer sensor. Editing happens in the dialog.
 */
export function CardTile({ card, labels, priority, onOpen, dragging }: CardTileProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, data: { type: "card", columnId: card.columnId } });

  const done = card.checklist.filter((item) => item.done).length;
  const overdue = isOverdue(card.dueDate) && !card.completedAt;

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      // dnd-kit gives the tile role="button" and a tab stop; without this the
      // name computes to nothing and it is announced as a bare "button".
      aria-label={card.title}
      onClick={() => onOpen?.(card)}
      className={cn(
        "group cursor-grab rounded-lg border bg-card p-3 shadow-xs",
        "hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        // The original tile is hidden while its DragOverlay clone follows the
        // cursor, so the card never appears in two places at once.
        isDragging && "opacity-0",
        dragging && "cursor-grabbing shadow-lg",
      )}
    >
      {labels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {labels.map((label) => (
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
        </div>
      )}

      <p className={cn("text-sm leading-snug", card.completedAt && "text-muted-foreground")}>
        {card.title}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {priority && (
          <span className="flex items-center gap-1" title={`Priority: ${priority.label}`}>
            <span className={cn("size-2 rounded-full", dotClasses(priority.color))} />
            {priority.label}
          </span>
        )}
        {card.dueDate && (
          <span className={cn("flex items-center gap-1", overdue && "text-destructive")}>
            <CalendarDays className="size-3" />
            {formatDueDate(card.dueDate)}
          </span>
        )}
        {card.checklist.length > 0 && (
          <span className="flex items-center gap-1">
            <CheckSquare className="size-3" />
            {done}/{card.checklist.length}
          </span>
        )}
      </div>
    </article>
  );
}
