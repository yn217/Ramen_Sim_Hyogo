import { describe, expect, it } from "vitest";
import { AnchorResolver, type AnchorViewport, type LocalAnchorMap } from "../../src/systems/animation/anchors/anchor-resolver.js";

const resolver = new AnchorResolver();
const viewport: AnchorViewport = { x: 100, y: 50, width: 200, height: 400, mirrored: false };
const anchors: LocalAnchorMap = {
  head_top: { x: 0.5, y: 0.1 },
  temple_left: { x: 0.2, y: 0.2 },
  temple_right: { x: 0.8, y: 0.2 },
  eye_left: { x: 0.35, y: 0.3 },
  eye_right: { x: 0.65, y: 0.3 },
};

describe("AnchorResolver", () => {
  it("follows world movement and rendered scale through the supplied sprite bounds", () => {
    expect(resolver.resolve("head_top", viewport, anchors)).toEqual({ x: 200, y: 90 });
    expect(resolver.resolve("head_top", { ...viewport, x: 300, y: 120, width: 400, height: 800 }, anchors)).toEqual({ x: 500, y: 200 });
  });

  it("mirrors screen x while preserving semantic local-left and local-right labels", () => {
    expect(resolver.resolve("temple_left", viewport, anchors)).toEqual({ x: 140, y: 130 });
    expect(resolver.resolve("temple_left", { ...viewport, mirrored: true }, anchors)).toEqual({ x: 260, y: 130 });
    expect(resolver.resolve("temple_right", { ...viewport, mirrored: true }, anchors)).toEqual({ x: 140, y: 130 });
  });

  it("resolves eye corners independently and applies offsets in character-local space", () => {
    expect(resolver.resolve("eye_corners", viewport, anchors)).toEqual({ left: { x: 170, y: 170 }, right: { x: 230, y: 170 } });
    expect(resolver.resolve("eye_corners", { ...viewport, mirrored: true }, anchors, { x: 0.05, y: -0.02 })).toEqual({
      left: { x: 220, y: 162 },
      right: { x: 160, y: 162 },
    });
    expect(resolver.resolve("eye_corners", viewport, { eye_left: anchors.eye_left })).toBeNull();
  });

  it("returns null for an absent marker and rejects invalid viewport/normalized coordinates without mutation", () => {
    const original = structuredClone(anchors);
    expect(resolver.resolve("dish_top", viewport, anchors)).toBeNull();
    expect(() => resolver.resolve("head_top", { ...viewport, width: 0 }, anchors)).toThrow("invalid_anchor_viewport");
    expect(() => resolver.resolve("head_top", viewport, { head_top: { x: 1.1, y: 0.5 } })).toThrow("invalid_local_anchor_point");
    expect(() => resolver.resolve("head_top", viewport, anchors, { x: Number.NaN, y: 0 })).toThrow("invalid_anchor_data");
    expect(anchors).toEqual(original);
  });
});
