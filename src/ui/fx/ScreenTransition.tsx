import { useEffect, useRef, useState } from "react";
import { useFxEvents } from "./fx-bus.js";
import "./screen-transition.css";

/**
 * Full-screen transition overlay (display only), mounted once at the app root. Listens to fx-bus "screen_changed" and plays a
 * reveal: the new screen is already mounted underneath, the overlay starts fully covering and animates away, then unmounts.
 * The overlay is pointer-events: none and never changes game state.
 */

type TransitionKind = "noren" | "ink" | "steam" | "blur" | "fade";

const DURATION_MS = 650;
const TOP_LEVEL_KITCHENS = new Set(["kitchen", "story-kitchen"]);
const TITLE_DESTINATIONS = new Set(["kitchen", "story-entry", "story-map"]);

function chooseTransitionKind(from: string, screen: string): TransitionKind {
  if (screen === "settings") return "blur";
  if (from === "title" && TITLE_DESTINATIONS.has(screen)) return "noren";
  if (TOP_LEVEL_KITCHENS.has(from) && screen === "title") return "ink";
  if (from === "settings") return "ink";
  if ((from === "story-map" && screen === "story-kitchen") || (from === "story-kitchen" && screen === "story-map")) return "steam";
  return "fade";
}

function shouldSkipMotion(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return true;
  try {
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  } catch { /* fall through to the attribute check */ }
  return document.querySelector('[data-reduced-motion="true"]') !== null;
}

interface ActiveTransition {
  id: number;
  kind: TransitionKind;
}

export function ScreenTransition() {
  const [active, setActive] = useState<ActiveTransition | null>(null);
  const counterRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  useFxEvents((event) => {
    if (event.type !== "screen_changed") return;
    if (shouldSkipMotion()) return;
    counterRef.current += 1;
    const id = counterRef.current;
    const kind = chooseTransitionKind(event.from, event.screen);
    setActive({ id, kind });
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setActive((current) => (current?.id === id ? null : current));
    }, DURATION_MS);
  });

  if (!active) return null;

  return (
    <div
      key={active.id}
      className={`screen-transition screen-transition--${active.kind}`}
      data-transition-kind={active.kind}
      aria-hidden="true"
    >
      {active.kind === "noren" ? (
        <>
          <div className="screen-transition__panel screen-transition__panel--left" />
          <div className="screen-transition__panel screen-transition__panel--right" />
          <div className="screen-transition__emblem">
            <span className="screen-transition__wisp screen-transition__wisp--1" />
            <span className="screen-transition__wisp screen-transition__wisp--2" />
            <span className="screen-transition__wisp screen-transition__wisp--3" />
            <span className="screen-transition__bowl" />
            <span className="screen-transition__rim" />
          </div>
        </>
      ) : null}
      {active.kind === "steam" ? <div className="screen-transition__band" /> : null}
      {active.kind === "ink" || active.kind === "blur" || active.kind === "fade" ? (
        <div className="screen-transition__layer" />
      ) : null}
    </div>
  );
}
