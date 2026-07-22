/**
 * Colour names travel in the database (`label.color`, `card_priority.color`),
 * so the classes they map to must be written out here in full.
 *
 * Tailwind only emits classes it can literally see in the source — a computed
 * `bg-${color}-100` would compile to nothing. Adding a colour to a lookup table
 * therefore needs an entry here too; unknown names fall back to slate rather
 * than rendering an unstyled badge.
 */

const BADGE: Record<string, string> = {
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  red: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  green: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-200",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-200",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200",
  pink: "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-200",
};

const DOT: Record<string, string> = {
  slate: "bg-slate-400",
  red: "bg-red-500",
  amber: "bg-amber-500",
  green: "bg-green-500",
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  pink: "bg-pink-500",
};

/** Colour names offered when creating a label. */
export const LABEL_COLORS = Object.keys(BADGE);

export function badgeClasses(color: string): string {
  return BADGE[color] ?? BADGE.slate;
}

export function dotClasses(color: string): string {
  return DOT[color] ?? DOT.slate;
}
