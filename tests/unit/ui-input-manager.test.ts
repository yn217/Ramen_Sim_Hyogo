import { describe, expect, it } from "vitest";
import { createModeStack } from "../../src/core/navigation/mode-stack.js";
import { InputManager, SCENE_SCOPE } from "../../src/ui/input/input-manager.js";
import type { RawKeyEvent, RawPointerEvent } from "../../src/ui/input/input-events.js";

function pointer(phase: RawPointerEvent["phase"], x: number, y: number, timeMs = 0, pointerId = 1): RawPointerEvent {
  return { kind: "pointer", phase, pointerId, x, y, timeMs };
}

function key(phase: RawKeyEvent["phase"], keyName: string, timeMs = 0, extra: Partial<RawKeyEvent> = {}): RawKeyEvent {
  return { kind: "key", phase, key: keyName, timeMs, ...extra };
}

function setup(options: { dragThreshold?: number; actionDebounceMs?: number } = {}) {
  const modeStack = createModeStack();
  const input = new InputManager({ modeStack, ...options });
  return { modeStack, input };
}

describe("InputManager key and gamepad normalization", () => {
  it("maps confirm, cancel, navigation and focus keys to logical actions", () => {
    const { input } = setup({ actionDebounceMs: 0 });
    expect(input.handle(key("down", "Enter", 0)).map((r) => r.action)).toEqual([{ type: "confirm" }]);
    expect(input.handle(key("up", "Enter", 10))).toEqual([]);
    expect(input.handle(key("down", "Escape", 20)).map((r) => r.action)).toEqual([{ type: "cancel" }]);
    expect(input.handle(key("up", "Escape", 30))).toEqual([]);
    expect(input.handle(key("down", "ArrowLeft", 40)).map((r) => r.action)).toEqual([{ type: "navigate", direction: "left" }]);
    expect(input.handle(key("up", "ArrowLeft", 50))).toEqual([]);
    expect(input.handle(key("down", "Tab", 60, { shift: true })).map((r) => r.action)).toEqual([{ type: "focus_previous" }]);
    expect(input.handle(key("up", "Tab", 70))).toEqual([]);
    expect(input.handle(key("down", "Tab", 80)).map((r) => r.action)).toEqual([{ type: "focus_next" }]);
  });

  it("ignores unmapped keys and maps gamepad buttons", () => {
    const { input } = setup({ actionDebounceMs: 0 });
    expect(input.handle(key("down", "q", 0))).toEqual([]);
    expect(input.handle({ kind: "gamepad", phase: "down", button: "south", timeMs: 0 }).map((r) => r.action)).toEqual([{ type: "confirm" }]);
    expect(input.handle({ kind: "gamepad", phase: "up", button: "south", timeMs: 5 })).toEqual([]);
    expect(input.handle({ kind: "gamepad", phase: "down", button: "east", timeMs: 10 }).map((r) => r.action)).toEqual([{ type: "cancel" }]);
  });
});

describe("InputManager pointer routing", () => {
  it("sends a tap to the scene when no modal is open", () => {
    const { input } = setup();
    expect(input.handle(pointer("down", 100, 100, 0))).toEqual([]);
    expect(input.handle(pointer("up", 101, 100, 50))).toEqual([{ target: SCENE_SCOPE, action: { type: "tap", x: 101, y: 100 } }]);
  });

  it("sends pointer actions only to the topmost modal, never to the scene below it", () => {
    const { input, modeStack } = setup();
    modeStack.push({ kind: "modal", id: "settings", backdrop: "opaque" });
    input.handle(pointer("down", 10, 10, 0));
    expect(input.handle(pointer("up", 10, 10, 50))).toEqual([{ target: "settings", action: { type: "tap", x: 10, y: 10 } }]);
  });

  it("transparent overlays do not capture pointer input", () => {
    const { input, modeStack } = setup();
    modeStack.push({ kind: "overlay", id: "emotion-fx", pointer: "passthrough" });
    input.handle(pointer("down", 10, 10, 0));
    expect(input.handle(pointer("up", 10, 10, 50))).toEqual([{ target: SCENE_SCOPE, action: { type: "tap", x: 10, y: 10 } }]);
  });

  it("opening a modal over a scene drag cancels that drag and does not deliver to the modal", () => {
    const { input, modeStack } = setup({ dragThreshold: 4 });
    input.handle(pointer("down", 0, 0, 0));
    expect(input.handle(pointer("move", 10, 0, 10)).map((r) => r.action.type)).toEqual(["drag_start", "drag_move"]);
    modeStack.push({ kind: "modal", id: "settings", backdrop: "opaque" });
    expect(input.handle(pointer("move", 20, 0, 20))).toEqual([{ target: SCENE_SCOPE, action: { type: "drag_cancel", pointerId: 1 } }]);
    expect(input.handle(pointer("up", 20, 0, 30))).toEqual([]);
  });
});

