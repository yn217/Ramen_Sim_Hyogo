import { expect, it } from "vitest";
import { containsMaskedSpritePoint, containsNormalizedMaskPoint, containsSpriteFootprintLocalPoint, nearestNormalizedMaskPoint, normalizeImageAnchor } from "../../src/systems/plating/geometry/normalized-mask.js";

const bitmap = { width: 2, height: 2, rows: ["10", "01"] };

it("uses occupied bitmap cells for vessel inclusion and an in-mask recovery suggestion", () => {
  expect(containsNormalizedMaskPoint(bitmap, { x: 0.25, y: 0.25 })).toBe(true);
  expect(containsNormalizedMaskPoint(bitmap, { x: 0.75, y: 0.25 })).toBe(false);
  expect(containsNormalizedMaskPoint(bitmap, { x: 1, y: 0.5 })).toBe(false);
  const suggestion = nearestNormalizedMaskPoint(bitmap, { x: 0.5, y: 0.5 });
  expect(containsNormalizedMaskPoint(bitmap, suggestion)).toBe(true);
});

it("hit-tests sprite alpha after inverse rotation and scale without treating transparent margins as hits", () => {
  const footprint = { mask: bitmap, width: 0.4, height: 0.4 };
  const transform = { x: 0.5, y: 0.5, rotationDeg: 90, scale: 1 };
  expect(containsMaskedSpritePoint({ x: 0.6, y: 0.4 }, transform, footprint)).toBe(true);
  expect(containsMaskedSpritePoint({ x: 0.4, y: 0.4 }, transform, footprint)).toBe(false);
  expect(containsMaskedSpritePoint({ x: 0.9, y: 0.9 }, transform, footprint)).toBe(false);
});

it("uses the alpha occupancy grid for local renderer hit areas", () => {
  const footprint = { mask: bitmap, width: 0.4, height: 0.2 };
  expect(containsSpriteFootprintLocalPoint({ x: -0.1, y: -0.05 }, footprint)).toBe(true);
  expect(containsSpriteFootprintLocalPoint({ x: 0.1, y: -0.05 }, footprint)).toBe(false);
  expect(containsSpriteFootprintLocalPoint({ x: 0.21, y: 0 }, footprint)).toBe(false);
});

it("positions sprite pixels relative to an explicit non-center image anchor", () => {
  const footprint = { mask: { width: 2, height: 1, rows: ["10"] }, width: 0.4, height: 0.2, anchorX: 0.25, anchorY: 0.5 };
  const transform = { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1 };
  expect(containsMaskedSpritePoint({ x: 0.44, y: 0.5 }, transform, footprint)).toBe(true);
  expect(containsMaskedSpritePoint({ x: 0.68, y: 0.5 }, transform, footprint)).toBe(false);
  expect(containsMaskedSpritePoint({ x: 0.5, y: 0.44 }, { ...transform, rotationDeg: 90 }, footprint)).toBe(true);
});

it("normalizes pixel-space asset anchors without guessing image dimensions", () => {
  expect(normalizeImageAnchor({ sourceWidth: 1024, sourceHeight: 512, anchorX: 256, anchorY: 384 }))
    .toEqual({ anchorX: 0.25, anchorY: 0.75 });
  expect(() => normalizeImageAnchor({ sourceWidth: 0, sourceHeight: 512, anchorX: 0, anchorY: 0 })).toThrow("invalid_source_image_anchor");
  expect(() => normalizeImageAnchor({ sourceWidth: 100, sourceHeight: 100, anchorX: 101, anchorY: 50 })).toThrow("invalid_source_image_anchor");
});

it("rejects malformed masks and sprite dimensions", () => {
  expect(() => containsNormalizedMaskPoint({ width: 2, height: 1, rows: ["0x"] }, { x: 0.2, y: 0.2 })).toThrow("invalid_occupied_bitmap_mask");
  expect(() => nearestNormalizedMaskPoint({ width: 2, height: 1, rows: ["00"] }, { x: 2, y: 0.5 })).toThrow("empty_occupied_bitmap_mask");
  expect(() => containsMaskedSpritePoint({ x: 0, y: 0 }, { x: 0, y: 0, rotationDeg: 0, scale: 1 }, { mask: bitmap, width: 0, height: 1 })).toThrow("invalid_masked_sprite_hit_test");
  expect(() => containsMaskedSpritePoint({ x: 0, y: 0 }, { x: 0, y: 0, rotationDeg: 0, scale: 1 }, { mask: bitmap, width: 1, height: 1, anchorX: 1.1 })).toThrow("invalid_masked_sprite_anchor");
});
