import type { ModeStack, PointerRoute } from "../../core/navigation/mode-stack.js";

import {
  mapGamepadButtonToAction,
  mapKeyToAction,
  type LogicalAction,
  type NavigationDirection,
  type RawGamepadEvent,
  type RawInputEvent,
  type RawKeyEvent,
  type RawPointerEvent,
} from "./input-events.js";

/** Scope id for the scene layer. Modal layers use their own layer id. */
export const SCENE_SCOPE = "scene";

export interface FocusRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface FocusTarget {
  readonly id: string;
  /** Optional geometry. When every target has one, arrow keys move to the nearest target in that direction. */
  readonly rect?: FocusRect;
}

export interface RoutedAction {
  /** "scene" or the id of the topmost modal that received the action. */
  readonly target: string;
  readonly action: LogicalAction;
}

export interface InputManagerOptions {
  readonly modeStack: ModeStack;
  /** Pointer travel (in the caller's coordinate units) before a press becomes a drag. Default 8. */
  readonly dragThreshold?: number;
  /**
   * Suppresses a second confirm/cancel/tap of the same kind inside this window, so
   * double-clicks and key bounce do not apply a command twice. Default 150 ms.
   */
  readonly actionDebounceMs?: number;
}

export type InputManagerError = "invalid_focus_targets" | "invalid_drag_threshold";

interface PointerCapture {
  readonly route: string;
  readonly downX: number;
  readonly downY: number;
  lastX: number;
  lastY: number;
  dragging: boolean;
}

const DEBOUNCED_TYPES: ReadonlySet<LogicalAction["type"]> = new Set(["confirm", "cancel", "tap"]);

/**
 * UI02 InputManager.
 *
 * - Normalizes pointer, keyboard and gamepad events into LogicalAction values.
 * - Pointer actions go only to the route that ModeStack reports for the press. The
 *   route is captured on pointer down, so a drag keeps its target until release.
 *   If a modal opens over a drag in progress, the drag is cancelled.
 * - Keyboard and gamepad actions go to the topmost modal, or to the scene.
 * - Owns focus per scope (scene or modal), which is shown only after keyboard or gamepad use.
 * - Suppresses duplicate presses: held keys (except auto-repeat navigation), a second
 *   pointer-down for an active pointer, and rapid repeats of confirm/cancel/tap.
 *
 * The manager is pure state. It has no timers, so callers supply `timeMs` on every event.
 */
export class InputManager {
  private readonly modeStack: ModeStack;
  private readonly dragThreshold: number;
  private readonly actionDebounceMs: number;
  private readonly pointers = new Map<number, PointerCapture>();
  private readonly held = new Set<string>();
  private readonly lastTypeTime = new Map<LogicalAction["type"], number>();
  private readonly focusables = new Map<string, readonly FocusTarget[]>();
  private readonly focusIds = new Map<string, string>();
  private focusVisibleFlag = false;

  constructor(options: InputManagerOptions) {
    const threshold = options.dragThreshold ?? 8;
    const debounce = options.actionDebounceMs ?? 150;
    if (!Number.isFinite(threshold) || threshold < 0) throw new RangeError("invalid_drag_threshold");
    if (!Number.isFinite(debounce) || debounce < 0) throw new RangeError("invalid_action_debounce");
    this.modeStack = options.modeStack;
    this.dragThreshold = threshold;
    this.actionDebounceMs = debounce;
  }

  /** True after keyboard or gamepad input and false after pointer input. */
  get focusVisible(): boolean {
    return this.focusVisibleFlag;
  }

  /** Scope that keyboard and gamepad input currently addresses. */
  activeScope(): string {
    return this.modeStack.topModal?.id ?? SCENE_SCOPE;
  }

