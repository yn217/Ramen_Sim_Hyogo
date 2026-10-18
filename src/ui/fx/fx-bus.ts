import { useEffect, useRef } from "react";

/**
 * Display-only effect events. Game code announces what already happened (after the rule/commit succeeded); effect overlays listen
 * and animate. Nothing here can change game state, and an event with no listener is simply dropped.
 */
export type FxEvent =
  | { type: "topping_added"; ingredientId: string }
  | { type: "broth_changed"; ingredientId: string }
  | { type: "technique_applied"; techniqueId: string }
  | { type: "drop_valid" }
  | { type: "drop_invalid" }
  | { type: "auto_arranged" }
  | { type: "taste_confirmed"; scores: Readonly<Record<string, number>> }
  | { type: "vessel_changed"; vesselId: string }
  | { type: "history_navigated"; direction: "undo" | "redo" }
  | { type: "portion_changed" }
  | { type: "recipe_saved" }
  /** The cooking step tab changed: "recipe" | "cooking" | "plating" | "tasting". */
  | { type: "step_changed"; step: string }
  /** A top-level screen switched (title, kitchen, settings, story-entry, story-map, story-kitchen). */
  | { type: "screen_changed"; screen: string; from: string };

type Listener = (event: FxEvent) => void;
const listeners = new Set<Listener>();

export function emitFx(event: FxEvent): void {
  for (const listener of [...listeners]) {
    try { listener(event); } catch { /* an effect must never break the game */ }
  }
}

/** Subscribe for the lifetime of the component; the latest handler is always used. */
export function useFxEvents(handler: Listener): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const listener: Listener = (event) => ref.current(event);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);
}
