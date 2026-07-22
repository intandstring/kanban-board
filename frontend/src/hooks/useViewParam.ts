import { useCallback, useEffect, useState } from "react";

export const VIEWS = ["board", "table", "calendar"] as const;
export type ViewName = (typeof VIEWS)[number];

function readView(): ViewName {
  const value = new URLSearchParams(window.location.search).get("view");
  return VIEWS.includes(value as ViewName) ? (value as ViewName) : "board";
}

/**
 * The current view, kept in the URL as `?view=`.
 *
 * In the URL rather than in component state so a view is linkable and survives
 * a reload — "here is the calendar" should be something you can send someone.
 * Written with replaceState, since flipping views is not navigation and should
 * not stack up back-button history.
 */
export function useViewParam(): [ViewName, (view: ViewName) => void] {
  const [view, setViewState] = useState<ViewName>(readView);

  // Keep up with the back/forward buttons if a real navigation ever happens.
  useEffect(() => {
    const onPopState = () => setViewState(readView());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const setView = useCallback((next: ViewName) => {
    const params = new URLSearchParams(window.location.search);
    if (next === "board") params.delete("view");
    else params.set("view", next);

    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
    setViewState(next);
  }, []);

  return [view, setView];
}
