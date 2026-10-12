import { describe, expect, it } from "vitest";
import { applyIfCurrent, RenderGeneration } from "../../src/core/render/generation.js";
import { FakeRenderer } from "../../src/core/render/fake-renderer.js";
import { toLogicalPointerEvent } from "../../src/core/render/renderer-adapter.js";
import type { RenderViewModel } from "../../src/core/render/draw-commands.js";
import { GameViewport } from "../../src/ui/layout/game-viewport.js";

describe("RENDER01 generation gate", () => {
  it("admits only forward and marks only the newest generation as current", () => {
    const gate = new RenderGeneration();
    expect(gate.admit(1)).toBe(true);
    expect(gate.admit(2)).toBe(true);
    expect(gate.admit(1)).toBe(false);
    expect(gate.current).toBe(2);
    expect(gate.isCurrent(2)).toBe(true);
    expect(gate.isCurrent(1)).toBe(false);
  });

  it("rejects invalid generations", () => {
    const gate = new RenderGeneration();
    expect(() => gate.admit(-1)).toThrow("invalid_render_generation");
    expect(() => gate.admit(1.5)).toThrow("invalid_render_generation");
    expect(() => gate.isCurrent(Number.NaN)).toThrow("invalid_render_generation");
  });

  it("applies an async result only while its generation is current", () => {
    const gate = new RenderGeneration();
    gate.admit(1);
    const applied: string[] = [];
    expect(applyIfCurrent(gate, 1, "old", (value) => applied.push(value))).toBe(true);
    gate.admit(2);
    expect(applyIfCurrent(gate, 1, "late", (value) => applied.push(value))).toBe(false);
    expect(applied).toEqual(["old"]);
  });
});

describe("RENDER01 asynchronous load races", () => {
  function viewModel(generation: number): RenderViewModel {
    return {
      generation,
      vesselRect: { x: 0, y: 0, width: 1920, height: 1080 },
      bowlBackInterior: { assetId: `BWL_GEN${generation}` },
      ingredients: [],
      placements: {},
      footprints: {},
      selectedSlotId: null,
    };
  }

  it("does not let a slow load from the previous scene paint over the new scene", async () => {
    const renderer = new FakeRenderer(new GameViewport());
    renderer.mount({ id: "host" });
    renderer.setViewModel(viewModel(1));

    // Load for scene 1 starts and stays pending.
    let finishOld: (ids: string[]) => void = () => undefined;
    const oldLoad = new Promise<string[]>((resolve) => {
      finishOld = resolve;
    });

    // Scene changes before the load resolves.
    renderer.setViewModel(viewModel(2));
    const newLoad = Promise.resolve(["BWL_GEN2"]);

    finishOld(["BWL_GEN1"]);
    const [oldIds, newIds] = [await oldLoad, await newLoad];
    renderer.notifyAssetsLoaded(1, oldIds);
    renderer.notifyAssetsLoaded(2, newIds);

    expect(renderer.lastFrame).toHaveLength(1);
    expect(renderer.lastFrame[0]?.assetId).toBe("BWL_GEN2");
    expect(renderer.lastFrame[0]?.kind).toBe("sprite");
    expect(renderer.ignoredCalls).toBe(1);
  });

  it("pointer conversion uses the same layout as drawing", () => {
    const viewport = new GameViewport();
    const layout = viewport.layout({ width: 1600, height: 900 });
    const event = toLogicalPointerEvent({ phase: "up", windowPoint: { x: layout.contentRect.left, y: layout.contentRect.top }, pointerId: 1 }, viewport, layout);
    expect(event.point).toEqual({ x: 0, y: 0 });
    expect(() => toLogicalPointerEvent({ phase: "bogus" as never, windowPoint: { x: 0, y: 0 }, pointerId: 1 }, viewport, layout)).toThrow(
      "invalid_pointer_phase",
    );
  });
});
