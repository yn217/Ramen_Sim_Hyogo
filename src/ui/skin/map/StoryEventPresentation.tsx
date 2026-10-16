import { useEffect, useReducer, type CSSProperties, type ReactNode } from "react";
import { transitionReducer, type TransitionState } from "./story-transition.js";
import { timingFor, type PresentationMode, type TransitionPreset } from "./story-presentation.js";
import type { StoryMapLang } from "./story-map-strings.js";
import "./story-transition.css";

/** Longest we wait for art to load before showing the scene anyway (a missing image must never block a story event). */
export const PRELOAD_TIMEOUT_MS = 1200;

const LABELS: Record<StoryMapLang, { preset: Partial<Record<TransitionPreset, string>>; skip: string }> = {
  ja: { preset: { discovery: "あたらしい発見", dramatic: "", chapter_cg: "物語の幕開け", minigame: "チャレンジ" }, skip: "クリック / Esc でスキップ" },
  en: { preset: { discovery: "A new discovery", dramatic: "", chapter_cg: "A new chapter", minigame: "Challenge" }, skip: "Click / Esc to skip" },
};

export interface StoryEventPresentationProps {
  lang: StoryMapLang;
  eventTitle: string;
  preset: TransitionPreset;
  mode: PresentationMode;
  reducedMotion: boolean;
  /** Art to load before the cover lifts. Failures and timeouts are ignored (the scene falls back to what is already visible). */
  preloadUrls?: readonly string[];
  /** The conversation. Mounted once the cover is up, inert until the transition has finished. */
  children: ReactNode;
}

/** Resolves when every url has loaded or failed, or after the timeout, whichever comes first. Never rejects. */
export function preloadImages(urls: readonly string[], timeoutMs: number = PRELOAD_TIMEOUT_MS): Promise<void> {
  if (urls.length === 0 || typeof Image === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    let pending = urls.length;
    const settle = (): void => { pending -= 1; if (pending <= 0) resolve(); };
    const timer = setTimeout(resolve, timeoutMs);
    urls.forEach((url) => {
      const image = new Image();
      image.onload = settle;
      image.onerror = settle;
      image.src = url;
    });
    void timer;
  });
}

const fill: CSSProperties = { position: "absolute", inset: 0 };

/**
 * Story event start transition (Issue #41) around the conversation. It only decorates the entry: the dialogue's completion and
 * the reward are untouched, and skipping lands directly on the finished conversation screen.
 */
export function StoryEventPresentation({ lang, eventTitle, preset, mode, reducedMotion, preloadUrls = [], children }: StoryEventPresentationProps) {
  const timing = timingFor(preset, reducedMotion);
  const [state, dispatch] = useReducer(transitionReducer, undefined, (): TransitionState => ({ phase: reducedMotion ? "interactive" : "preloading", runId: 1 }));
  const runId = state.runId;

  useEffect(() => {
    if (state.phase !== "preloading") return;
    let live = true;
    void preloadImages(preloadUrls).then(() => { if (live) dispatch({ type: "preloaded", runId }); });
    return () => { live = false; };
    // preloadUrls identity changes every render for inline arrays; the run is bound to the event, so it is read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, runId]);

  useEffect(() => {
    const wait = state.phase === "covering" ? timing.coverMs : state.phase === "scene-switch" ? timing.cardMs : state.phase === "revealing" ? timing.revealMs : null;
    if (wait === null) return;
    const timer = setTimeout(() => {
      if (state.phase === "covering") dispatch({ type: "coverDone", runId, hasCard: timing.card });
      else if (state.phase === "scene-switch") dispatch({ type: "cardDone", runId });
      else dispatch({ type: "revealDone", runId });
    }, wait);
    return () => clearTimeout(timer);
  }, [state.phase, runId, timing.coverMs, timing.cardMs, timing.revealMs, timing.card]);

  useEffect(() => {
    if (state.phase === "interactive" || state.phase === "idle") return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dispatch({ type: "skip", runId });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [state.phase, runId]);

  const covered = state.phase !== "interactive";
  const label = LABELS[lang].preset[preset] ?? "";
  const style = { "--cover-ms": `${timing.coverMs}ms`, "--reveal-ms": `${timing.revealMs}ms` } as CSSProperties;

  return (
    <div className="story-transition" data-role="story.transition" data-phase={state.phase} data-preset={preset} data-mode={mode} style={{ ...fill, pointerEvents: covered ? "auto" : "none" }}>
      {state.phase === "preloading" ? null : (
        <div className="story-transition__content" {...(covered ? { inert: true } : {})} style={{ ...fill, pointerEvents: covered ? "none" : "auto" }}>{children}</div>
      )}
      {covered ? (
        <div className="story-transition__cover" data-role="story.transition.cover" data-phase={state.phase} data-mode={mode} style={style}
          onClick={() => dispatch({ type: "skip", runId })}>
          {timing.card && state.phase !== "revealing" ? (
            <div className="story-transition__card" data-role="story.transition.card">
              {label ? <span className="story-transition__label">{label}</span> : null}
              <span className="story-transition__title">{eventTitle}</span>
            </div>
          ) : null}
          <span className="story-transition__hint">{LABELS[lang].skip}</span>
        </div>
      ) : null}
    </div>
  );
}
