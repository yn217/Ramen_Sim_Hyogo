import { describe, expect, it } from "vitest";
import { deriveAlphaOccupancyMask, validateOccupiedBitmapMask } from "../../src/systems/plating/geometry/alpha-occupancy-mask.js";

describe("alpha occupancy masks", () => {
  it("conservatively preserves a thin opaque source mark when downsampling", () => {
    const alpha = new Uint8Array(16);
    alpha[1 * 4 + 1] = 255;
    expect(deriveAlphaOccupancyMask(alpha, 4, 4, { columns: 2, rows: 2 }).rows).toEqual(["10", "00"]);
  });

  it("ignores alpha at the threshold and includes alpha above it", () => {
    expect(deriveAlphaOccupancyMask(new Uint8Array([8, 9]), 2, 1, { columns: 2, rows: 1 }).rows).toEqual(["01"]);
  });

  it("rejects mismatched source dimensions and invalid output options", () => {
    expect(() => deriveAlphaOccupancyMask(new Uint8Array(3), 2, 2)).toThrow("invalid_alpha_mask_source");
    expect(() => deriveAlphaOccupancyMask(new Uint8Array(4), 2, 2, { threshold: 256 })).toThrow("invalid_alpha_mask_options");
    expect(() => deriveAlphaOccupancyMask(new Uint8Array(4), 2, 2, { columns: 3 })).toThrow("invalid_alpha_mask_options");
  });

  it("validates shape and rejects empty masks while returning detached rows", () => {
    expect(() => validateOccupiedBitmapMask({ width: 2, height: 1, rows: ["00"] })).toThrow("empty_occupied_bitmap_mask");
    expect(() => validateOccupiedBitmapMask({ width: 2, height: 1, rows: ["0x"] })).toThrow("invalid_occupied_bitmap_mask");
    const source = { width: 2, height: 1, rows: ["10"] };
    const result = validateOccupiedBitmapMask(source);
    expect(result).toEqual(source);
    expect(result.rows).not.toBe(source.rows);
  });
});