  /**
   * Replaces the focusable targets of a scope. The current focus is kept if its
   * target still exists; otherwise focus moves to the first target.
   */
  setFocusables(scope: string, targets: readonly FocusTarget[]): InputManagerError | undefined {
    const ids = new Set<string>();
    for (const target of targets) {
      if (!target.id || ids.has(target.id)) return "invalid_focus_targets";
      if (target.rect && ![target.rect.x, target.rect.y, target.rect.width, target.rect.height].every(Number.isFinite)) {
        return "invalid_focus_targets";
      }
      ids.add(target.id);
    }
    this.focusables.set(scope, [...targets]);
    const current = this.focusIds.get(scope);
    if (targets.length === 0) {
      this.focusIds.delete(scope);
    } else if (!current || !ids.has(current)) {
      this.focusIds.set(scope, targets[0]!.id);
    }
    return undefined;
  }

  /** Focused target id in a scope, or undefined when the scope has no focusable targets. */
  focusOf(scope: string = this.activeScope()): string | undefined {
    return this.focusIds.get(scope);
  }

  /** Forgets all held keys and active pointers. Emits drag_cancel for any drag in progress. Call on window blur or scene change. */
  releaseAll(timeMs: number): RoutedAction[] {
    void timeMs;
    const out: RoutedAction[] = [];
    for (const [pointerId, capture] of this.pointers) {
      if (capture.dragging) out.push({ target: capture.route, action: { type: "drag_cancel", pointerId } });
    }
    this.pointers.clear();
    this.held.clear();
    return out;
  }

  handle(event: RawInputEvent): RoutedAction[] {
    switch (event.kind) {
      case "pointer":
        return this.handlePointer(event);
      case "key":
        return this.handleKey(event);
      case "gamepad":
        return this.handleGamepad(event);
    }
  }

  private handlePointer(event: RawPointerEvent): RoutedAction[] {
    const currentRoute = this.routeLabel(this.modeStack.routePointer());
    const capture = this.pointers.get(event.pointerId);

    if (event.phase === "down") {
      if (capture) return []; // duplicate down for an active pointer
      this.focusVisibleFlag = false;
      this.pointers.set(event.pointerId, {
        route: currentRoute,
        downX: event.x,
        downY: event.y,
        lastX: event.x,
        lastY: event.y,
        dragging: false,
      });
      return [];
    }

    if (!capture) return [];

    // A modal opened (or closed) over the press: the captured route is no longer the pointer route.
    if (capture.route !== currentRoute) {
      this.pointers.delete(event.pointerId);
      return capture.dragging ? [{ target: capture.route, action: { type: "drag_cancel", pointerId: event.pointerId } }] : [];
    }

    if (event.phase === "cancel") {
      this.pointers.delete(event.pointerId);
      return capture.dragging ? [{ target: capture.route, action: { type: "drag_cancel", pointerId: event.pointerId } }] : [];
    }

    if (event.phase === "move") {
      const out: RoutedAction[] = [];
      if (!capture.dragging) {
        const travel = Math.hypot(event.x - capture.downX, event.y - capture.downY);
        if (travel < this.dragThreshold) return [];
        capture.dragging = true;
        out.push({ target: capture.route, action: { type: "drag_start", pointerId: event.pointerId, x: capture.downX, y: capture.downY } });
      }
      const dx = event.x - capture.lastX;
      const dy = event.y - capture.lastY;
      capture.lastX = event.x;
      capture.lastY = event.y;
      if (dx !== 0 || dy !== 0) {
        out.push({ target: capture.route, action: { type: "drag_move", pointerId: event.pointerId, x: event.x, y: event.y, dx, dy } });
      }
      return out;
    }

    // phase === "up"
    this.pointers.delete(event.pointerId);
    if (capture.dragging) {
      return [{ target: capture.route, action: { type: "drag_end", pointerId: event.pointerId, x: event.x, y: event.y } }];
    }
    // A press that never became a drag is a tap. Dialogue advance uses taps, so a drag never advances it.
    return this.emitDebounced(capture.route, { type: "tap", x: event.x, y: event.y }, event.timeMs);
  }

