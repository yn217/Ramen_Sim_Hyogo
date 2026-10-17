import { useEffect, useRef } from "react";
import { useFxEvents } from "./fx-bus.js";
import "./idle-nudge.css";

/**
 * Idle nudge for the kitchen (display only). After IDLE_MS without input or effect events it marks one control
 * with data-idle-nudge="true" so the player can see what to do next. It never prevents or intercepts events
 * and never changes game state.
 */

const IDLE_MS = 12000;
const NUDGE_MS = 4000;
const NUDGE_ATTR = "data-idle-nudge";
const STATIC_CLASS = "idle-nudge-static";
/** Same tutorial root the coach-mark layer renders; no nudge while it is open. */
const TUTORIAL_SELECTOR = '[data-role="kitchen-tutorial"]';
/** Ingredient palette, as targeted by KitchenTutorial. */
const PALETTE_SELECTOR = ".ingredient-panel";
/** Taste button, as targeted by KitchenTutorial. */
const TASTE_SELECTOR = ".kitchen-taste";
/** Filled bowl slots; slot tiles carry the "occupied" class when they hold a topping. */
const FILLED_SLOT_SELECTOR = ".slot-grid .slot-tile.occupied";

const passive: AddEventListenerOptions = { passive: true };

function clearNudge(): void {
  document.querySelectorAll(`[${NUDGE_ATTR}]`).forEach((element) => {
    element.removeAttribute(NUDGE_ATTR);
    element.classList.remove(STATIC_CLASS);
  });
}

function chooseTargetSelector(): string {
  return document.querySelector(FILLED_SLOT_SELECTOR) === null ? PALETTE_SELECTOR : TASTE_SELECTOR;
}

export function IdleNudge({ reducedMotion, disabled }: { reducedMotion?: boolean; disabled?: boolean }) {
  // Latest activity handler, so the fx-bus subscription always calls the current effect's restart.
  const activityRef = useRef<() => void>(() => {});
  useFxEvents(() => activityRef.current());

  useEffect(() => {
    if (disabled) {
      clearNudge();
      return;
    }

    let idleId: number | undefined;
    let hideId: number | undefined;

    const hide = () => {
      if (hideId !== undefined) window.clearTimeout(hideId);
      hideId = undefined;
      clearNudge();
    };

    const fire = () => {
      idleId = undefined;
      if (document.querySelector(TUTORIAL_SELECTOR) !== null) {
        arm();
        return;
      }
      const target = document.querySelector(chooseTargetSelector());
      if (target === null) {
        arm();
        return;
      }
      clearNudge();
      target.setAttribute(NUDGE_ATTR, "true");
      if (reducedMotion) target.classList.add(STATIC_CLASS);
      hideId = window.setTimeout(() => {
        hideId = undefined;
        clearNudge();
      }, NUDGE_MS);
    };

    const arm = () => {
      if (idleId !== undefined) window.clearTimeout(idleId);
      idleId = window.setTimeout(fire, IDLE_MS);
    };

    const activity = () => {
      hide();
      arm();
    };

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
  }, [disabled, reducedMotion]);

  return null;
}
