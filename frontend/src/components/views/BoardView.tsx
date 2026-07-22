import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { BoardTree, Card, CardPriority } from "@/api/types/board";
import { BoardColumn } from "@/components/board/BoardColumn";
import { CardTile } from "@/components/board/CardTile";
import { Button } from "@/components/ui/button";
import {
  findCard,
  findColumnOfCard,
  neighboursAt,
  placeCardAt,
  placeColumnAt,
} from "@/lib/arrange";

interface BoardViewProps {
  tree: BoardTree;
  priorities: CardPriority[];
  onMoveCard: (cardId: number, columnId: number, beforeId: number | null, afterId: number | null) => void;
  onMoveColumn: (columnId: number, beforeId: number | null, afterId: number | null) => void;
  onAddCard: (columnId: number, title: string) => void;
  onAddColumn: () => void;
  onDeleteColumn: (columnId: number) => void;
  onRenameColumn: (columnId: number, name: string) => void;
  onOpenCard: (card: Card) => void;
}

/**
 * The board, with drag and drop.
 *
 * While a drag is in flight the arrangement is held in local `preview` state
 * rather than written to the query cache — the pointer moves far more often
 * than the server should hear about it. On drop the preview is converted to
 * neighbour ids, handed to the mutation (which writes the cache optimistically),
 * and discarded.
 */
export function BoardView({
  tree,
  priorities,
  onMoveCard,
  onMoveColumn,
  onAddCard,
  onAddColumn,
  onDeleteColumn,
  onRenameColumn,
  onOpenCard,
}: BoardViewProps) {
  const [preview, setPreview] = useState<BoardTree | null>(null);
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [activeColumnId, setActiveColumnId] = useState<number | null>(null);

  // What the user sees: the in-flight arrangement if dragging, else the truth.
  const view = preview ?? tree;

  const sensors = useSensors(
    // A few pixels of travel before a drag starts, so clicking a card to open
    // it still registers as a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = ({ active }: DragStartEvent) => {
    const data = active.data.current;
    if (data?.type === "column") {
      setActiveColumnId(data.columnId as number);
    } else {
      setActiveCard(findCard(tree, active.id as number) ?? null);
    }
    setPreview(tree);
  };

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !preview) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    if (activeData?.type === "column") {
      if (overData?.type !== "column") return;
      const targetIndex = preview.columns.findIndex((c) => c.id === overData.columnId);
      if (targetIndex < 0) return;
      setPreview(placeColumnAt(preview, activeData.columnId as number, targetIndex));
      return;
    }

    const cardId = active.id as number;

    // Dropped onto the empty area of a column: append.
    if (overData?.type === "column-drop") {
      const columnId = overData.columnId as number;
      const column = preview.columns.find((c) => c.id === columnId);
      if (!column || column.cards.some((c) => c.id === cardId)) return;
      setPreview(placeCardAt(preview, cardId, columnId, column.cards.length));
      return;
    }

    // Dropped onto another card: take that card's slot.
    if (overData?.type === "card") {
      const overId = over.id as number;
      if (overId === cardId) return;

      const targetColumn = findColumnOfCard(preview, overId);
      if (!targetColumn) return;
      const index = targetColumn.cards.findIndex((c) => c.id === overId);
      setPreview(placeCardAt(preview, cardId, targetColumn.id, index));
    }
  };

  const handleDragEnd = ({ active }: DragEndEvent) => {
    const arrangement = preview;
    const activeData = active.data.current;

    setPreview(null);
    setActiveCard(null);
    setActiveColumnId(null);
    if (!arrangement) return;

    if (activeData?.type === "column") {
      const columnId = activeData.columnId as number;
      const index = arrangement.columns.findIndex((c) => c.id === columnId);
      if (index < 0) return;
      const { beforeId, afterId } = neighboursAt(arrangement.columns, index, columnId);
      // Nothing actually changed — don't spend a request on it.
      const original = tree.columns.findIndex((c) => c.id === columnId);
      if (index !== original) onMoveColumn(columnId, beforeId, afterId);
      return;
    }

    const cardId = active.id as number;
    const column = findColumnOfCard(arrangement, cardId);
    if (!column) return;

    const index = column.cards.findIndex((c) => c.id === cardId);
    const { beforeId, afterId } = neighboursAt(column.cards, index, cardId);

    const before = findColumnOfCard(tree, cardId);
    const beforeIndex = before?.cards.findIndex((c) => c.id === cardId) ?? -1;
    if (before?.id === column.id && beforeIndex === index) return;

    onMoveCard(cardId, column.id, beforeId, afterId);
  };

  const activeColumn = activeColumnId
    ? view.columns.find((c) => c.id === activeColumnId)
    : null;

  if (view.columns.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">
          This board has no columns yet.
        </p>
        <Button variant="outline" size="sm" onClick={onAddColumn}>
          <Plus className="size-4" />
          Add the first column
        </Button>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setPreview(null);
        setActiveCard(null);
        setActiveColumnId(null);
      }}
    >
      <div className="flex h-full items-start gap-3 overflow-x-auto p-4">
        <SortableContext
          items={view.columns.map((column) => `column-${column.id}`)}
          strategy={horizontalListSortingStrategy}
        >
          {view.columns.map((column) => (
            <BoardColumn
              key={column.id}
              column={column}
              labels={view.labels}
              priorities={priorities}
              onAddCard={onAddCard}
              onDeleteColumn={onDeleteColumn}
              onRenameColumn={onRenameColumn}
              onOpenCard={onOpenCard}
            />
          ))}
        </SortableContext>

        <Button
          variant="ghost"
          className="w-52 shrink-0 justify-start text-muted-foreground"
          onClick={onAddColumn}
        >
          <Plus className="size-4" />
          Add column
        </Button>
      </div>

      {/* Follows the cursor; the original tile hides itself while this shows. */}
      <DragOverlay>
        {activeCard && (
          <CardTile
            card={activeCard}
            labels={view.labels.filter((l) => activeCard.labelIds.includes(l.id))}
            priority={priorities.find((p) => p.code === activeCard.priority)}
            dragging
          />
        )}
        {activeColumn && (
          <div className="w-72 rounded-xl border bg-muted/80 p-3 text-sm font-medium shadow-lg">
            {activeColumn.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
