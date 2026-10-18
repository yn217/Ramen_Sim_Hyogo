import { useEffect, useReducer, useRef, type CSSProperties, type ReactNode } from "react";
import { transitionReducer, type TransitionState } from "./story-transition.js";
import { shotListDuration, timingFor, type PresentationMode, type ShotSpec, type TransitionPreset } from "./story-presentation.js";
import { StoryShotPlayer } from "./StoryShotPlayer.js";
import type { StoryMapLang } from "./story-map-strings.js";
import "./story-transition.css";

/** Longest we wait for art to load before showing the scene anyway (a missing image must never block a story event). */
export const PRELOAD_TIMEOUT_MS = 1200;

/** Total time budget for the per-letter stagger of the title card, so long titles still finish inside the card. */
const TITLE_STAGGER_BUDGET_MS = 360;
const SPARK_COUNT = 10;
const SPARKS = Array.from({ length: SPARK_COUNT }, (_, index) => index);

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
  /** Optional event cinematic (Issue #94). Plays in place of the title card; absent = unchanged behavior. */
  shots?: readonly ShotSpec[];
  /** Resolves shot caption keys (story locale). */
  shotText?: (key: string) => string;
  /** Called with a shot's sound cue id (silent when no audio is wired). */
  onSoundCue?: (cueId: string) => void;
  /** The conversation. Mounted once the cover is up, inert until the transition has finished. */
  children: ReactNode;
}

/**
 * Resolves when every url has loaded or failed, after the timeout, or when `signal` aborts, whichever comes first. Never
 * rejects. The timeout timer and the image handlers are released as soon as it settles, so nothing outlives the run; an
 * aborted preload is simply requested again by the next event (the browser cache serves what already arrived).
 */
export function preloadImages(urls: readonly string[], timeoutMs: number = PRELOAD_TIMEOUT_MS, signal?: AbortSignal): Promise<void> {
  if (urls.length === 0 || typeof Image === "undefined" || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    let pending = urls.length;
    let done = false;
    const images: HTMLImageElement[] = [];
    const finish = (): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", finish);
      images.forEach((image) => { image.onload = null; image.onerror = null; });
      resolve();
    };
    const settle = (): void => { pending -= 1; if (pending <= 0) finish(); };
    const timer = setTimeout(finish, timeoutMs);
    signal?.addEventListener("abort", finish);
    urls.forEach((url) => {
      const image = new Image();
      images.push(image);
      image.onload = settle;
      image.onerror = settle;
      image.src = url;
    });
  });
}

const fill: CSSProperties = { position: "absolute", inset: 0 };

/**
 * Title split into words and letters. Each letter carries an --i index for the staggered entrance; the whole card is labelled
 * by aria-label, so the letters themselves are hidden from assistive technology.
 */
