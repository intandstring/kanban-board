import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type CollisionDetection,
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
import { useCallback, useEffect, useRef, useState } from "react";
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
  const awaitingCommit = useRef(false);

  // What the user sees: the in-flight arrangement if dragging, else the truth.
  const view = preview ?? tree;

  /**
   * Hold the preview past the drop, until the tree reflects the move.
   *
   * The optimistic cache write happens inside the mutation's onMutate, which is
   * async — it awaits cancelQueries first. Dropping the preview on release
   * therefore rendered the *old* arrangement for a frame or two before the new
   * one landed, which looked like the card snapping back and then jumping over.
   * Any change to `tree` means the write (or a rollback, or a refetch) has
   * arrived and the preview has nothing left to say.
   */
  useEffect(() => {
    if (!awaitingCommit.current) return;
    awaitingCommit.current = false;
    setPreview(null);
  }, [tree]);

  /**
   * A dragged column travels with the pointer, and so do its cards — which
   * means its own children are always the nearest collision and a reorder could
   * never resolve to anywhere else. For a column drag, consider only the *other*
   * columns; card drags keep the default behaviour.
   */
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    const active = args.active.data.current;
    if (active?.type !== "column") return closestCorners(args);

    return closestCorners({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (container) =>
          container.data.current?.type === "column" &&
          container.data.current?.columnId !== active.columnId,
      ),
    });
  }, []);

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

    // Every draggable and droppable here carries the column it belongs to, so a
    // column drag can resolve whatever it is hovering — another column, a
    // column's card area, or one of its cards — to a single target column.
    // Requiring the pointer to be over the column element itself made column
    // reordering fail almost everywhere, since a column is mostly cards.
    const overColumnId = overData?.columnId as number | undefined;

    if (activeData?.type === "column") {
      if (overColumnId == null) return;
      const targetIndex = preview.columns.findIndex((c) => c.id === overColumnId);
      if (targetIndex < 0) return;
      setPreview(placeColumnAt(preview, activeData.columnId as number, targetIndex));
      return;
    }

    const cardId = active.id as number;

    // Over a column rather than one of its cards — its empty area, its header,
    // or its padding. All of them mean "put it in this column", appended.
    // Without the "column" case a drop on a header silently does nothing.
    if (overData?.type === "column-drop" || overData?.type === "column") {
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

    setActiveCard(null);
    setActiveColumnId(null);

    // Nothing to commit: drop the preview now rather than waiting for a tree
    // change that will never come.
    const settle = () => {
      awaitingCommit.current = false;
      setPreview(null);
    };

    if (!arrangement) return settle();

    if (activeData?.type === "column") {
      const columnId = activeData.columnId as number;
      const index = arrangement.columns.findIndex((c) => c.id === columnId);
      const original = tree.columns.findIndex((c) => c.id === columnId);
      // Unchanged — don't spend a request on it.
      if (index < 0 || index === original) return settle();

      const { beforeId, afterId } = neighboursAt(arrangement.columns, index, columnId);
      awaitingCommit.current = true;
      onMoveColumn(columnId, beforeId, afterId);
      return;
    }

    const cardId = active.id as number;
    const column = findColumnOfCard(arrangement, cardId);
    if (!column) return settle();

    const index = column.cards.findIndex((c) => c.id === cardId);
    const before = findColumnOfCard(tree, cardId);
    const beforeIndex = before?.cards.findIndex((c) => c.id === cardId) ?? -1;
    if (before?.id === column.id && beforeIndex === index) return settle();

    const { beforeId, afterId } = neighboursAt(column.cards, index, cardId);
    awaitingCommit.current = true;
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
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        awaitingCommit.current = false;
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
