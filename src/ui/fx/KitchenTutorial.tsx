import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFxEvents } from "./fx-bus.js";
import { storyProgressPort } from "../screens/game-session-story-progress-port.js";
import "./kitchen-tutorial.css";

/**
 * First-run guided tutorial (coach marks) for the cooking kitchen (Issue #4), mounted once at the app root.
 * Display only: it points at existing controls and never changes game state. The layer ignores the pointer
 * (only the card buttons accept clicks), so the kitchen stays fully playable underneath.
 */

const PROGRESS_KEY = "ramen-sim-hyogo.tutorial.kitchen.progress.v1";
const DONE_KEY = "ramen-sim-hyogo.tutorial.kitchen.done.v1";
const SETTINGS_KEY = "ramen-sim-hyogo.settings.v1";
const KITCHEN_SELECTOR = "main.kitchen-screen";
const POLL_MS = 500;
const TRACK_MS = 300;
const PAD = 8;
/** Gap between the target and the card when a target exists; leaves room for the pointing hand. */
const HAND_GAP = 64;
/** Gap used when there is no target, or when a caller of placeCoachCard does not specify one. */
const DEFAULT_GAP = 16;
const VIEWPORT_MARGIN = 12;
const OVERLAP_PAD = 8;
/** Card size used before the card has been measured (only before the first layout pass). */
const FALLBACK_CARD: CoachSize = { width: 420, height: 160 };

type Lang = "ja" | "en";
type StepIndex = 0 | 1 | 2 | 3;
type KitchenMode = "story" | "free";

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CoachSize {
  width: number;
  height: number;
}

export type CoachSide = "right" | "left" | "bottom" | "top" | "center";

export interface CoachPlacement {
  left: number;
  top: number;
  side: CoachSide;
}

const CANDIDATE_SIDES = ["right", "left", "bottom", "top"] as const;
type CandidateSide = (typeof CANDIDATE_SIDES)[number];

function candidateOrigin(side: CandidateSide, target: Rect, card: CoachSize, gap: number): { left: number; top: number } {
  const centerX = target.left + target.width / 2;
  const centerY = target.top + target.height / 2;
  switch (side) {
    case "right":
      return { left: target.left + target.width + gap, top: centerY - card.height / 2 };
    case "left":
      return { left: target.left - gap - card.width, top: centerY - card.height / 2 };
    case "bottom":
      return { left: centerX - card.width / 2, top: target.top + target.height + gap };
    case "top":
      return { left: centerX - card.width / 2, top: target.top - gap - card.height };
  }
}

function clampToViewport(left: number, top: number, card: CoachSize, viewport: CoachSize): { left: number; top: number } {
  return {
    left: Math.max(VIEWPORT_MARGIN, Math.min(left, viewport.width - VIEWPORT_MARGIN - card.width)),
    top: Math.max(VIEWPORT_MARGIN, Math.min(top, viewport.height - VIEWPORT_MARGIN - card.height)),
  };
}

