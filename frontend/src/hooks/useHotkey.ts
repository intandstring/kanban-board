import { useEffect } from "react";

/**
 * Fires `handler` on a modifier + key chord (Cmd on macOS, Ctrl elsewhere).
 *
 * Inside a text field only the Cmd form is honoured: Ctrl-K there is the
 * long-standing "kill to end of line" binding, and stealing it would break
 * typing for anyone who uses it. Cmd chords carry no such meaning, so the
 * shortcut still works from the search box.
 */
export function useHotkey(key: string, handler: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key.toLowerCase()) return;
      if (!event.metaKey && !event.ctrlKey) return;

      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable;
      if (typing && !event.metaKey) return;

      event.preventDefault();
      handler();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, handler]);
}
