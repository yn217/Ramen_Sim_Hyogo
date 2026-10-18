import { useEffect, useMemo, useRef, useState } from "react";
import "./story-emote.css";
import { DialogueRunner, type DialogueDefinition, type DialogueView } from "../../../systems/dialogue/DialogueRunner.js";
import { DialogueBox } from "../hud/DialogueBox.js";
import { StoryBacklog, type StoryBacklogEntry } from "./StoryBacklog.js";
import type { HudTranslate } from "../hud/strings.js";
import { efxUrl } from "../../fx/fx-assets.js";

export interface StoryDialogueOverlayProps {
  dialogue: DialogueDefinition;
  /** Resolves a story text key to the current language. */
  text: (key: string) => string;
  /** Speaker display name. Narration (`narrator`) never gets a name plate: narration is not a character. */
  speakerName: (speakerId: string) => string | undefined;
  hudT: HudTranslate;
  /** Called exactly once when the conversation reaches its end. Closing early never calls it. */
  onComplete: () => void;
  onCancel: () => void;
  labels: { close: string };
}

/** Fade-out before onComplete / onCancel run. The caller unmounts the overlay from those callbacks. */
const FADE_OUT_MS = 200;
/** Lines ending with an exclamation mark get a tiny shake. */
const EXCITED = /[！!]\s*$/;

