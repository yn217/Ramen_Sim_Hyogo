import { describe, expect, it } from "vitest";
import { GameViewport } from "../../src/ui/layout/game-viewport.js";
import { screenToVesselPoint, vesselToScreenPoint } from "../../src/systems/plating/geometry/coordinate-transform.js";

const viewport = new GameViewport();

describe("GameViewport scale and letterboxing", () => {
  it("1920x1080 window is scale 1 with no letterbox", () => {
    const layout = viewport.layout({ width: 1920, height: 1080 });
    expect(layout.scale).toBe(1);
    expect(layout.contentRect).toEqual({ left: 0, top: 0, width: 1920, height: 1080 });
    expect(layout.letterbox).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
    expect(layout.overflow).toBe(false);
  });

  it("1280x720 window scales to 2/3 and still shows the whole canvas without overflow", () => {
    const layout = viewport.layout({ width: 1280, height: 720 });
    expect(layout.scale).toBeCloseTo(2 / 3, 12);
    expect(layout.contentRect.width).toBeCloseTo(1280, 9);
    expect(layout.contentRect.height).toBeCloseTo(720, 9);
    expect(layout.overflow).toBe(false);
  });

  it("a taller window letterboxes top and bottom equally, keeping 16:9", () => {
    const layout = viewport.layout({ width: 1280, height: 800 });
    expect(layout.scale).toBeCloseTo(2 / 3, 12);
    expect(layout.contentRect.top).toBeCloseTo(40, 9);
    expect(layout.letterbox.top).toBeCloseTo(40, 9);
    expect(layout.letterbox.bottom).toBeCloseTo(40, 9);
    expect(layout.letterbox.left).toBe(0);
    expect(layout.contentRect.width / layout.contentRect.height).toBeCloseTo(16 / 9, 9);
  });

  it("a wider window pillarboxes left and right", () => {
    const layout = viewport.layout({ width: 2560, height: 1080 });
    expect(layout.scale).toBe(1);
    expect(layout.contentRect.left).toBe(320);
    expect(layout.letterbox.left).toBe(320);
    expect(layout.letterbox.right).toBe(320);
  });

  it("applies safe-area insets before fitting and keeps the canvas centered in the usable area", () => {
    const layout = viewport.layout({ width: 1920, height: 1080 }, { top: 40, right: 0, bottom: 0, left: 0 });
    expect(layout.scale).toBeCloseTo(1040 / 1080, 12);
    expect(layout.contentRect.top).toBeCloseTo(40, 9);
    expect(layout.contentRect.left).toBeCloseTo((1920 - 1920 * (1040 / 1080)) / 2, 9);
  });

  it("below the minimum window the scale is clamped and the layout reports overflow for scrolling", () => {
    const layout = viewport.layout({ width: 640, height: 360 });
    expect(layout.scale).toBeCloseTo(2 / 3, 12);
    expect(layout.overflow).toBe(true);
    expect(layout.contentRect.width).toBeCloseTo(1280, 9);
    expect(layout.contentRect.height).toBeCloseTo(720, 9);
    expect(layout.contentRect.left).toBe(0);
    expect(layout.letterbox.right).toBe(0);
  });

  it("an 800x600 window is still below minimum width, so it overflows rather than shrinking text", () => {
    const layout = viewport.layout({ width: 800, height: 600 });
    expect(layout.overflow).toBe(true);
    expect(layout.scale).toBeCloseTo(2 / 3, 12);
  });

  it("text-safe area stays inside the canvas at every checked size", () => {
    for (const window of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 800, height: 600 }]) {
      const layout = viewport.layout(window);
      const safe = layout.textSafeRect;
      expect(safe.x).toBeGreaterThanOrEqual(0);
      expect(safe.y).toBeGreaterThanOrEqual(0);
      expect(safe.x + safe.width).toBeLessThanOrEqual(1920);
      expect(safe.y + safe.height).toBeLessThanOrEqual(1080);
      const topLeft = viewport.logicalToWindow({ x: safe.x, y: safe.y }, layout);
      expect(topLeft.x).toBeGreaterThanOrEqual(layout.contentRect.left);
      expect(topLeft.y).toBeGreaterThanOrEqual(layout.contentRect.top);
    }
  });

  it("validates inputs", () => {
    expect(() => viewport.layout({ width: 0, height: 720 })).toThrow("invalid_window_size");
    expect(() => viewport.layout({ width: 1280, height: 720 }, { top: 400, right: 0, bottom: 400, left: 0 })).toThrow("safe_area_exceeds_window");
    expect(() => new GameViewport({ logicalWidth: 1000, logicalHeight: 1000 })).toThrow("logical_canvas_must_be_16_9");
  });
});

describe("GameViewport coordinate conversion", () => {
  it("round-trips logical and window coordinates at each resolution", () => {
    for (const window of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 1280, height: 800 }]) {
      const layout = viewport.layout(window);
      const logical = { x: 777, y: 432 };
      const back = viewport.windowToLogical(viewport.logicalToWindow(logical, layout), layout);
      expect(back.x).toBeCloseTo(777, 9);
      expect(back.y).toBeCloseTo(432, 9);
    }
  });

  it("converts drag deltas so the same logical movement matches at every scale", () => {
    const small = viewport.layout({ width: 1280, height: 720 });
    const full = viewport.layout({ width: 1920, height: 1080 });
    expect(viewport.windowDeltaToLogical(30, 0, small).x).toBeCloseTo(45, 9);
    expect(viewport.windowDeltaToLogical(30, 0, full).x).toBeCloseTo(30, 9);
  });

  it("agrees with plating's vessel coordinate transform for a logical canvas rect", () => {
    const vessel = { x: 600, y: 200, width: 500, height: 500 };
    for (const window of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1600, height: 1000 }]) {
      const layout = viewport.layout(window);
      const rect = viewport.logicalRectToScreen(vessel, layout);
      const logicalPoint = { x: 800, y: 450 };
      const screen = viewport.logicalToWindow(logicalPoint, layout);

      const normalized = screenToVesselPoint(screen, rect);
      expect(normalized.x).toBeCloseTo(0.4, 9);
      expect(normalized.y).toBeCloseTo(0.5, 9);

      const back = vesselToScreenPoint(normalized, rect);
      expect(back.x).toBeCloseTo(screen.x, 9);
      expect(back.y).toBeCloseTo(screen.y, 9);
    }
  });

  it("rejects non-finite or non-positive viewport options", () => {
    expect(() => new GameViewport({ minWindow: { width: 0, height: 720 } })).toThrow("invalid_viewport_size");
    expect(() => new GameViewport({ textSafeInset: { top: -1, right: 0, bottom: 0, left: 0 } })).toThrow("invalid_viewport_insets");
  });
});
