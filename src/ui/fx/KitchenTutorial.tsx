import { useEffect, useRef, useState } from "react";
import { useFxEvents } from "./fx-bus.js";
import "./kitchen-tutorial.css";

/**
 * First-run guided tutorial (coach marks) for the cooking kitchen (Issue #4), mounted once at the app root.
 * Display only: it points at existing controls and never changes game state. The layer ignores the pointer
 * (only the card buttons accept clicks), so the kitchen stays fully playable underneath.
 */

const DONE_KEY = "ramen-sim-hyogo.tutorial.kitchen.v1";
const SETTINGS_KEY = "ramen-sim-hyogo.settings.v1";
const KITCHEN_SELECTOR = "main.kitchen-screen";
const POLL_MS = 500;
const TRACK_MS = 300;
const PAD = 8;

type Lang = "ja" | "en";
type StepIndex = 0 | 1 | 2 | 3;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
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
  next: string;
  skip: string;
  done: string;
  texts: readonly [string, string, string, string];
}

const COPY: Record<Lang, Copy> = {
  ja: {
    name: "小春",
    next: "次へ",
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
    next: "Next",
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

function writeDone(): void {
  try {
    window.localStorage.setItem(DONE_KEY, "done");
  } catch {
    /* storage unavailable: the in-memory dismissal still hides the tutorial for this visit */
  }
}

function isDone(): boolean {
  return readStorage(DONE_KEY) === "done";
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

function measure(selector: string | null): Box | null {
  if (selector === null) return null;
  const element = document.querySelector(selector);
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function sameBox(a: Box | null, b: Box | null): boolean {
  if (a === null || b === null) return a === b;
  return a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
}

export function KitchenTutorial() {
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState<StepIndex>(0);
  const [lang, setLang] = useState<Lang>("ja");
  const [box, setBox] = useState<Box | null>(null);
  const runningRef = useRef(false);
  const stepRef = useRef<StepIndex>(0);
  const dismissedRef = useRef(false);

  const begin = () => {
    runningRef.current = true;
    stepRef.current = 0;
    setLang(readLocale());
    setStep(0);
    setRunning(true);
  };

  const halt = () => {
    runningRef.current = false;
    setRunning(false);
  };

  const goTo = (next: StepIndex) => {
    stepRef.current = next;
    setStep(next);
  };

  /** Skip and Done both end the tutorial for good. */
  const dismiss = () => {
    dismissedRef.current = true;
    writeDone();
    halt();
  };

  const sync = () => {
    if (kitchenElement() === null) {
      if (runningRef.current) halt();
      return;
    }
    if (!runningRef.current && !dismissedRef.current && !isDone()) begin();
  };

  useFxEvents((event) => {
    if (event.type === "screen_changed") {
      sync();
      return;
    }
    if (!runningRef.current) return;
    if (stepRef.current === 0 && event.type === "topping_added") goTo(1);
    else if (stepRef.current === 2 && event.type === "taste_confirmed") goTo(3);
  });

  useEffect(() => {
    sync();
    const id = window.setInterval(sync, POLL_MS);
    return () => window.clearInterval(id);
    // sync only touches refs and state setters, which are stable across renders.
  }, []);

  useEffect(() => {
    if (!running) {
      setBox(null);
      return;
    }
    const target = STEPS[step].target;
    const update = () => {
      const next = measure(target);
      setBox((previous) => (sameBox(previous, next) ? previous : next));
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

  if (!running) return null;

  const copy = COPY[lang];
  const reduced = prefersReducedMotion();
  const viewportHeight = window.innerHeight;
  const isLast = step === 3;

  let spot: Box | null = null;
  let handLeft = 0;
  let handTop = 0;
  let handOnLeft = true;
  let anchorClass = "kt-anchor--center";
  if (box) {
    spot = { left: box.left - PAD, top: box.top - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 };
    const centerY = box.top + box.height / 2;
    anchorClass = centerY < viewportHeight / 2 ? "kt-anchor--bottom" : "kt-anchor--top";
    handOnLeft = box.left >= 80;
    handLeft = handOnLeft ? spot.left - 46 : spot.left + spot.width + 8;
    handTop = centerY - 20;
  }

  return (
    <div className={`kt-layer${reduced ? " is-reduced" : ""}`} data-role="kitchen-tutorial" lang={lang}>
      {spot ? (
        <>
          <div className="kt-spot" style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}>
            <span className="kt-ring" />
          </div>
          <div className={`kt-hand${handOnLeft ? "" : " is-flip"}`} style={{ left: handLeft, top: handTop }}>
            <span className="kt-hand-inner">👉</span>
          </div>
        </>
      ) : (
        <div className="kt-backdrop" />
      )}
      <div className={`kt-anchor ${anchorClass}`}>
        <div className="kt-card" key={step} role="dialog" aria-label={copy.name}>
          <div className="kt-name">{copy.name}</div>
          <p className="kt-text">{copy.texts[step]}</p>
          <div className="kt-footer">
            <span className="kt-progress">{step + 1} / 4</span>
            <div className="kt-actions">
              {isLast ? null : (
                <button type="button" className="kt-skip" onClick={dismiss}>{copy.skip}</button>
              )}
              {isLast ? (
                <button type="button" className="kt-primary" onClick={dismiss}>{copy.done}</button>
              ) : (
                <button type="button" className="kt-primary" onClick={() => goTo((step + 1) as StepIndex)}>{copy.next}</button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
