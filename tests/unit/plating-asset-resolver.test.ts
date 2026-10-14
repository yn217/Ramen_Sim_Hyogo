import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";
import { resolveBrothAsset, resolveNoodleAsset, resolveToppingAsset, resolveVesselLayerAsset } from "../../src/ui/cooking/plating-asset-resolver.js";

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

it.each([
  ["NDL006", "ndl001"], ["NDL007", "ndl002"], ["NDL008", "ndl003"], ["NDL009", "ndl004"], ["NDL010", "ndl005"],
])("resolves registered oblique noodle variant %s to its matching art", (id, stem) => {
  const url = resolveNoodleAsset(id);
  expect(url).toContain(`${stem}-oblique-v5.png`);
  expect(readFileSync(fileURLToPath(url)).byteLength).toBeGreaterThan(0);
});

it("resolves registered oblique broth variant BRO009 to the oblique broth art", () => {
  expect(resolveBrothAsset("BRO009")).toEqual(resolveBrothAsset("BRO001"));
});

it("resolves the vessel's registered bowl and near-wall layer IDs to existing art", () => {
  const bowl = resolveVesselLayerAsset("BWL015");
  const frontWall = resolveVesselLayerAsset("BWL016");
  expect(bowl).toContain("bowl-oblique-v6.png");
  expect(frontWall).toContain("bwl001-foreground-oblique-v2.png");
  expect(readFileSync(fileURLToPath(bowl!)).byteLength).toBeGreaterThan(0);
  expect(readFileSync(fileURLToPath(frontWall!)).byteLength).toBeGreaterThan(0);
  expect(resolveVesselLayerAsset("BWL999")).toBeUndefined();
});

it("resolves the active wide oblique bowl candidate to its draft art", () => {
  const bowl = resolveVesselLayerAsset("BWL017");
  expect(bowl).toContain("bowl-oblique-v7.png");
  expect(readFileSync(fileURLToPath(bowl!)).byteLength).toBeGreaterThan(0);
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

it.each([
  ["TOP025", "top001"], ["TOP026", "top005"], ["TOP027", "top008"], ["TOP028", "top009"],
  ["TOP029", "top002"], ["TOP030", "top003"], ["TOP031", "top004"], ["TOP032", "top006"],
  ["TOP033", "top007"], ["TOP034", "top010"], ["TOP035", "top011"], ["TOP036", "top012"], ["TOP037", "top013"],
])("resolves registered oblique topping variant %s to its matching art", (id, stem) => {
  const url = resolveToppingAsset({ visualAssetId: id, ingredientId: "ingredient.unknown", variantState: "raw" });
  expect(url).toContain(`${stem}-oblique-v5.png`);
  expect(readFileSync(fileURLToPath(url!)).byteLength).toBeGreaterThan(0);
});
