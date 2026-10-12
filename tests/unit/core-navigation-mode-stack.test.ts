import { describe, expect, it } from "vitest";
import { createModeStack } from "../../src/core/navigation/mode-stack.js";

describe("ModeStack", () => {
  it("routes pointer input to the scene when no modal is open", () => {
    const modes = createModeStack();
    expect(modes.routePointer()).toEqual({ target: "scene" });
    expect(modes.sceneInputBlocked).toBe(false);
  });

  it("overlays never take pointer input, even when stacked on top", () => {
    const modes = createModeStack();
    expect(modes.push({ kind: "overlay", id: "dish-effect", pointer: "passthrough" })).toEqual({ ok: true });
    expect(modes.push({ kind: "overlay", id: "emotion-fx", pointer: "passthrough" })).toEqual({ ok: true });
    expect(modes.routePointer()).toEqual({ target: "scene" });
    expect(modes.sceneInputBlocked).toBe(false);
    expect(modes.hasModal).toBe(false);
  });

  it("an opaque modal captures pointer input and blocks the scene", () => {
    const modes = createModeStack();
    modes.push({ kind: "modal", id: "settings", backdrop: "opaque" });
    expect(modes.routePointer()).toEqual({ target: "modal", layerId: "settings" });
    expect(modes.sceneInputBlocked).toBe(true);
  });

  it("only the topmost modal receives pointer input, and popping restores the lower one", () => {
    const modes = createModeStack();
    modes.push({ kind: "modal", id: "confirm-return", backdrop: "opaque" });
    modes.push({ kind: "modal", id: "settings", backdrop: "opaque" });
    expect(modes.topModal?.id).toBe("settings");
    expect(modes.routePointer()).toEqual({ target: "modal", layerId: "settings" });
    expect(modes.pop("settings")).toEqual({ ok: true });
    expect(modes.routePointer()).toEqual({ target: "modal", layerId: "confirm-return" });
    expect(modes.pop("confirm-return")).toEqual({ ok: true });
    expect(modes.routePointer()).toEqual({ target: "scene" });
  });

  it("an overlay above a modal does not change the modal's pointer routing", () => {
    const modes = createModeStack();
    modes.push({ kind: "modal", id: "settings", backdrop: "opaque" });
    modes.push({ kind: "overlay", id: "cfx", pointer: "passthrough" });
    expect(modes.routePointer()).toEqual({ target: "modal", layerId: "settings" });
  });

  it("removes layers only in LIFO order", () => {
    const modes = createModeStack();
    modes.push({ kind: "modal", id: "a", backdrop: "opaque" });
    modes.push({ kind: "overlay", id: "b", pointer: "passthrough" });
    expect(modes.pop("a")).toEqual({ ok: false, code: "not_top_layer" });
    expect(modes.pop("missing")).toEqual({ ok: false, code: "unknown_layer" });
    expect(modes.layers.map((layer) => layer.id)).toEqual(["a", "b"]);
  });

  it("rejects duplicate and empty layer IDs", () => {
    const modes = createModeStack();
    modes.push({ kind: "overlay", id: "x", pointer: "passthrough" });
    expect(modes.push({ kind: "modal", id: "x", backdrop: "opaque" })).toEqual({ ok: false, code: "duplicate_layer" });
    expect(modes.push({ kind: "modal", id: "", backdrop: "opaque" })).toEqual({ ok: false, code: "empty_layer_id" });
  });

  it("clear removes every layer", () => {
    const modes = createModeStack();
    modes.push({ kind: "modal", id: "m", backdrop: "opaque" });
    modes.clear();
    expect(modes.layers).toEqual([]);
    expect(modes.routePointer()).toEqual({ target: "scene" });
  });
});
