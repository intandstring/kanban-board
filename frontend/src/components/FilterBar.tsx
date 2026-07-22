import { Search, X } from "lucide-react";
import type { CardPriority, Label } from "@/api/types/board";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EMPTY_FILTERS, isFiltering, type DueFilter, type Filters } from "@/lib/filters";
import { badgeClasses, dotClasses } from "@/lib/palette";
import { cn } from "@/lib/utils";

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: "any", label: "Any date" },
  { value: "overdue", label: "Overdue" },
  { value: "week", label: "Next 7 days" },
  { value: "none", label: "No date" },
];

interface FilterBarProps {
  filters: Filters;
  labels: Label[];
  priorities: CardPriority[];
  matched: number;
  total: number;
  onChange: (filters: Filters) => void;
}

/**
 * Sits above the view switcher, not inside a view: the same filter applies to
 * the board, the table, and the calendar, and survives switching between them.
 */
export function FilterBar({
  filters,
  labels,
  priorities,
  matched,
  total,
  onChange,
}: FilterBarProps) {
  const active = isFiltering(filters);

  const toggle = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-5 py-2">
      <div className="relative">
        <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filters.text}
          placeholder="Search cards"
          aria-label="Search cards"
          className="h-7 w-44 pl-7 text-sm"
          onChange={(event) => onChange({ ...filters, text: event.target.value })}
        />
      </div>

      {labels.map((label) => {
        const on = filters.labelIds.includes(label.id);
        return (
          <button
            key={label.id}
            aria-pressed={on}
            onClick={() => onChange({ ...filters, labelIds: toggle(filters.labelIds, label.id) })}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium transition-opacity",
              badgeClasses(label.color),
              !on && "opacity-40 hover:opacity-70",
            )}
          >
            {label.name}
          </button>
        );
      })}

      {priorities.map((priority) => {
        const on = filters.priorities.includes(priority.code);
        return (
          <button
            key={priority.code}
            aria-pressed={on}
            title={`Priority: ${priority.label}`}
            onClick={() =>
              onChange({ ...filters, priorities: toggle(filters.priorities, priority.code) })
            }
            className={cn(
              "flex items-center gap-1.5 rounded border px-2 py-1 text-xs",
              on ? "border-primary/50 bg-primary/5" : "border-transparent text-muted-foreground",
            )}
          >
            <span className={cn("size-2 rounded-full", dotClasses(priority.color))} />
            {priority.label}
          </button>
        );
      })}

      <select
        aria-label="Due date filter"
        value={filters.due}
        onChange={(event) => onChange({ ...filters, due: event.target.value as DueFilter })}
        className="h-7 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring"
      >
        {DUE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <button
        aria-pressed={filters.hideDone}
        onClick={() => onChange({ ...filters, hideDone: !filters.hideDone })}
        className={cn(
          "rounded border px-2 py-1 text-xs",
          filters.hideDone
            ? "border-primary/50 bg-primary/5"
            : "border-transparent text-muted-foreground",
        )}
      >
        Hide done
      </button>

      {active && (
        <>
          <span className="text-xs tabular-nums text-muted-foreground">
            {matched} of {total}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-muted-foreground"
            onClick={() => onChange(EMPTY_FILTERS)}
          >
            <X className="size-3.5" />
            Clear
          </Button>
        </>
      )}
    </div>
  );
}
