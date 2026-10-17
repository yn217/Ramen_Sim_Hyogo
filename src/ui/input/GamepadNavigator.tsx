/**
 * Gamepad support (#85): moves focus between focusable controls with the D-pad / left stick and activates them with the
 * confirm button; cancel sends Escape. Renders nothing.
 *
 * Uses the standard Gamepad API mapping: buttons[0] = A (confirm), [1] = B (cancel), [9] = Start (confirm),
 * [12..15] = D-pad up/down/left/right, axes[0]/[1] = left stick. The RAF loop runs only while a pad is connected.
 */
import { useEffect } from "react";
import "./gamepad-nav.css";

type Dir = "up" | "down" | "left" | "right";
type Action = "confirm" | "cancel" | "start";

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="tab"]';
const DEADZONE = 0.5;
const REPEAT_DELAY_MS = 350;
const REPEAT_INTERVAL_MS = 140;

const BUTTON_CONFIRM = 0;
const BUTTON_CANCEL = 1;
const BUTTON_START = 9;
const BUTTON_DPAD: Record<Dir, number> = { up: 12, down: 13, left: 14, right: 15 };

function readPads(): Gamepad[] {
  const pads: Gamepad[] = [];
  if (typeof navigator.getGamepads !== "function") return pads;
  for (const pad of navigator.getGamepads()) {
    if (pad) pads.push(pad);
  }
  return pads;
}

function isButtonPressed(pads: readonly Gamepad[], index: number): boolean {
  return pads.some((pad) => pad.buttons[index]?.pressed === true);
}

/** Dominant left-stick direction across all pads, or undefined inside the deadzone. */
function stickDirection(pads: readonly Gamepad[]): Dir | undefined {
  let best: Dir | undefined;
  let bestMagnitude = DEADZONE;
  for (const pad of pads) {
    const x = pad.axes[0] ?? 0;
    const y = pad.axes[1] ?? 0;
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const magnitude = Math.max(ax, ay);
    if (magnitude > bestMagnitude) {
      bestMagnitude = magnitude;
      best = ax >= ay ? (x < 0 ? "left" : "right") : y < 0 ? "up" : "down";
    }
  }
  return best;
}

function currentDirection(pads: readonly Gamepad[]): Dir | undefined {
  for (const dir of ["up", "down", "left", "right"] as const) {
    if (isButtonPressed(pads, BUTTON_DPAD[dir])) return dir;
  }
  return stickDirection(pads);
}

function isVisible(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

function isEnabled(el: HTMLElement): boolean {
  if (el.getAttribute("aria-disabled") === "true") return false;
  if (el.hasAttribute("disabled") && (el as HTMLButtonElement).disabled) return false;
  if (el instanceof HTMLInputElement && el.type === "hidden") return false;
  return true;
}

/** The topmost open dialog (last in DOM order) if one is visible, otherwise the whole document. */
function getScope(): ParentNode {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [aria-modal="true"]'));
  for (let i = dialogs.length - 1; i >= 0; i--) {
    const dialog = dialogs[i];
    if (dialog && isVisible(dialog)) return dialog;
  }
  return document;
}

function getCandidates(scope: ParentNode): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    // Inert or aria-hidden subtrees cannot take focus; picking them would leave the D-pad stuck on one target.
    (el) => isEnabled(el) && isVisible(el) && !el.closest('[inert], [aria-hidden="true"]'),
  );
}

