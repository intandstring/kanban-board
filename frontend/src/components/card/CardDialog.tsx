import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Card, CardPriority, Label as BoardLabel } from "@/api/types/board";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { badgeClasses, dotClasses } from "@/lib/palette";
import { cn } from "@/lib/utils";

interface CardDialogProps {
  card: Card;
  labels: BoardLabel[];
  priorities: CardPriority[];
  onClose: () => void;
  onSave: (patch: { title: string; description: string | null; priority: string; dueDate: string | null }) => void;
  onDelete: () => void;
  onToggleLabel: (labelId: number, attached: boolean) => void;
  onAddChecklistItem: (text: string) => void;
  onUpdateChecklistItem: (id: number, text: string, done: boolean) => void;
  onDeleteChecklistItem: (id: number) => void;
}

/**
 * Card detail. Every field saves on commit (blur, Enter, or a select change)
 * rather than behind a Save button — the dialog is a view onto the card, not a
 * form with a pending state to reconcile.
 */
export function CardDialog({
  card,
  labels,
  priorities,
  onClose,
  onSave,
  onDelete,
  onToggleLabel,
  onAddChecklistItem,
  onUpdateChecklistItem,
  onDeleteChecklistItem,
}: CardDialogProps) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description ?? "");
  const [editingDescription, setEditingDescription] = useState(false);
  const [newItem, setNewItem] = useState("");

  // Re-seed only when a *different* card is opened. Keying off card.title or
  // card.description as well would let an unrelated refetch — saving the
  // description, say — overwrite a title the user is still typing.
  useEffect(() => {
    setTitle(card.title);
    setDescription(card.description ?? "");
    setEditingDescription(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  const save = (patch: Partial<{ title: string; description: string | null; priority: string; dueDate: string | null }>) => {
    onSave({
      title: patch.title ?? title,
      description: patch.description !== undefined ? patch.description : (description || null),
      priority: patch.priority ?? card.priority,
      dueDate: patch.dueDate !== undefined ? patch.dueDate : card.dueDate,
    });
  };

  const done = card.checklist.filter((item) => item.done).length;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="sr-only">Card detail</DialogTitle>
          <DialogDescription className="sr-only">
            Edit this card's title, description, priority, due date, labels, and checklist.
          </DialogDescription>
          <Input
            value={title}
            aria-label="Card title"
            className="h-9 border-transparent px-1 text-base font-medium shadow-none hover:border-input"
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => title.trim() && title !== card.title && save({ title: title.trim() })}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        </DialogHeader>

        <div className="grid max-h-[60svh] gap-4 overflow-y-auto px-1">
          {/* ---- description ---- */}
          <section className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Description</Label>
            {editingDescription ? (
              <Textarea
                autoFocus
                value={description}
                placeholder="Markdown supported"
                onChange={(event) => setDescription(event.target.value)}
                onBlur={() => {
                  setEditingDescription(false);
                  const next = description.trim() || null;
                  if (next !== (card.description ?? null)) save({ description: next });
                }}
              />
            ) : (
              <button
                onClick={() => setEditingDescription(true)}
                className="min-h-9 rounded-lg border border-transparent px-2 py-1.5 text-left hover:border-input"
              >
                {card.description ? (
                  <Markdown>{card.description}</Markdown>
                ) : (
                  <span className="text-sm text-muted-foreground">Add a description…</span>
                )}
              </button>
            )}
          </section>

          {/* ---- priority + due date ---- */}
          <div className="grid grid-cols-2 gap-3">
            <section className="grid gap-1.5">
              <Label htmlFor="card-priority" className="text-xs text-muted-foreground">
                Priority
              </Label>
              <Select
                value={card.priority}
                onValueChange={(value) => value && save({ priority: value as string })}
              >
                <SelectTrigger id="card-priority" className="w-full">
                  <PriorityLabel
                    priority={priorities.find((p) => p.code === card.priority)}
                    code={card.priority}
                  />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((priority) => (
                    <SelectItem key={priority.code} value={priority.code}>
                      <PriorityLabel priority={priority} code={priority.code} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </section>

            <section className="grid gap-1.5">
              <Label htmlFor="card-due" className="text-xs text-muted-foreground">
                Due date
              </Label>
              <Input
                id="card-due"
                type="date"
                value={card.dueDate ?? ""}
                onChange={(event) => save({ dueDate: event.target.value || null })}
              />
            </section>
          </div>

          {/* ---- labels ---- */}
          <section className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Labels</Label>
            {labels.length === 0 ? (
              <p className="text-sm text-muted-foreground">No labels on this board yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {labels.map((label) => {
                  const attached = card.labelIds.includes(label.id);
                  return (
                    <button
                      key={label.id}
                      aria-pressed={attached}
                      onClick={() => onToggleLabel(label.id, attached)}
                      className={cn(
                        "rounded px-2 py-1 text-xs font-medium transition-opacity",
                        badgeClasses(label.color),
                        !attached && "opacity-40 hover:opacity-70",
                      )}
                    >
                      {label.name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* ---- checklist ---- */}
          <section className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">
              Checklist{card.checklist.length > 0 && ` · ${done}/${card.checklist.length}`}
            </Label>
            <ul className="grid gap-1">
              {card.checklist.map((item) => (
                <li key={item.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={item.text}
                    className="size-4 accent-primary"
                    onChange={(event) =>
                      onUpdateChecklistItem(item.id, item.text, event.target.checked)
                    }
                  />
                  <Input
                    defaultValue={item.text}
                    className={cn(
                      "h-7 border-transparent px-1 shadow-none hover:border-input",
                      item.done && "text-muted-foreground line-through",
                    )}
                    onBlur={(event) => {
                      const text = event.target.value.trim();
                      if (text && text !== item.text) {
                        onUpdateChecklistItem(item.id, text, item.done);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-destructive"
                    aria-label={`Delete "${item.text}"`}
                    onClick={() => onDeleteChecklistItem(item.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2">
              <Plus className="size-4 text-muted-foreground" />
              <Input
                value={newItem}
                placeholder="Add an item"
                className="h-7 border-transparent px-1 shadow-none hover:border-input"
                onChange={(event) => setNewItem(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  const text = newItem.trim();
                  if (text) onAddChecklistItem(text);
                  setNewItem("");
                }}
              />
            </div>
          </section>
        </div>

        <footer className="flex justify-between border-t pt-3">
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              if (window.confirm(`Delete "${card.title}"? This cannot be undone.`)) {
                onDelete();
              }
            }}
          >
            <Trash2 className="size-4" />
            Delete card
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            Done
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

function PriorityLabel({
  priority,
  code,
}: {
  priority: CardPriority | undefined;
  code: string;
}) {
  return (
    <span className="flex items-center gap-2">
      <span className={cn("size-2 rounded-full", dotClasses(priority?.color ?? "slate"))} />
      {priority?.label ?? code}
    </span>
  );
}