function isReducedMotion(el: Element | null): boolean {
  if (el?.closest('[data-reduced-motion="true"]')) return true;
  try {
    return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

const u = (n: number): string => `calc(var(--u) * ${n})`;
/** Session-only backlog cap; the oldest entries are dropped first. */
const LOG_CAP = 200;

export function appendLogEntry(prev: StoryBacklogEntry[], entry: StoryBacklogEntry): StoryBacklogEntry[] {
  if (prev.length > 0 && prev[prev.length - 1]!.seq === entry.seq) return prev;
  const next = [...prev, entry];
  return next.length > LOG_CAP ? next.slice(next.length - LOG_CAP) : next;
}

/**
 * Modal conversation for a story event. The DialogueRunner is the only owner of the position; this overlay never changes
 * game state itself: the caller records the event only from `onComplete`. Skip advances one node (it never completes the
 * event by itself) and cancelling leaves the event unplayed, so a half-read event can be replayed.
 *
 * Staging (decorative only, pointer-events none): dim fade-in, slow vignette, letterbox bars, a speaker spotlight on a
 * speaker change, a small shake on excited lines, and a fade-out before completion or cancel.
 */
export function StoryDialogueOverlay({ dialogue, text, speakerName, hudT, onComplete, onCancel, labels }: StoryDialogueOverlayProps) {
  const runner = useMemo(() => new DialogueRunner(dialogue), [dialogue]);
  const [view, setView] = useState<DialogueView | null>(() => runner.current());
  const [done, setDone] = useState(false);
  const [auto, setAuto] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [spot, setSpot] = useState(0);
  const [shake, setShake] = useState(0);
  const [history, setHistory] = useState<StoryBacklogEntry[]>([]);
  const [logOpen, setLogOpen] = useState(false);
  const logButtonRef = useRef<HTMLButtonElement>(null);
  /** Element that opened the log; focus returns there on close. */
  const logOpenerRef = useRef<HTMLElement | null>(null);
  /** Monotonic entry id: one per rendered view object, so strict-mode double effects dedupe but a revisited node still logs. */
  const seqRef = useRef(0);
  const loggedViewRef = useRef<DialogueView | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const prevSpeakerRef = useRef<string | undefined>(view?.type === "line" ? view.speakerId : undefined);
  /** Guards the single exit: onComplete and onCancel run at most once, and input is ignored while leaving. */
  const exitingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  // Session log: records only the lines the overlay has actually rendered.
  useEffect(() => {
    if (!view || view.type !== "line") return;
    if (loggedViewRef.current === view) return;
    loggedViewRef.current = view;
    const entry: StoryBacklogEntry = { seq: ++seqRef.current, nodeId: view.nodeId, speakerId: view.speakerId, textKey: view.textKey };
    setHistory((prev) => appendLogEntry(prev, entry));
  }, [view]);

  // Speaker emphasis and excitement, driven by the line the overlay renders.
  useEffect(() => {
    if (!view || view.type !== "line") return;
    if (view.speakerId !== prevSpeakerRef.current) {
      prevSpeakerRef.current = view.speakerId;
      if (view.speakerId !== "narrator") setSpot((n) => n + 1);
    }
    if (EXCITED.test(text(view.textKey).trim())) setShake((n) => n + 1);
    // Only the rendered view drives these effects; `text` identity changes must not replay them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // Two-pixel, 120 ms shake of the dialogue box (WAAPI, so it never remounts the typewriter state).
  useEffect(() => {
    const el = boxRef.current;
    if (shake === 0 || !el || isReducedMotion(rootRef.current) || typeof el.animate !== "function") return;
    el.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-2px)" }, { transform: "translateX(2px)" }, { transform: "translateX(0)" }],
      { duration: 120, easing: "linear" },
    );
  }, [shake]);

  /** Runs `after` exactly once: immediately under reduced motion, otherwise after the 200 ms fade-out. */
  const exit = (after: () => void): void => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (isReducedMotion(rootRef.current)) { after(); return; }
    setLeaving(true);
    timerRef.current = window.setTimeout(() => { timerRef.current = null; after(); }, FADE_OUT_MS);
  };

  const sync = (next: DialogueView | null): void => {
    setView(next);
    if (runner.isComplete && !done) {
      setDone(true);
      exit(onComplete);
    }
  };
  const advance = (): void => { if (!done && !exitingRef.current && !logOpen && view?.type === "line") sync(runner.advance()); };
  const openLog = (): void => {
    if (exitingRef.current) return;
    logOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLogOpen(true);
  };
  const closeLog = (): void => {
    setLogOpen(false);
    const opener = logOpenerRef.current;
    logOpenerRef.current = null;
    // Restore after React re-enables the siblings (they are inert while the log is open).
    window.setTimeout(() => { (opener && opener.isConnected ? opener : logButtonRef.current)?.focus(); }, 0);
  };
  const choose = (id: string): void => {
    if (exitingRef.current || logOpen) return;
    const picked = view?.type === "choice" ? view.options.find((option) => option.id === id) : undefined;
    if (picked) setHistory((prev) => appendLogEntry(prev, { seq: ++seqRef.current, nodeId: `choice:${id}`, speakerId: "choice", textKey: picked.textKey }));
    sync(runner.choose(id));
  };

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" data-role="story.dialogue" data-leaving={leaving ? "true" : "false"} className="story-dialogue-root"
      style={{ position: "absolute", inset: 0, zIndex: 20 }}
      onClick={(event) => { if (!logOpen && event.target === event.currentTarget) advance(); }}>
      <div aria-hidden="true" className="story-dialogue-dim" style={{ position: "absolute", inset: 0, background: "rgba(20,10,4,.45)", pointerEvents: "none" }} />
      <div aria-hidden="true" className="story-dialogue-vignette" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
      <div aria-hidden="true" className="story-dialogue-bar story-dialogue-bar-top" style={{ position: "absolute", left: 0, right: 0, top: 0, height: "6%", background: "#000", pointerEvents: "none" }} />
      <div aria-hidden="true" className="story-dialogue-bar story-dialogue-bar-bottom" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "6%", background: "#000", pointerEvents: "none" }} />
      <button ref={logButtonRef} type="button" data-role="story.dialogue.log" onClick={openLog} inert={logOpen} aria-haspopup="dialog" aria-expanded={logOpen}
        style={{ position: "absolute", right: u(180), top: u(24), font: "inherit", fontWeight: 700, fontSize: u(26), padding: `${u(6)} ${u(18)}`, borderRadius: u(10), border: `${u(2)} solid #c8892a`, background: "rgba(255,248,230,.9)", cursor: "pointer" }}>{hudT("dialogue.log")}</button>
      <button type="button" inert={logOpen} onClick={() => { if (!logOpen) exit(onCancel); }} aria-label={labels.close}
        style={{ position: "absolute", right: u(24), top: u(24), font: "inherit", fontWeight: 700, fontSize: u(26), padding: `${u(6)} ${u(18)}`, borderRadius: u(10), border: `${u(2)} solid #c8892a`, background: "rgba(255,248,230,.9)", cursor: "pointer" }}>{labels.close}</button>
      {view ? (
        <div ref={boxRef} inert={logOpen} style={{ position: "absolute", left: u(320), top: u(790) }}>
          {view.type === "line" && view.effectId !== undefined && efxUrl(view.effectId) ? (
            <img key={view.nodeId} src={efxUrl(view.effectId)} alt="" aria-hidden="true" draggable={false} className="story-emote"
              style={{ left: u(-20), top: u(-150), width: u(150), height: u(150) }} />
          ) : null}
          {spot > 0 ? (
            <div key={spot} aria-hidden="true" className="story-dialogue-spot"
              style={{ position: "absolute", left: u(-40), top: u(-170), width: u(520), height: u(300), pointerEvents: "none" }} />
          ) : null}
          <DialogueBox
            {...(view.type === "line" && view.speakerId !== "narrator" && speakerName(view.speakerId) ? { speaker: speakerName(view.speakerId)! } : {})}
            t={hudT} width={1280} height={240}
            text={view.type === "line" ? text(view.textKey) : ""}
            {...(view.type === "choice" ? { choices: view.options.map((option) => ({ id: option.id, label: text(option.textKey) })) } : {})}
            autoActive={auto && !logOpen} onAdvance={advance}
            onChoose={choose}
            onSkip={advance}
            onLog={openLog}
            onAuto={() => { if (logOpen) return; setAuto(!auto); runner.setAutoAdvance(!auto); }} />
          {view.type === "line" ? (
            <button type="button" data-role="story.dialogue.next" onClick={advance}
              style={{ position: "absolute", right: u(60), bottom: u(40), font: "inherit", fontWeight: 700, fontSize: u(24), padding: `${u(4)} ${u(16)}`, border: 0, borderRadius: u(8), background: "rgba(200,137,42,.9)", color: "#fff7e8", cursor: "pointer" }}>{hudT("dialogue.next")} ▶</button>
          ) : null}
        </div>
      ) : null}
      {logOpen ? (
        <StoryBacklog entries={history} text={text} speakerName={speakerName} hudT={hudT} onClose={closeLog} />
      ) : null}
    </div>
  );
}
