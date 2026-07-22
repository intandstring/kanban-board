/**
 * Due dates are plain calendar dates (`YYYY-MM-DD`), not instants — "due the
 * 14th" means the 14th wherever you are. Parsing them with `new Date(string)`
 * would read them as UTC midnight and shift the day for anyone west of
 * Greenwich, so they are split by hand and built in local time.
 */

export function parseDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toIsoDate(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function isOverdue(iso: string | null): boolean {
  return iso != null && parseDate(iso) < today();
}

/** "Today", "Tomorrow", "Yesterday", or a short date for anything further out. */
export function formatDueDate(iso: string): string {
  const date = parseDate(iso);
  const days = Math.round((date.getTime() - today().getTime()) / 86_400_000);

  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === today().getFullYear() ? undefined : "numeric",
  });
}
