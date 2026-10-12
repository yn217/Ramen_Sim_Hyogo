import { describe, expect, it } from "vitest";
import { FakeRenderer } from "../../src/core/render/fake-renderer.js";
import type { RenderViewModel } from "../../src/core/render/draw-commands.js";
import { GameViewport } from "../../src/ui/layout/game-viewport.js";

function transform(x: number, y: number) {
  return { x, y, rotationDeg: 0, scale: 1, locked: false };
}

const footprint = { mask: { width: 1, height: 1, rows: ["1"] }, width: 0.2, height: 0.2 };

function viewModel(generation: number, ingredientAssetId = "TOP001"): RenderViewModel {
  return {
    generation,
    vesselRect: { x: 0, y: 0, width: 1920, height: 1080 },
    bowlBackInterior: { assetId: "BWL001" },
    ingredients: [{ assetId: ingredientAssetId, slotId: 0 }],
    steamDishTopEffects: [{ assetId: "CFX001" }],
    placements: { 0: transform(0.5, 0.5) },
    footprints: { [ingredientAssetId]: footprint },
    selectedSlotId: null,
  };
}

function setup() {
  const viewport = new GameViewport();
  const renderer = new FakeRenderer(viewport);
  return { viewport, renderer };
}

describe("RENDER01 FakeRenderer", () => {
  it("records a frame on mount and on each ViewModel update", () => {
    const { renderer } = setup();
    renderer.setViewModel(viewModel(1));
    expect(renderer.calls).toEqual([]);
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(1));
    const frames = renderer.calls.filter((call) => call.kind === "frame");
    expect(frames.length).toBeGreaterThanOrEqual(2);
    expect(renderer.lastFrame.map((command) => command.assetId)).toEqual(["BWL001", "TOP001", "CFX001"]);
    expect(renderer.state).toBe("mounted");
  });

  it("converts pointer input to logical events through the viewport layout", () => {
    const { renderer, viewport } = setup();
    renderer.mount({ id: "host" });
    const layout = renderer.resize({ width: 1280, height: 720 });
    expect(layout).not.toBeNull();
    const received: unknown[] = [];
    renderer.onPointer((event) => received.push(event));

    const window = { x: layout!.contentRect.left + 960 * layout!.scale, y: layout!.contentRect.top + 540 * layout!.scale };
    const event = renderer.injectPointer({ phase: "down", windowPoint: window, pointerId: 3 });
    expect(event?.point.x).toBeCloseTo(960);
    expect(event?.point.y).toBeCloseTo(540);
    expect(event?.pointerId).toBe(3);
    expect(received).toHaveLength(1);
    expect(viewport.logicalWidth).toBe(1920);
  });

  it("keeps transparent overlays pass-through in the frame it draws", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(1));
    const fx = renderer.lastFrame.find((command) => command.assetId === "CFX001");
    expect(fx?.pointer).toBe("pass-through");
    expect(renderer.lastFrame.filter((command) => command.pointer === "interactive").map((c) => c.assetId)).toEqual(["TOP001"]);
  });

  it("ignores a ViewModel older than the newest admitted one", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(2, "TOP002"));
    renderer.setViewModel(viewModel(1, "TOP001"));
    expect(renderer.lastFrame.find((command) => command.layer === "ingredient")?.assetId).toBe("TOP002");
    expect(renderer.ignoredCalls).toBe(1);
  });

  it("drops an asset-load completion that belongs to a previous scene", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(1));
    renderer.setViewModel(viewModel(2));
    renderer.notifyAssetsLoaded(1, ["TOP001", "BWL001"]);
    expect(renderer.lastFrame.every((command) => command.kind === "placeholder")).toBe(true);

    renderer.notifyAssetsLoaded(2, ["TOP001"]);
    expect(renderer.lastFrame.find((command) => command.assetId === "TOP001")?.kind).toBe("sprite");
    expect(renderer.lastFrame.find((command) => command.assetId === "BWL001")?.kind).toBe("placeholder");
  });

  it("clears loaded assets when a newer scene arrives", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(1));
    renderer.notifyAssetsLoaded(1, ["TOP001"]);
    expect(renderer.lastFrame.find((command) => command.assetId === "TOP001")?.kind).toBe("sprite");
    renderer.setViewModel(viewModel(2));
    expect(renderer.lastFrame.find((command) => command.assetId === "TOP001")?.kind).toBe("placeholder");
  });

  it("ignores every call after destroy without throwing", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(1));
    const received: unknown[] = [];
    const unsubscribe = renderer.onPointer((event) => received.push(event));

    renderer.destroy();
    expect(renderer.state).toBe("destroyed");
    expect(() => renderer.mount({ id: "again" })).not.toThrow();
    expect(() => renderer.unmount()).not.toThrow();
    expect(() => renderer.setViewModel(viewModel(5))).not.toThrow();
    expect(() => renderer.notifyAssetsLoaded(5, ["TOP001"])).not.toThrow();
    expect(renderer.resize({ width: 1920, height: 1080 })).toBeNull();
    expect(renderer.injectPointer({ phase: "down", windowPoint: { x: 1, y: 1 }, pointerId: 0 })).toBeNull();
    expect(() => renderer.destroy()).not.toThrow();
    expect(() => unsubscribe()).not.toThrow();
    expect(() => unsubscribe()).not.toThrow();

    expect(received).toEqual([]);
    expect(renderer.state).toBe("destroyed");
    expect(renderer.lastFrame).toEqual([]);
    expect(renderer.calls.filter((call) => call.kind === "destroy")).toHaveLength(1);
  });

  it("does not deliver pointer events to listeners that unsubscribed", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.resize({ width: 1280, height: 720 });
    const received: unknown[] = [];
    const unsubscribe = renderer.onPointer((event) => received.push(event));
    unsubscribe();
    renderer.injectPointer({ phase: "move", windowPoint: { x: 10, y: 10 }, pointerId: 0 });
    expect(received).toEqual([]);
    expect(renderer.listenerCount).toBe(0);
  });

  it("drops pointer input while unmounted", () => {
    const { renderer } = setup();
    renderer.mount({ id: "host" });
    renderer.resize({ width: 1280, height: 720 });
    renderer.unmount();
    expect(renderer.injectPointer({ phase: "down", windowPoint: { x: 10, y: 10 }, pointerId: 0 })).toBeNull();
    expect(renderer.state).toBe("idle");
  });
});
