import { useEffect, useRef, useState } from "react";
import { efxUrl } from "./fx-assets.js";
import { useFxEvents, type FxEvent } from "./fx-bus.js";
import "./koharu-reactions.css";

/** How long one expression mark stays on screen (the fade-out, when motion is on, happens in its last part). */
const DISPLAY_MS = 1400;
/** Quiet time (no fx events) before Koharu hums once (EFX016). */
const HUM_AFTER_MS = 25_000;
/** Quiet time before Koharu dozes off (EFX014); it stays until the next event. */
const SLEEP_AFTER_MS = 60_000;

/** Success marks get a subtle squash pop instead of the plain pop. */
const SQUASH_MARK_IDS = new Set(["EFX024", "EFX019", "EFX010"]);

/** pop: the default; squash: success marks; sleep: idle Zzz, which floats gently and is not auto-removed. */
type MarkVariant = "pop" | "squash" | "sleep";

const MARK_CLASS: Record<MarkVariant, string> = {
  pop: "koharu-reactions__mark",
  squash: "koharu-reactions__mark koharu-reactions__mark--squash",
  sleep: "koharu-reactions__mark koharu-reactions__mark--sleep",
};

interface Mark {
  key: number;
  url: string;
  variant: MarkVariant;
}

interface TimerSlot {
  current: number | undefined;
}

function cancel(slot: TimerSlot): void {
  if (slot.current !== undefined) {
    window.clearTimeout(slot.current);
    slot.current = undefined;
  }
}

/** Which EFX mark a technique shows; unknown techniques keep the roast mark. */
function techniqueMarkId(techniqueId: string): string {
  switch (techniqueId) {
    case "tech.clear_stock":
      return "EFX018";
    case "tech.salt_balance":
      return "EFX009";
    default:
      return "EFX022";
  }
}

/** Maps a cooking event to the EFX expression mark Koharu shows for it; null when the event shows no mark. */
function markIdFor(event: FxEvent): string | null {
  switch (event.type) {
    case "topping_added":
      if (event.ingredientId.includes("onion")) return "EFX020";
      if (event.ingredientId.includes("octopus")) return "EFX021";
      return "EFX018";
    case "technique_applied":
      return techniqueMarkId(event.techniqueId);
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
    case "recipe_saved":
      return "EFX024";
    case "step_changed":
      if (event.step === "plating") return "EFX004";
      if (event.step === "tasting") return "EFX018";
      return null;
    case "screen_changed":
      return null;
    default:
      return null;
  }
}

/**
 * Koharu's expression marks (EFX art) reacting to cooking events from fx-bus. Mounted over the kitchen portrait.
 * Display-only: it never changes game state. One mark is shown at a time; a newer event replaces the older one.
 * Idle: after 25 s without any event Koharu hums once (EFX016); after 60 s she dozes (EFX014) until the next event.
 */
export function KoharuReactions(props: { reducedMotion: boolean }) {
  const [mark, setMark] = useState<Mark | null>(null);
  const counterRef = useRef(0);
  const timerRef = useRef<TimerSlot>({ current: undefined });
  const humRef = useRef<TimerSlot>({ current: undefined });
  const sleepRef = useRef<TimerSlot>({ current: undefined });

  const clearTimer = () => cancel(timerRef.current);

  const showMark = (markId: string, variant: MarkVariant) => {
    clearTimer();
    const url = efxUrl(markId);
    if (url === undefined) {
      setMark(null);
      return;
    }
    counterRef.current += 1;
    const key = counterRef.current;
    setMark({ key, url, variant });
    // The sleeping mark stays until replaced or dismissed by the next event.
    if (variant === "sleep") return;
    timerRef.current.current = window.setTimeout(() => {
      timerRef.current.current = undefined;
      setMark((current) => (current?.key === key ? null : current));
    }, DISPLAY_MS);
  };

  const armIdle = () => {
    cancel(humRef.current);
    cancel(sleepRef.current);
    humRef.current.current = window.setTimeout(() => {
      humRef.current.current = undefined;
      showMark("EFX016", "pop");
    }, HUM_AFTER_MS);
    sleepRef.current.current = window.setTimeout(() => {
      sleepRef.current.current = undefined;
      showMark("EFX014", "sleep");
    }, SLEEP_AFTER_MS);
  };

  useEffect(() => {
    armIdle();
    return () => {
      cancel(timerRef.current);
      cancel(humRef.current);
      cancel(sleepRef.current);
    };
    // Timers are created once per mount; showMark only touches refs and the state setter, which are stable.
  }, []);

  useFxEvents((event) => {
    // Every event (including screen_changed) restarts the idle countdown but never shows an idle mark by itself.
    armIdle();
    const markId = markIdFor(event);
    if (markId === null) {
      // Markless events leave the current mark and its timer untouched, but wake a dozing Koharu.
      setMark((current) => (current?.variant === "sleep" ? null : current));
      return;
    }
    showMark(markId, SQUASH_MARK_IDS.has(markId) ? "squash" : "pop");
  });

  const rootClass = props.reducedMotion ? "koharu-reactions koharu-reactions--static" : "koharu-reactions";

  return (
    <div className={rootClass} aria-hidden="true">
      {mark ? (
        <div key={mark.key} className={MARK_CLASS[mark.variant]}>
          <img className="koharu-reactions__img" src={mark.url} alt="" draggable={false} />
        </div>
      ) : null}
    </div>
  );
}