describe("InputManager drag and tap separation", () => {
  it("emits drag_start, drag_move with deltas, and drag_end, with no tap afterwards", () => {
    const { input } = setup({ dragThreshold: 8 });
    input.handle(pointer("down", 100, 100, 0));
    expect(input.handle(pointer("move", 103, 100, 10))).toEqual([]); // under threshold
    const started = input.handle(pointer("move", 115, 100, 20));
    expect(started).toEqual([
      { target: SCENE_SCOPE, action: { type: "drag_start", pointerId: 1, x: 100, y: 100 } },
      { target: SCENE_SCOPE, action: { type: "drag_move", pointerId: 1, x: 115, y: 100, dx: 15, dy: 0 } },
    ]);
    expect(input.handle(pointer("move", 115, 130, 30))).toEqual([
      { target: SCENE_SCOPE, action: { type: "drag_move", pointerId: 1, x: 115, y: 130, dx: 0, dy: 30 } },
    ]);
    expect(input.handle(pointer("up", 115, 130, 40))).toEqual([
      { target: SCENE_SCOPE, action: { type: "drag_end", pointerId: 1, x: 115, y: 130 } },
    ]);
  });

  it("a press that stays under the threshold is a tap, so dialogue advance is not triggered by a drag", () => {
    const { input } = setup({ dragThreshold: 8 });
    input.handle(pointer("down", 0, 0, 0));
    input.handle(pointer("move", 3, 3, 10));
    expect(input.handle(pointer("up", 3, 3, 20))).toEqual([{ target: SCENE_SCOPE, action: { type: "tap", x: 3, y: 3 } }]);
  });

  it("cancel phase ends a drag with drag_cancel", () => {
    const { input } = setup({ dragThreshold: 0 });
    input.handle(pointer("down", 0, 0, 0));
    input.handle(pointer("move", 5, 0, 10));
    expect(input.handle(pointer("cancel", 5, 0, 20))).toEqual([{ target: SCENE_SCOPE, action: { type: "drag_cancel", pointerId: 1 } }]);
  });

  it("releaseAll cancels active drags and clears held keys", () => {
    const { input } = setup({ dragThreshold: 0 });
    input.handle(pointer("down", 0, 0, 0));
    input.handle(pointer("move", 5, 0, 10));
    input.handle(key("down", "ArrowDown", 15));
    expect(input.releaseAll(20)).toEqual([{ target: SCENE_SCOPE, action: { type: "drag_cancel", pointerId: 1 } }]);
    // Held key was cleared, so the same key is accepted again.
    expect(input.handle(key("down", "ArrowDown", 30)).map((r) => r.action.type)).toEqual(["navigate"]);
  });
});

describe("InputManager duplicate suppression", () => {
  it("ignores a second down from the same pointer and a key that is still held", () => {
    const { input } = setup();
    input.handle(pointer("down", 0, 0, 0));
    expect(input.handle(pointer("down", 50, 50, 5))).toEqual([]);
    expect(input.handle(pointer("up", 0, 0, 20))).toEqual([{ target: SCENE_SCOPE, action: { type: "tap", x: 0, y: 0 } }]);

    input.handle(key("down", "Enter", 300));
    expect(input.handle(key("down", "Enter", 700))).toEqual([]); // no key up in between: held
  });

  it("debounces rapid repeated confirm presses and accepts them again after the window", () => {
    const { input } = setup({ actionDebounceMs: 150 });
    expect(input.handle(key("down", "Enter", 0)).length).toBe(1);
    input.handle(key("up", "Enter", 20));
    expect(input.handle(key("down", "Enter", 60))).toEqual([]);
    input.handle(key("up", "Enter", 80));
    expect(input.handle(key("down", "Enter", 400)).length).toBe(1);
  });

  it("debounces a tap that repeats a confirm within the window, across pointers", () => {
    const { input } = setup({ actionDebounceMs: 150 });
    input.handle(pointer("down", 0, 0, 0, 1));
    expect(input.handle(pointer("up", 0, 0, 10, 1)).length).toBe(1);
    input.handle(pointer("down", 0, 0, 40, 2));
    expect(input.handle(pointer("up", 0, 0, 50, 2))).toEqual([]);
  });

  it("allows auto-repeat for navigation only", () => {
    const { input } = setup({ actionDebounceMs: 150 });
    input.handle(key("down", "ArrowRight", 0));
    expect(input.handle(key("down", "ArrowRight", 40, { repeat: true })).map((r) => r.action.type)).toEqual(["navigate"]);
    input.handle(key("down", "Enter", 100));
    expect(input.handle(key("down", "Enter", 110, { repeat: true }))).toEqual([]);
  });
});

