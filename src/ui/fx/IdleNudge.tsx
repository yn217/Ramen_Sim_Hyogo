import { useEffect, useRef, useState } from "react";
import { useFxEvents } from "./fx-bus.js";
import "./idle-nudge.css";

/**
 * Idle nudge for the kitchen (display only). It reuses the kitchen's existing help hint (the same key the help panel
 * shows, computed by the caller from the game state) instead of keeping its own tutorial logic. After IDLE_MS without
 * input or effect events it shows that hint once as a small Koharu line and outlines the matching control. The same hint
 * is never shown twice in a row: it only shows again after the hint key changes. Nothing here prevents or intercepts
 * events, and nothing changes inventory, recipe, score or progress.
 */

const IDLE_MS = 15000;
const NUDGE_MS = 5000;
const NUDGE_ATTR = "data-idle-nudge";
/** Coach marks of the first-run tutorial; no nudge while they are open. */
const TUTORIAL_SELECTOR = '[data-role="kitchen-tutorial"]';
/** Any open modal dialog (story conversation, confirmations). */
const DIALOG_SELECTOR = '[role="dialog"][aria-modal="true"]';

const passive: AddEventListenerOptions = { passive: true };

function clearNudge(): void {
  document.querySelectorAll(`[${NUDGE_ATTR}]`).forEach((element) => element.removeAttribute(NUDGE_ATTR));
}

export interface IdleNudgeProps {
  /** Help hint key derived from the game state; undefined means nothing useful to suggest. */
  hintKey: string | undefined;
  /** Control to outline for the hint. It is only outlined when it exists and is enabled. */
  targetSelector: string | undefined;
  text: (key: string) => string;
  reducedMotion?: boolean;
  /** True while the tasting presentation or another blocking scene runs. */
  disabled?: boolean;
}

export function IdleNudge({ hintKey, targetSelector, text, reducedMotion, disabled }: IdleNudgeProps) {
  const [shownKey, setShownKey] = useState<string | undefined>(undefined);
  const [visible, setVisible] = useState(false);
  /** Last hint shown; it is not shown again until the hint changes. */
  const lastShownRef = useRef<string | undefined>(undefined);
  const activityRef = useRef<() => void>(() => {});
  useFxEvents(() => activityRef.current());

  useEffect(() => {
    // A different hint since the last show re-allows that one later (A shown -> B -> A shows again).
    if (hintKey !== lastShownRef.current) lastShownRef.current = undefined;
    if (disabled || !hintKey) {
      clearNudge();
      setVisible(false);
      return undefined;
    }
    let idleId: number | undefined;
    let hideId: number | undefined;

    const hide = () => {
      if (hideId !== undefined) window.clearTimeout(hideId);
      hideId = undefined;
      clearNudge();
      setVisible(false);
    };
    const arm = () => {
      if (idleId !== undefined) window.clearTimeout(idleId);
      idleId = window.setTimeout(fire, IDLE_MS);
    };
    const fire = () => {
      idleId = undefined;
      if (lastShownRef.current === hintKey) return;
      if (document.querySelector(TUTORIAL_SELECTOR) || document.querySelector(DIALOG_SELECTOR)) { arm(); return; }
      lastShownRef.current = hintKey;
      const target = targetSelector ? document.querySelector(targetSelector) : null;
      if (target && !target.matches(":disabled, [aria-disabled='true']")) target.setAttribute(NUDGE_ATTR, "true");
      setShownKey(hintKey);
      setVisible(true);
      hideId = window.setTimeout(hide, NUDGE_MS);
    };
    const activity = () => { hide(); arm(); };

    activityRef.current = activity;
    arm();
    window.addEventListener("pointerdown", activity, passive);
    window.addEventListener("keydown", activity, passive);
    window.addEventListener("wheel", activity, passive);
    return () => {
      if (idleId !== undefined) window.clearTimeout(idleId);
      if (hideId !== undefined) window.clearTimeout(hideId);
      window.removeEventListener("pointerdown", activity, passive);
      window.removeEventListener("keydown", activity, passive);
      window.removeEventListener("wheel", activity, passive);
      activityRef.current = () => {};
      clearNudge();
    };
  }, [disabled, hintKey, targetSelector]);

  if (!visible || !shownKey) return null;
  return (
    <p className={`idle-nudge-line${reducedMotion ? " idle-nudge-line--static" : ""}`} role="status" aria-live="polite" data-role="kitchen.idle-nudge">
      {text(shownKey)}
    </p>
  );
}
