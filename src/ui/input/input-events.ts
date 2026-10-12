/**
 * UI02 input vocabulary. Engine-independent: a platform adapter translates
 * native pointer/keyboard/gamepad events into these raw shapes, and the
 * InputManager normalizes them into logical actions.
 *
 * Coordinates for pointer events are whatever space the adapter supplies. The
 * dialogue and plating code pass logical (1920x1080) coordinates obtained from
 * GameViewport.windowToLogical, so drag thresholds are measured in logical px.
 */

export type RawPointerEvent = {
  readonly kind: "pointer";
  readonly phase: "down" | "move" | "up" | "cancel";
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly timeMs: number;
};

export type RawKeyEvent = {
  readonly kind: "key";
  readonly phase: "down" | "up";
  /** DOM-style key value: "Enter", " ", "Escape", "Tab", "ArrowUp", ... */
  readonly key: string;
  readonly shift?: boolean;
  readonly repeat?: boolean;
  readonly timeMs: number;
};

export type GamepadButtonName =
  | "south" // A / Cross
  | "east" // B / Circle
  | "dpad_up"
  | "dpad_down"
  | "dpad_left"
  | "dpad_right"
  | "left_bumper"
  | "right_bumper";

export type RawGamepadEvent = {
  readonly kind: "gamepad";
  readonly phase: "down" | "up";
  readonly button: GamepadButtonName;
  readonly repeat?: boolean;
  readonly timeMs: number;
};

export type RawInputEvent = RawPointerEvent | RawKeyEvent | RawGamepadEvent;

export type NavigationDirection = "up" | "down" | "left" | "right";

export type LogicalAction =
  | { readonly type: "confirm" }
  | { readonly type: "cancel" }
  | { readonly type: "navigate"; readonly direction: NavigationDirection }
  | { readonly type: "focus_next" }
  | { readonly type: "focus_previous" }
  /** Pointer went down and up without crossing the drag threshold. */
  | { readonly type: "tap"; readonly x: number; readonly y: number }
  | { readonly type: "drag_start"; readonly pointerId: number; readonly x: number; readonly y: number }
  | { readonly type: "drag_move"; readonly pointerId: number; readonly x: number; readonly y: number; readonly dx: number; readonly dy: number }
  | { readonly type: "drag_end"; readonly pointerId: number; readonly x: number; readonly y: number }
  | { readonly type: "drag_cancel"; readonly pointerId: number };

/** Keyboard keys that map to logical actions. Unmapped keys are ignored. */
export function mapKeyToAction(key: string, shift = false): LogicalAction | undefined {
  switch (key) {
    case "Enter":
    case " ":
    case "Spacebar":
      return { type: "confirm" };
    case "Escape":
    case "Esc":
      return { type: "cancel" };
    case "ArrowUp":
      return { type: "navigate", direction: "up" };
    case "ArrowDown":
      return { type: "navigate", direction: "down" };
    case "ArrowLeft":
      return { type: "navigate", direction: "left" };
    case "ArrowRight":
      return { type: "navigate", direction: "right" };
    case "Tab":
      return shift ? { type: "focus_previous" } : { type: "focus_next" };
    default:
      return undefined;
  }
}

/** Gamepad buttons that map to logical actions. Unmapped buttons are ignored. */
export function mapGamepadButtonToAction(button: GamepadButtonName): LogicalAction | undefined {
  switch (button) {
    case "south":
      return { type: "confirm" };
    case "east":
      return { type: "cancel" };
    case "dpad_up":
      return { type: "navigate", direction: "up" };
    case "dpad_down":
      return { type: "navigate", direction: "down" };
    case "dpad_left":
      return { type: "navigate", direction: "left" };
    case "dpad_right":
      return { type: "navigate", direction: "right" };
    case "left_bumper":
      return { type: "focus_previous" };
    case "right_bumper":
      return { type: "focus_next" };
  }
}
