import { useEffect, useRef, useState } from "react";
import { efxUrl } from "./fx-assets.js";
import { useFxEvents, type FxEvent } from "./fx-bus.js";
import "./koharu-reactions.css";

/** How long one expression mark stays on screen (the fade-out, when motion is on, happens in its last part). */
const DISPLAY_MS = 1400;

interface Mark {
  key: number;
  url: string;
}

/** Maps a cooking event to the EFX expression mark Koharu shows for it; null when the event shows no mark. */
function markIdFor(event: FxEvent): string | null {
  switch (event.type) {
    case "topping_added":
      if (event.ingredientId.includes("onion")) return "EFX020";
      if (event.ingredientId.includes("octopus")) return "EFX021";
      return "EFX018";
    case "technique_applied":
      return "EFX022";
    case "drop_valid":
      return "EFX015";
    case "drop_invalid":
      return "EFX005";
    case "auto_arranged":
      return "EFX004";
    case "taste_confirmed": {
      const values = Object.values(event.scores);
      const average = values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
      if (average >= 80) return "EFX019";
      if (average >= 65) return "EFX010";
      if (average >= 50) return "EFX009";
      return "EFX006";
    }
    case "vessel_changed":
      return "EFX002";
    case "history_navigated":
      return event.direction === "undo" ? "EFX001" : "EFX024";
    case "portion_changed":
      return "EFX015";
    case "screen_changed":
      return null;
    default:
      return null;
  }
}

/**
 * Koharu's expression marks (EFX art) reacting to cooking events from fx-bus. Mounted over the kitchen portrait.
 * Display-only: it never changes game state. One mark is shown at a time; a newer event replaces the older one.
 */
export function KoharuReactions(props: { reducedMotion: boolean }) {
  const [mark, setMark] = useState<Mark | null>(null);
  const counterRef = useRef(0);
  const timerRef = useRef<number | undefined>(undefined);

  const clearTimer = () => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  };

  useEffect(() => clearTimer, []);

  useFxEvents((event) => {
    const markId = markIdFor(event);
    // Events with no mark (e.g. screen_changed) leave the current mark and its timer untouched.
    if (markId === null) return;
    clearTimer();
    const url = efxUrl(markId);
    if (url === undefined) {
      setMark(null);
      return;
    }
    counterRef.current += 1;
    const key = counterRef.current;
    setMark({ key, url });
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined;
      setMark((current) => (current?.key === key ? null : current));
    }, DISPLAY_MS);
  });

  const rootClass = props.reducedMotion ? "koharu-reactions koharu-reactions--static" : "koharu-reactions";

  return (
    <div className={rootClass} aria-hidden="true">
      {mark ? (
        <div key={mark.key} className="koharu-reactions__mark">
          <img className="koharu-reactions__img" src={mark.url} alt="" draggable={false} />
        </div>
      ) : null}
    </div>
  );
}