describe("InputManager focus", () => {
  it("cycles focus with Tab and reports focus visible only after keyboard use", () => {
    const { input } = setup({ actionDebounceMs: 0 });
    expect(input.setFocusables(SCENE_SCOPE, [{ id: "a" }, { id: "b" }, { id: "c" }])).toBeUndefined();
    expect(input.focusOf()).toBe("a");
    input.handle(key("down", "Tab", 0));
    expect(input.focusOf()).toBe("b");
    input.handle(key("up", "Tab", 5));
    input.handle(key("down", "Tab", 10, { shift: true }));
    expect(input.focusOf()).toBe("a");
    expect(input.focusVisible).toBe(true);
    input.handle(pointer("down", 0, 0, 20));
    expect(input.focusVisible).toBe(false);
  });

  it("moves focus to the nearest target in the pressed direction when targets have geometry", () => {
    const { input } = setup({ actionDebounceMs: 0 });
    const rect = (x: number, y: number) => ({ x, y, width: 100, height: 100 });
    input.setFocusables(SCENE_SCOPE, [
      { id: "tl", rect: rect(0, 0) },
      { id: "tr", rect: rect(200, 0) },
      { id: "bl", rect: rect(0, 200) },
      { id: "br", rect: rect(200, 200) },
    ]);
    input.handle(key("down", "ArrowRight", 0));
    expect(input.focusOf()).toBe("tr");
    input.handle(key("up", "ArrowRight", 5));
    input.handle(key("down", "ArrowDown", 10));
    expect(input.focusOf()).toBe("br");
    input.handle(key("up", "ArrowDown", 15));
    input.handle(key("down", "ArrowLeft", 20));
    expect(input.focusOf()).toBe("bl");
    input.handle(key("up", "ArrowLeft", 25));
    input.handle(key("down", "ArrowLeft", 30)); // nothing further left: focus stays
    expect(input.focusOf()).toBe("bl");
  });

  it("keeps focus on the current target when the list is replaced and it still exists", () => {
    const { input } = setup({ actionDebounceMs: 0 });
    input.setFocusables(SCENE_SCOPE, [{ id: "a" }, { id: "b" }]);
    input.handle(key("down", "Tab", 0));
    input.setFocusables(SCENE_SCOPE, [{ id: "z" }, { id: "b" }]);
    expect(input.focusOf()).toBe("b");
    input.setFocusables(SCENE_SCOPE, [{ id: "z" }]);
    expect(input.focusOf()).toBe("z");
  });

  it("uses the topmost modal's focus scope while a modal is open", () => {
    const { input, modeStack } = setup({ actionDebounceMs: 0 });
    input.setFocusables(SCENE_SCOPE, [{ id: "scene-a" }, { id: "scene-b" }]);
    modeStack.push({ kind: "modal", id: "settings", backdrop: "opaque" });
    input.setFocusables("settings", [{ id: "volume" }, { id: "close" }]);
    expect(input.activeScope()).toBe("settings");
    expect(input.handle(key("down", "Tab", 0))).toEqual([{ target: "settings", action: { type: "focus_next" } }]);
    expect(input.focusOf("settings")).toBe("close");
    expect(input.focusOf(SCENE_SCOPE)).toBe("scene-a");
  });

  it("rejects duplicate or non-finite focus targets", () => {
    const { input } = setup();
    expect(input.setFocusables(SCENE_SCOPE, [{ id: "a" }, { id: "a" }])).toBe("invalid_focus_targets");
    expect(input.setFocusables(SCENE_SCOPE, [{ id: "a", rect: { x: Number.NaN, y: 0, width: 1, height: 1 } }])).toBe("invalid_focus_targets");
  });
});