function overlapArea(a: Rect, b: Rect): number {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

/**
 * Pure placement of the coach card relative to its target. Tries right, left, bottom, top in that order and
 * takes the first side whose clamped card rect does not intersect the target (inflated by OVERLAP_PAD). If every
 * side overlaps, the side with the smallest overlap area wins (earliest side on ties). A null target centers the card.
 */
export function placeCoachCard(
  target: Rect | null,
  card: CoachSize,
  viewport: CoachSize,
  gap: number = DEFAULT_GAP,
): CoachPlacement {
  if (target === null) {
    const centered = clampToViewport((viewport.width - card.width) / 2, (viewport.height - card.height) / 2, card, viewport);
    return { left: centered.left, top: centered.top, side: "center" };
  }
  const inflated: Rect = {
    left: target.left - OVERLAP_PAD,
    top: target.top - OVERLAP_PAD,
    width: target.width + OVERLAP_PAD * 2,
    height: target.height + OVERLAP_PAD * 2,
  };
  const candidates = CANDIDATE_SIDES.map((side) => {
    const origin = candidateOrigin(side, target, card, gap);
    const clamped = clampToViewport(origin.left, origin.top, card, viewport);
    const overlap = overlapArea({ left: clamped.left, top: clamped.top, width: card.width, height: card.height }, inflated);
    return { side, left: clamped.left, top: clamped.top, overlap };
  });
  const clear = candidates.find((candidate) => candidate.overlap === 0);
  const chosen = clear ?? candidates.reduce((best, next) => (next.overlap < best.overlap ? next : best));
  return { left: chosen.left, top: chosen.top, side: chosen.side };
}

interface StepDef {
  /** Selector of the element the hand points at; null means a centered message without a spotlight. */
  target: string | null;
}

const STEPS: readonly [StepDef, StepDef, StepDef, StepDef] = [
  { target: ".ingredient-panel" },
  { target: ".dish-canvas" },
  { target: ".kitchen-taste" },
  { target: null },
];

interface Copy {
  name: string;
  skip: string;
  done: string;
  texts: readonly [string, string, string, string];
}

const COPY: Record<Lang, Copy> = {
  ja: {
    name: "小春",
    skip: "スキップ",
    done: "おわり",
    texts: [
      "食材カードを押すか、どんぶりへドラッグして入れてみよう！",
      "どんぶりの具材はドラッグで動かせるよ。",
      "できたら『試食する』で味見しよう！",
      "おつかれさま！ 結果をヒントに何度でも作り直せるよ。",
    ],
  },
  en: {
    name: "Koharu",
    skip: "Skip",
    done: "Done",
    texts: [
      "Tap an ingredient card, or drag one into the bowl, to add it!",
      "You can drag the toppings in the bowl to move them around.",
      "When you're ready, press \"Taste\" to try your bowl!",
      "Well done! Use the results as hints and rebuild as many times as you like.",
    ],
  },
};

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function modeOf(element: Element | null): KitchenMode {
  return element?.getAttribute("data-mode") === "story" ? "story" : "free";
}

function scopedKey(base: string, mode: KitchenMode): string {
  return `${base}.${mode}`;
}

function readProgress(mode: KitchenMode): StepIndex {
  const raw = readStorage(scopedKey(PROGRESS_KEY, mode));
  if (raw === "1" || raw === "2" || raw === "3") return Number(raw) as StepIndex;
  return 0;
}

function writeProgress(mode: KitchenMode, step: StepIndex): void {
  try { window.localStorage.setItem(scopedKey(PROGRESS_KEY, mode), String(step)); }
  catch { /* keep the current step for this visit when storage is unavailable */ }
}

function writeDone(mode: KitchenMode): void {
  try {
    window.localStorage.setItem(scopedKey(DONE_KEY, mode), "done");
    window.localStorage.removeItem(scopedKey(PROGRESS_KEY, mode));
  } catch {
    /* storage unavailable: the in-memory dismissal still hides the tutorial for this visit */
  }
}

function isDone(mode: KitchenMode): boolean {
  return readStorage(scopedKey(DONE_KEY, mode)) === "done";
}

function readLocale(): Lang {
  const raw = readStorage(SETTINGS_KEY);
  if (!raw) return "ja";
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && (parsed as { locale?: unknown }).locale === "en") return "en";
  } catch {
    /* malformed settings fall back to Japanese */
  }
  return "ja";
}

function kitchenElement(): Element | null {
  return document.querySelector(KITCHEN_SELECTOR);
}

function prefersReducedMotion(): boolean {
  try {
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  } catch {
    /* fall through to the in-app setting */
  }
  return kitchenElement()?.getAttribute("data-reduced-motion") === "true";
}

