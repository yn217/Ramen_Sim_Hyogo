import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";
import { resolveBrothAsset, resolveNoodleAsset, resolveToppingAsset } from "../../src/ui/cooking/plating-asset-resolver.js";

it("selects broth artwork and matching alpha bounds from the recipe visual asset ID", () => {
  expect(resolveBrothAsset("BRO001").url).toContain("bro001-oblique-v5.png");
  expect(resolveBrothAsset("BRO001").alphaBounds.top).toBeGreaterThan(0.1);
  expect(resolveBrothAsset("BRO002").url).toContain("bro002.png");
  expect(resolveBrothAsset("BRO002").alphaBounds.top).toBeLessThan(0.02);
  expect(resolveBrothAsset("BRO008").url).toContain("bro008.png");
  expect(resolveBrothAsset("BRO008").alphaBounds).toEqual({
    left: 37 / 1024,
    top: 44 / 1024,
    right: 992 / 1024,
    bottom: 980 / 1024,
  });
});

it.each(["BRO001", "BRO002", "BRO003", "BRO004", "BRO005", "BRO006", "BRO007", "BRO008"])(
  "%s alpha bounds stay synchronized with the selected PNG",
  (id) => {
    const asset = resolveBrothAsset(id);
    const { width, height, alpha } = decodeRgbaPngAlpha(readFileSync(fileURLToPath(asset.url)));
    let left = width;
    let top = height;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (alpha[y * width + x]! <= 8) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    expect(asset.alphaBounds).toEqual({
      left: left / width,
      top: top / height,
      right: (right + 1) / width,
      bottom: (bottom + 1) / height,
    });
  },
);

it("selects oblique noodle artwork from the recipe visual asset ID", () => {
  for (const id of ["NDL001", "NDL002", "NDL003", "NDL004", "NDL005"]) {
    expect(resolveNoodleAsset(id)).toContain(`${id.toLowerCase()}-oblique-v5.png`);
  }
});

it("prefers a prepared topping visual asset ID over the generic ingredient fallback", () => {
  expect(resolveToppingAsset({ visualAssetId: "TOP002", ingredientId: "ingredient.onion", variantState: "raw" }))
    .toContain("top002-oblique-v5.png");
  expect(resolveToppingAsset({ visualAssetId: "TOP001", ingredientId: "ingredient.onion", variantState: "roasted" }))
    .toContain("top001-oblique-v5.png");
  expect(resolveToppingAsset({ visualAssetId: null, ingredientId: "ingredient.onion", variantState: "roasted" }))
    .toContain("top002-oblique-v5.png");
  expect(resolveToppingAsset({ visualAssetId: "TOP999", ingredientId: "ingredient.unknown", variantState: "raw" }))
    .toBeUndefined();
});