  private handleKey(event: RawKeyEvent): RoutedAction[] {
    const id = `key:${event.key}`;
    if (event.phase === "up") {
      this.held.delete(id);
      return [];
    }
    const action = mapKeyToAction(event.key, event.shift === true);
    if (!action) return [];
    if (this.held.has(id) && !(event.repeat === true && action.type === "navigate")) return [];
    this.held.add(id);
    this.focusVisibleFlag = true;
    return this.dispatchNonPointer(action, event.timeMs);
  }

  private handleGamepad(event: RawGamepadEvent): RoutedAction[] {
    const id = `pad:${event.button}`;
    if (event.phase === "up") {
      this.held.delete(id);
      return [];
    }
    const action = mapGamepadButtonToAction(event.button);
    if (!action) return [];
    if (this.held.has(id) && !(event.repeat === true && action.type === "navigate")) return [];
    this.held.add(id);
    this.focusVisibleFlag = true;
    return this.dispatchNonPointer(action, event.timeMs);
  }

  private dispatchNonPointer(action: LogicalAction, timeMs: number): RoutedAction[] {
    const scope = this.activeScope();
    switch (action.type) {
      case "navigate":
        this.moveFocus(scope, action.direction);
        return [{ target: scope, action }];
      case "focus_next":
        this.cycleFocus(scope, 1);
        return [{ target: scope, action }];
      case "focus_previous":
        this.cycleFocus(scope, -1);
        return [{ target: scope, action }];
      default:
        return this.emitDebounced(scope, action, timeMs);
    }
  }

  private routeLabel(route: PointerRoute): string {
    return route.target === "scene" ? SCENE_SCOPE : route.layerId;
  }

  private emitDebounced(target: string, action: LogicalAction, timeMs: number): RoutedAction[] {
    if (DEBOUNCED_TYPES.has(action.type)) {
      const last = this.lastTypeTime.get(action.type);
      if (last !== undefined && timeMs - last < this.actionDebounceMs) return [];
      this.lastTypeTime.set(action.type, timeMs);
    }
    return [{ target, action }];
  }

  private cycleFocus(scope: string, step: 1 | -1): void {
    const targets = this.focusables.get(scope);
    if (!targets || targets.length === 0) return;
    const index = targets.findIndex((target) => target.id === this.focusIds.get(scope));
    const next = (index < 0 ? 0 : index + step + targets.length) % targets.length;
    this.focusIds.set(scope, targets[next]!.id);
  }

  private moveFocus(scope: string, direction: NavigationDirection): void {
    const targets = this.focusables.get(scope);
    if (!targets || targets.length === 0) return;
    const currentId = this.focusIds.get(scope);
    const current = targets.find((target) => target.id === currentId);
    const geometric = targets.every((target) => target.rect !== undefined);

    if (!current || !geometric || !current.rect) {
      // Without geometry, up/left move backward and down/right move forward.
      this.cycleFocus(scope, direction === "up" || direction === "left" ? -1 : 1);
      return;
    }

    const from = center(current.rect);
    const dirX = direction === "left" ? -1 : direction === "right" ? 1 : 0;
    const dirY = direction === "up" ? -1 : direction === "down" ? 1 : 0;
    let best: { id: string; score: number } | undefined;
    for (const candidate of targets) {
      if (candidate.id === current.id || !candidate.rect) continue;
      const to = center(candidate.rect);
      const along = (to.x - from.x) * dirX + (to.y - from.y) * dirY;
      if (along <= 0) continue;
      const across = Math.abs((to.x - from.x) * dirY) + Math.abs((to.y - from.y) * dirX);
      const score = along + 2 * across;
      if (!best || score < best.score) best = { id: candidate.id, score };
    }
    if (best) this.focusIds.set(scope, best.id);
  }
}

function center(rect: FocusRect): { x: number; y: number } {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}
