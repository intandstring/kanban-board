import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Card, CardPriority, Column, Label } from "@/api/types/board";
import { CardTile } from "@/components/board/CardTile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface BoardColumnProps {
  column: Column;
  labels: Label[];
  priorities: CardPriority[];
  onAddCard: (columnId: number, title: string) => void;
  onDeleteColumn: (columnId: number) => void;
  onRenameColumn: (columnId: number, name: string) => void;
  onOpenCard: (card: Card) => void;
}

export function BoardColumn({
  column,
  labels,
  priorities,
  onAddCard,
  onDeleteColumn,
  onRenameColumn,
  onOpenCard,
}: BoardColumnProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [renaming, setRenaming] = useState(false);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: `column-${column.id}`, data: { type: "column", columnId: column.id } });

  // A separate droppable covering the card area, so a card dragged onto an
  // empty column still has something to land on.
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `column-drop-${column.id}`,
    data: { type: "column-drop", columnId: column.id },
  });

  const overLimit = column.wipLimit != null && column.cards.length > column.wipLimit;

  const submitCard = () => {
    const title = draft.trim();
    if (title) onAddCard(column.id, title);
    setDraft("");
    setAdding(false);
  };

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-xl border bg-muted/40",
        isDragging && "opacity-50",
      )}
    >
      <header className="flex items-center gap-1 px-3 py-2">
        <button
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${column.name}`}
          className="cursor-grab text-muted-foreground hover:text-foreground"
        >
          <GripVertical className="size-4" />
        </button>

        {renaming ? (
          <Input
            autoFocus
            defaultValue={column.name}
            className="h-7 text-sm"
            onBlur={(event) => {
              const name = event.target.value.trim();
              if (name && name !== column.name) onRenameColumn(column.id, name);
              setRenaming(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") setRenaming(false);
            }}
          />
        ) : (
          <button
            onClick={() => setRenaming(true)}
            className="flex-1 text-left text-sm font-medium"
          >
            {column.name}
          </button>
        )}

        <span
          className={cn(
            "rounded px-1.5 text-xs tabular-nums text-muted-foreground",
            overLimit && "bg-destructive/10 font-medium text-destructive",
          )}
          title={
            column.wipLimit != null
              ? `${column.cards.length} of a ${column.wipLimit}-card limit`
              : undefined
          }
        >
          {column.cards.length}
          {column.wipLimit != null && `/${column.wipLimit}`}
        </span>

        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground hover:text-destructive"
          aria-label={`Delete ${column.name}`}
          onClick={() => {
            // Deleting a column cascades its cards away, and there is no undo.
            const warning = column.cards.length
              ? `Delete "${column.name}" and its ${column.cards.length} card(s)? This cannot be undone.`
              : `Delete "${column.name}"?`;
            if (window.confirm(warning)) onDeleteColumn(column.id);
          }}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </header>

      <div
        ref={setDropRef}
        className={cn(
          "flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2",
          isOver && "rounded-lg bg-primary/5",
        )}
      >
        <SortableContext
          items={column.cards.map((card) => card.id)}
          strategy={verticalListSortingStrategy}
        >
          {column.cards.map((card) => (
            <CardTile
              key={card.id}
              card={card}
              labels={labels.filter((label) => card.labelIds.includes(label.id))}
              priority={priorities.find((p) => p.code === card.priority)}
              onOpen={onOpenCard}
            />
          ))}
        </SortableContext>

        {adding ? (
          <Input
            autoFocus
            value={draft}
            placeholder="Card title"
            className="h-9 bg-card text-sm"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={submitCard}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitCard();
              if (event.key === "Escape") {
                setDraft("");
                setAdding(false);
              }
            }}
          />
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="justify-start text-muted-foreground"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-4" />
            Add card
          </Button>
        )}
      </div>
    </section>
  );
}