function TitleLetters({ title }: { title: string }) {
  const total = Array.from(title).length;
  const step = Math.min(40, Math.round(TITLE_STAGGER_BUDGET_MS / Math.max(1, total)));
  let index = 0;
  return (
    <span className="story-transition__title" aria-hidden="true" style={{ "--step": `${step}ms` } as CSSProperties}>
      {title.split(" ").map((word, w) => (
        <span key={w}>
          {w > 0 ? " " : null}
          <span className="story-transition__word">
            {Array.from(word).map((letter) => {
              const i = index;
              index += 1;
              return <span key={i} className="story-transition__char" style={{ "--i": i } as CSSProperties}>{letter}</span>;
            })}
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * Story event start transition (Issue #41) around the conversation. It only decorates the entry: the dialogue's completion and
 * the reward are untouched, and skipping lands directly on the finished conversation screen.
 */
export function StoryEventPresentation({ lang, eventTitle, preset, mode, reducedMotion, preloadUrls = [], shots = [], shotText = (key) => key, onSoundCue, children }: StoryEventPresentationProps) {
  const baseTiming = timingFor(preset, reducedMotion);
  // A shot list replaces the title card and holds the scene-switch phase for its whole length (reduced motion: no shots).
  const playShots = shots.length > 0 && !reducedMotion;
  const timing = playShots ? { ...baseTiming, card: true, cardMs: shotListDuration(shots) } : baseTiming;
  const [state, dispatch] = useReducer(transitionReducer, undefined, (): TransitionState => ({ phase: reducedMotion ? "interactive" : "preloading", runId: 1 }));
  const runId = state.runId;

  useEffect(() => {
    if (state.phase !== "preloading") return;
    const abort = new AbortController();
    void preloadImages(preloadUrls, PRELOAD_TIMEOUT_MS, abort.signal).then(() => { if (!abort.signal.aborted) dispatch({ type: "preloaded", runId }); });
    return () => abort.abort();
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
    // Esc, Enter and Space skip the cover (keyboard; gamepad B sends Esc, gamepad A clicks the focused cover).
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" && event.key !== "Enter" && event.key !== " ") return;
      // Enter/Space skip only when focus is on the cover itself (or nowhere): a control the player focused keeps its keys.
      const active = document.activeElement;
      if (event.key !== "Escape" && active && active !== document.body && active !== coverRef.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) dispatch({ type: "skip", runId });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [state.phase, runId]);

  const covered = state.phase !== "interactive";
  // While covered, focus sits on the cover so a gamepad A press (a click on the focused element) skips instead of
  // re-activating the map button underneath. Once interactive, focus moves into the conversation.
  const coverRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (covered) { coverRef.current?.focus({ preventScroll: true }); return undefined; }
    const frame = requestAnimationFrame(() => {
      // Prefer Next explicitly: a selector list returns the first match in DOM order, which would be Log/Close (cancel).
      const root = contentRef.current;
      const target = root?.querySelector<HTMLElement>('[data-role="story.dialogue.next"]')
        ?? root?.querySelector<HTMLElement>('[role="dialog"] .skin-dialogue, [role="dialog"] [tabindex="0"]');
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [covered, runId]);
  const label = LABELS[lang].preset[preset] ?? "";
  const style = { "--cover-ms": `${timing.coverMs}ms`, "--reveal-ms": `${timing.revealMs}ms` } as CSSProperties;

  return (
    <div className="story-transition" data-role="story.transition" data-phase={state.phase} data-preset={preset} data-mode={mode} style={{ ...fill, pointerEvents: covered ? "auto" : "none" }}>
      {state.phase === "preloading" ? null : (
        <div ref={contentRef} className="story-transition__content" {...(covered ? { inert: true } : {})} style={{ ...fill, pointerEvents: covered ? "none" : "auto" }}>{children}</div>
      )}
      {covered ? (
        <div ref={coverRef} tabIndex={-1} className="story-transition__cover" data-role="story.transition.cover" data-phase={state.phase} data-mode={mode} data-preset={preset} style={style}
          onClick={() => dispatch({ type: "skip", runId })}>
          {mode === "cutin" ? <div className="story-transition__band" aria-hidden="true" /> : null}
          {mode === "cutin" && timing.card ? SPARKS.map((i) => (
            <span key={i} className="story-transition__spark" aria-hidden="true"
              style={{ "--a": `${i * (360 / SPARK_COUNT)}deg`, "--d": `${240 + (i % 3) * 40}ms` } as CSSProperties} />
          )) : null}
          {preset === "chapter_cg" ? (
            <>
              <div className="story-transition__curtain story-transition__curtain--left" aria-hidden="true" />
              <div className="story-transition__curtain story-transition__curtain--right" aria-hidden="true" />
            </>
          ) : null}
          {playShots && state.phase === "scene-switch" ? (
            <StoryShotPlayer shots={shots} text={shotText} {...(onSoundCue ? { onCue: onSoundCue } : {})} />
          ) : null}
          {timing.card && !playShots ? (
            <div className="story-transition__card" data-role="story.transition.card" role="group" aria-label={eventTitle}>
              {label ? <span className="story-transition__label" aria-hidden="true">{label}</span> : null}
              <TitleLetters title={eventTitle} />
              <span className="story-transition__rule" aria-hidden="true" />
            </div>
          ) : null}
          <span className="story-transition__hint">{LABELS[lang].skip}</span>
        </div>
      ) : null}
    </div>
  );
}