function centerOf(el: HTMLElement): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Nearest candidate whose center lies in the pressed direction; score = primary + 2 x perpendicular. */
function findNeighbor(from: HTMLElement, candidates: readonly HTMLElement[], dir: Dir): HTMLElement | undefined {
  const origin = centerOf(from);
  let best: HTMLElement | undefined;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const el of candidates) {
    if (el === from) continue;
    const c = centerOf(el);
    const dx = c.x - origin.x;
    const dy = c.y - origin.y;
    let primary = 0;
    let perpendicular = 0;
    if (dir === "up") {
      primary = -dy;
      perpendicular = Math.abs(dx);
    } else if (dir === "down") {
      primary = dy;
      perpendicular = Math.abs(dx);
    } else if (dir === "left") {
      primary = -dx;
      perpendicular = Math.abs(dy);
    } else {
      primary = dx;
      perpendicular = Math.abs(dy);
    }
    if (primary <= 0) continue;
    const score = primary + 2 * perpendicular;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

function focusElement(el: HTMLElement): void {
  el.focus({ preventScroll: false });
  el.scrollIntoView({ block: "nearest" });
}

function moveFocus(dir: Dir): void {
  const candidates = getCandidates(getScope());
  if (candidates.length === 0) return;
  const active = document.activeElement;
  const current = active instanceof HTMLElement && candidates.includes(active) ? active : undefined;
  if (!current) {
    const first = candidates[0];
    if (first) focusElement(first);
    return;
  }
  const next = findNeighbor(current, candidates, dir);
  if (next) focusElement(next);
}

function performAction(action: Action): void {
  if (action === "cancel") {
    const target: Element = document.activeElement ?? document.body;
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return;
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) active.click();
}

export function GamepadNavigator() {
  useEffect(() => {
    const root = document.documentElement;
    let rafId: number | undefined;
    let held: { dir: Dir; nextAt: number } | undefined;
    const prevPressed: Record<Action, boolean> = { confirm: false, cancel: false, start: false };

    const markGamepadActive = () => root.classList.add("gamepad-active");

    const tick = (now: number) => {
      rafId = undefined;
      const pads = readPads();
      if (pads.length === 0) {
        held = undefined;
        return;
      }

      const pressed: Record<Action, boolean> = {
        confirm: isButtonPressed(pads, BUTTON_CONFIRM),
        cancel: isButtonPressed(pads, BUTTON_CANCEL),
        start: isButtonPressed(pads, BUTTON_START),
      };
      // Confirm and Start both click the focused control: fire at most one click per frame.
      let clicked = false;
      for (const action of ["confirm", "cancel", "start"] as const) {
        if (pressed[action] && !prevPressed[action]) {
          markGamepadActive();
          const isClick = action !== "cancel";
          if (!isClick || !clicked) performAction(action);
          if (isClick) clicked = true;
        }
        prevPressed[action] = pressed[action];
      }

      const dir = currentDirection(pads);
      if (dir === undefined) {
        held = undefined;
      } else if (!held || held.dir !== dir) {
        held = { dir, nextAt: now + REPEAT_DELAY_MS };
        markGamepadActive();
        moveFocus(dir);
      } else if (now >= held.nextAt) {
        held.nextAt = now + REPEAT_INTERVAL_MS;
        markGamepadActive();
        moveFocus(dir);
      }

      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId === undefined) rafId = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      rafId = undefined;
      held = undefined;
      prevPressed.confirm = false;
      prevPressed.cancel = false;
      prevPressed.start = false;
    };

    const onConnected = () => start();
    const onDisconnected = () => {
      if (readPads().length === 0) {
        stop();
        root.classList.remove("gamepad-active");
      }
    };
    // Only trusted (real) input switches back to mouse/keyboard mode; synthetic Escape from cancel does not.
    const onMouseOrKey = (event: Event) => {
      if (event.isTrusted) root.classList.remove("gamepad-active");
    };

    window.addEventListener("gamepadconnected", onConnected);
    window.addEventListener("gamepaddisconnected", onDisconnected);
    window.addEventListener("mousemove", onMouseOrKey);
    window.addEventListener("keydown", onMouseOrKey);
    if (readPads().length > 0) start();

    return () => {
      stop();
      window.removeEventListener("gamepadconnected", onConnected);
      window.removeEventListener("gamepaddisconnected", onDisconnected);
      window.removeEventListener("mousemove", onMouseOrKey);
      window.removeEventListener("keydown", onMouseOrKey);
      root.classList.remove("gamepad-active");
    };
  }, []);

  return null;
}
