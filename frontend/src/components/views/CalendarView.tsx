import interactionPlugin, { Draggable } from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import { useEffect, useMemo, useRef } from "react";
import type { BoardTree, Card, CardPriority } from "@/api/types/board";
import { toIsoDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

interface CalendarViewProps {
  tree: BoardTree;
  priorities: CardPriority[];
  onOpenCard: (card: Card) => void;
  onReschedule: (cardId: number, dueDate: string | null) => void;
}

/**
 * Due dates on a month grid. Dragging a card to another day PATCHes its due
 * date — the only place in the app where a drag changes a date rather than an
 * order.
 *
 * Cards without a due date cannot appear on a grid of days, so they sit in a
 * rail beside it; dragging one onto a day schedules it.
 */
export function CalendarView({
  tree,
  priorities,
  onOpenCard,
  onReschedule,
}: CalendarViewProps) {
  const calendarRef = useRef<FullCalendar>(null);
  const railRef = useRef<HTMLElement>(null);

  // FullCalendar only accepts external drags from an element registered as a
  // Draggable. `create: false` means the drop reports the date and lets the
  // server-backed refetch place the card, rather than FullCalendar inventing a
  // local event we would then have to reconcile.
  useEffect(() => {
    if (!railRef.current) return;
    const draggable = new Draggable(railRef.current, {
      itemSelector: "[data-card-id]",
      eventData: () => ({ create: false }),
    });
    return () => draggable.destroy();
  }, []);

  const cards = useMemo(
    () => tree.columns.flatMap((column) => column.cards),
    [tree.columns],
  );

  const scheduled = cards.filter((card) => card.dueDate != null);
  const unscheduled = cards.filter((card) => card.dueDate == null);

  const events = useMemo(
    () =>
      scheduled.map((card) => ({
        id: String(card.id),
        title: card.title,
        start: card.dueDate!,
        allDay: true,
        classNames: [card.completedAt ? "opacity-60 line-through" : ""],
        extendedProps: { cardId: card.id },
      })),
    [scheduled],
  );

  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1 overflow-auto p-4 [&_.fc]:text-sm [&_.fc-event]:cursor-pointer [&_.fc-event]:border-none [&_.fc-event]:bg-primary/15 [&_.fc-event]:px-1 [&_.fc-event]:text-foreground">
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          height="auto"
          firstDay={1}
          events={events}
          editable
          droppable
          eventClick={(info) => {
            const card = cards.find((c) => c.id === Number(info.event.id));
            if (card) onOpenCard(card);
          }}
          eventDrop={(info) => {
            const date = info.event.start;
            if (date) onReschedule(Number(info.event.id), toIsoDate(date));
          }}
          // A card dragged in from the unscheduled rail arrives as an external
          // drop; the rail item carries its id in the drag payload.
          drop={(info) => {
            const cardId = Number(info.draggedEl.dataset.cardId);
            if (cardId) onReschedule(cardId, toIsoDate(info.date));
          }}
          headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
        />
      </div>

      <aside
        ref={railRef}
        className="flex w-56 shrink-0 flex-col gap-2 overflow-y-auto border-l p-3"
      >
        <h2 className="text-xs font-medium text-muted-foreground">
          Unscheduled · {unscheduled.length}
        </h2>
        {unscheduled.length === 0 && (
          <p className="text-xs text-muted-foreground">Every card has a date.</p>
        )}
        {unscheduled.map((card) => {
          const priority = priorities.find((p) => p.code === card.priority);
          return (
            <button
              key={card.id}
              data-card-id={card.id}
              onClick={() => onOpenCard(card)}
              className={cn(
                "rounded-lg border bg-card p-2 text-left text-sm",
                "hover:border-primary/40",
              )}
            >
              {card.title}
              {priority && (
                <span className="mt-1 block text-xs text-muted-foreground">{priority.label}</span>
              )}
            </button>
          );
        })}
        {unscheduled.length > 0 && (
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
            Drag one onto a day to schedule it.
          </p>
        )}
      </aside>
    </div>
  );
}