function measure(selector: string | null): Rect | null {
  if (selector === null) return null;
  const element = document.querySelector(selector);
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function sameBox(a: Rect | null, b: Rect | null): boolean {
  if (a === null || b === null) return a === b;
  return a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
}

interface Layout {
  box: Rect | null;
  left: number;
  top: number;
  side: CoachSide;
}

function sameLayout(a: Layout | null, b: Layout): boolean {
  return a !== null && sameBox(a.box, b.box) && a.left === b.left && a.top === b.top && a.side === b.side;
}

export function KitchenTutorial() {
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState<StepIndex>(0);
  const [lang, setLang] = useState<Lang>("ja");
  const [layout, setLayout] = useState<Layout | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const runningRef = useRef(false);
  const stepRef = useRef<StepIndex>(0);
  const activeModeRef = useRef<KitchenMode>("free");
  const formalStepIdRef = useRef<string | null>(null);
  const dismissedModesRef = useRef(new Set<KitchenMode>());

  const begin = (mode = modeOf(kitchenElement())) => {
    if (mode === "story") storyProgressPort.setTutorialScene("cooking");
    runningRef.current = true;
    activeModeRef.current = mode;
    const formal = mode === "story" ? storyProgressPort.nextTutorialStep() : null;
    const formalIndex = formal ? ({ TUT01_SELECT_SOUP: 0, TUT01_ADD_TOPPING: 1, TUT01_TASTE: 2 } as Record<string, StepIndex>)[formal.id] : undefined;
    if (mode === "story" && formalIndex === undefined) {
      formalStepIdRef.current = null;
      runningRef.current = false;
      setRunning(false);
      return;
    }
    formalStepIdRef.current = formal?.id ?? null;
    const restoredStep = mode === "story" ? formalIndex! : readProgress(mode);
    stepRef.current = restoredStep;
    setLang(readLocale());
    setStep(restoredStep);
    setRunning(true);
  };

  const halt = () => {
    runningRef.current = false;
    setRunning(false);
  };

  const goTo = (next: StepIndex) => {
    stepRef.current = next;
    if (activeModeRef.current === "free") writeProgress(activeModeRef.current, next);
    setStep(next);
  };

  const advanceFormal = () => {
    const stepId = formalStepIdRef.current;
    if (!stepId) return;
    const result = storyProgressPort.completeTutorialStep(stepId);
    if (!result.ok) return;
    const next = storyProgressPort.nextTutorialStep();
    const index = next ? ({ TUT01_SELECT_SOUP: 0, TUT01_ADD_TOPPING: 1, TUT01_TASTE: 2 } as Record<string, StepIndex>)[next.id] : undefined;
    if (index === undefined) {
      formalStepIdRef.current = null;
      halt();
      return;
    }
    formalStepIdRef.current = next!.id;
    stepRef.current = index;
    setStep(index);
  };

  const skipCurrent = () => {
    if (activeModeRef.current !== "story") { dismiss(); return; }
    const stepId = formalStepIdRef.current;
    if (!stepId || !storyProgressPort.skipTutorialStep(stepId).ok) return;
    const next = storyProgressPort.nextTutorialStep();
    const index = next ? ({ TUT01_SELECT_SOUP: 0, TUT01_ADD_TOPPING: 1, TUT01_TASTE: 2 } as Record<string, StepIndex>)[next.id] : undefined;
    if (index === undefined) { formalStepIdRef.current = null; halt(); return; }
    formalStepIdRef.current = next!.id;
    stepRef.current = index;
    setStep(index);
  };

  /** Skip and Done end this mode's tutorial without changing game progress. */
  const dismiss = () => {
    const mode = activeModeRef.current;
    dismissedModesRef.current.add(mode);
    writeDone(mode);
    halt();
  };

  const sync = () => {
    const kitchen = kitchenElement();
    if (kitchen === null || kitchen.querySelector('[data-tasting="true"], [role="dialog"]')) {
      if (runningRef.current) halt();
      return;
    }
    const mode = modeOf(kitchen);
    if (runningRef.current && activeModeRef.current !== mode) halt();
    if (!runningRef.current && !dismissedModesRef.current.has(mode) && !isDone(mode)) begin(mode);
  };

  useFxEvents((event) => {
    if (event.type === "screen_changed") {
      sync();
      return;
    }
    if (!runningRef.current) return;
    if (activeModeRef.current === "story") {
      const id = formalStepIdRef.current;
      if ((id === "TUT01_SELECT_SOUP" && event.type === "broth_changed") ||
          (id === "TUT01_ADD_TOPPING" && event.type === "topping_added") ||
          (id === "TUT01_TASTE" && event.type === "taste_confirmed")) advanceFormal();
      return;
    }
    if (stepRef.current === 0 && event.type === "topping_added") goTo(1);
    else if (stepRef.current === 1 && event.type === "drop_valid") goTo(2);
    else if (stepRef.current === 2 && event.type === "taste_confirmed") goTo(3);
  });

  useEffect(() => {
    sync();
    const id = window.setInterval(sync, POLL_MS);
    return () => window.clearInterval(id);
    // sync only touches refs and state setters, which are stable across renders.
  }, []);

  // Layout effect so the card is placed before paint; step changes alter the card's height.
  useLayoutEffect(() => {
    if (!running) {
      setLayout(null);
      return;
    }
    const target = STEPS[step].target;
    const update = () => {
      const box = measure(target);
      const rect = cardRef.current?.getBoundingClientRect();
      const card: CoachSize = rect && rect.height > 0 ? { width: rect.width, height: rect.height } : FALLBACK_CARD;
      const placed = placeCoachCard(box, card, { width: window.innerWidth, height: window.innerHeight }, box ? HAND_GAP : DEFAULT_GAP);
      const next: Layout = { box, left: placed.left, top: placed.top, side: placed.side };
      setLayout((previous) => (sameLayout(previous, next) ? previous : next));
    };
    update();
    const id = window.setInterval(update, TRACK_MS);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [running, step]);

  // The card remounts per step (entry animation); move keyboard focus to the new primary button.
  // Only when focus is not already on something the player is using (a step that advances on their own action keeps focus there).
  useEffect(() => {
    const active = document.activeElement;
    if (active && active !== document.body && !cardRef.current?.contains(active)) return;
    cardRef.current?.querySelector<HTMLButtonElement>(".kt-primary, .kt-skip")?.focus();
  }, [step, running]);

  if (!running) return null;

  const copy = COPY[lang];
  const reduced = prefersReducedMotion();
  const isLast = step === 3;
  const side: CoachSide = layout?.side ?? "center";
  const box = layout?.box ?? null;

  let spot: Rect | null = null;
  let handLeft = 0;
  let handTop = 0;
  let handClass = "";
  if (layout && box) {
    spot = { left: box.left - PAD, top: box.top - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 };
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    // The hand sits on the target's side that faces the card and points at the target.
    switch (side) {
      case "right":
        handLeft = spot.left + spot.width + 8;
        handTop = centerY - 20;
        handClass = "is-flip";
        break;
      case "left":
        handLeft = spot.left - 46;
        handTop = centerY - 20;
        break;
      case "bottom":
        handLeft = centerX - 18;
        handTop = spot.top + spot.height + 4;
        handClass = "kt-hand--up";
        break;
      case "top":
        handLeft = centerX - 18;
        handTop = spot.top - 40;
        handClass = "kt-hand--down";
        break;
      case "center":
        spot = null;
        break;
    }
  }

  return (
    <div className={`kt-layer${reduced ? " is-reduced" : ""}`} data-role="kitchen-tutorial" lang={lang}>
      {spot ? (
        <>
          <div className="kt-spot" style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}>
            <span className="kt-ring" />
          </div>
          <div className={`kt-hand${handClass ? ` ${handClass}` : ""}`} style={{ left: handLeft, top: handTop }}>
            <span className="kt-hand-inner">👉</span>
          </div>
        </>
      ) : (
        <div className="kt-backdrop" />
      )}
      <div
        ref={cardRef}
        className="kt-anchor"
        style={{ left: layout?.left ?? 0, top: layout?.top ?? 0 }}
      >
        <div className="kt-card" data-side={side} key={step} role="dialog" aria-label={copy.name}>
          <div className="kt-name">{copy.name}</div>
          <p className="kt-text">{activeModeRef.current === "story" && formalStepIdRef.current === "TUT01_SELECT_SOUP"
            ? (lang === "ja" ? "スープを選んで、ラーメンの土台を決めよう！" : "Choose a soup to set the foundation for your ramen!")
            : activeModeRef.current === "story" && formalStepIdRef.current === "TUT01_ADD_TOPPING"
              ? copy.texts[0]
              : activeModeRef.current === "story" && formalStepIdRef.current === "TUT01_TASTE"
                ? copy.texts[2]
                : copy.texts[step]}</p>
          <div className="kt-footer">
            <span className="kt-progress">{step + 1} / 4</span>
            <div className="kt-actions">
              {!isLast ? (
                <button type="button" className="kt-skip" onClick={skipCurrent}>{copy.skip}</button>
              ) : null}
              {isLast ? (
                <button type="button" className="kt-primary" onClick={dismiss}>{copy.done}</button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
