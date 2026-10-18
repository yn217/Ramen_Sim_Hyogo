import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";
import type { RecipeSlot } from "../../src/systems/cooking/prototype/index.js";
import { resolveBrothAsset, resolveNoodleAsset, resolveNoodleSoupComposite, resolveToppingAsset, resolveVesselLayerAsset } from "../../src/ui/cooking/plating-asset-resolver.js";

it("resolves only the exact registered noodle/soup composite and leaves other tuples unavailable", () => {
  const composite = resolveNoodleSoupComposite("vessel.indigo_bowl", "BRO001", "NDL015");
  expect(composite).toMatchObject({
    id: "NSC001",
    alphaBounds: { left: 19 / 1860, top: 141 / 845, right: 1844 / 1860, bottom: 715 / 845 },
  });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc001-bwl017-bro001-ndl015-v2.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
  };
  expect(metadata).toMatchObject({ id: "NSC001", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  const shallowPlateComposite = resolveNoodleSoupComposite("vessel.french_soup_plate", "BRO001", "NDL015");
  expect(shallowPlateComposite).toMatchObject({ id: "NSC002" });
  const shallowPlatePng = readFileSync(fileURLToPath(shallowPlateComposite!.url));
  const shallowPlateMetadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc002-bwl023-bro001-ndl015-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
  };
  expect(shallowPlateMetadata).toMatchObject({ id: "NSC002", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect(shallowPlatePng.byteLength).toBe(shallowPlateMetadata.bytes);
  expect(createHash("sha256").update(shallowPlatePng).digest("hex")).toBe(shallowPlateMetadata.sha256);
  const whiteBowlComposite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO001", "NDL015");
  expect(whiteBowlComposite).toMatchObject({
    id: "NSC003",
    alphaBounds: { left: 63 / 1562, top: 105 / 1007, right: 1505 / 1562, bottom: 902 / 1007 },
  });
  const whiteBowlPng = readFileSync(fileURLToPath(whiteBowlComposite!.url));
  const whiteBowlMetadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc003-bwl019-bro001-ndl015-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
    sourceAssets: string[];
  };
  expect(whiteBowlMetadata).toMatchObject({
    id: "NSC003", status: "draft", runtimeUse: true, releaseAllowed: false, sourceAssets: ["BWL019", "CMP010", "BRO009", "NDL015"],
  });
  expect(whiteBowlPng.byteLength).toBe(whiteBowlMetadata.bytes);
  expect(createHash("sha256").update(whiteBowlPng).digest("hex")).toBe(whiteBowlMetadata.sha256);
  const whiteBowlPaitanComposite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO002", "NDL015");
  expect(whiteBowlPaitanComposite).toMatchObject({ id: "NSC005", geometryMask: { assetId: "NSC003" } });
  const whiteBowlPaitanPng = readFileSync(fileURLToPath(whiteBowlPaitanComposite!.url));
  const whiteBowlPaitanMetadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc005-bwl019-bro002-ndl015-v2.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number; geometryMaskAssetId: string;
    soupVisualAssetId: string; noodleVisualAssetId: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  expect(whiteBowlPaitanMetadata).toMatchObject({
    id: "NSC005", status: "draft", runtimeUse: true, releaseAllowed: false, geometryMaskAssetId: "NSC003",
    soupVisualAssetId: "BRO002", noodleVisualAssetId: "NDL015",
    canvas: { width: 1562, height: 1007, alphaBounds: { left: 63, top: 92, rightExclusive: 1505, bottomExclusive: 910 } },
  });
  expect(whiteBowlPaitanPng.byteLength).toBe(whiteBowlPaitanMetadata.bytes);
  expect(createHash("sha256").update(whiteBowlPaitanPng).digest("hex")).toBe(whiteBowlPaitanMetadata.sha256);
  const whiteBowlTonkotsuComposite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO003", "NDL015");
  expect(whiteBowlTonkotsuComposite).toMatchObject({ id: "NSC006", geometryMask: { assetId: "NSC003" } });
  const whiteBowlTonkotsuPng = readFileSync(fileURLToPath(whiteBowlTonkotsuComposite!.url));
  const whiteBowlTonkotsuMetadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc006-bwl019-bro003-ndl015-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number; geometryMaskAssetId: string;
    soupVisualAssetId: string; noodleVisualAssetId: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  expect(whiteBowlTonkotsuMetadata).toMatchObject({
    id: "NSC006", status: "draft", runtimeUse: true, releaseAllowed: false, geometryMaskAssetId: "NSC003",
    soupVisualAssetId: "BRO003", noodleVisualAssetId: "NDL015",
    canvas: { width: 1562, height: 1007, alphaBounds: { left: 62, top: 82, rightExclusive: 1500, bottomExclusive: 911 } },
  });
  expect(whiteBowlTonkotsuPng.byteLength).toBe(whiteBowlTonkotsuMetadata.bytes);
  expect(createHash("sha256").update(whiteBowlTonkotsuPng).digest("hex")).toBe(whiteBowlTonkotsuMetadata.sha256);
  const whiteBowlFishClearComposite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO004", "NDL015");
  expect(whiteBowlFishClearComposite).toMatchObject({ id: "NSC007", geometryMask: { assetId: "NSC003" } });
  const whiteBowlFishClearPng = readFileSync(fileURLToPath(whiteBowlFishClearComposite!.url));
  const whiteBowlFishClearMetadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc007-bwl019-bro004-ndl015-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number; geometryMaskAssetId: string;
    soupVisualAssetId: string; noodleVisualAssetId: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  expect(whiteBowlFishClearMetadata).toMatchObject({
    id: "NSC007", status: "draft", runtimeUse: true, releaseAllowed: false, geometryMaskAssetId: "NSC003",
    soupVisualAssetId: "BRO004", noodleVisualAssetId: "NDL015",
    canvas: { width: 1562, height: 1007, alphaBounds: { left: 63, top: 99, rightExclusive: 1501, bottomExclusive: 900 } },
  });
  expect(whiteBowlFishClearPng.byteLength).toBe(whiteBowlFishClearMetadata.bytes);
  expect(createHash("sha256").update(whiteBowlFishClearPng).digest("hex")).toBe(whiteBowlFishClearMetadata.sha256);
  const dividedPlatterComposite = resolveNoodleSoupComposite("vessel.divided_platter", "BRO001", "NDL015");
  expect(dividedPlatterComposite).toMatchObject({ id: "NSC004", fitMode: "vessel-canvas" });
  expect(dividedPlatterComposite).toMatchObject({ vesselCanvasScale: 0.92, vesselCanvasOffsetY: -0.024 });
  const dividedPlatterPng = readFileSync(fileURLToPath(dividedPlatterComposite!.url));
  const dividedPlatterMetadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; renderFitMode: string;
    sha256: string; bytes: number; sourceAssets: string[]; canvas: { width: number; height: number; alphaBounds: {
      left: number; top: number; rightExclusive: number; bottomExclusive: number;
    } };
  };
  expect(dividedPlatterMetadata).toMatchObject({
    id: "NSC004", status: "draft", runtimeUse: true, releaseAllowed: false, renderFitMode: "vessel-canvas",
    sourceAssets: ["BWL006", "CMP011", "BRO009", "NDL015"],
  });
  expect(dividedPlatterPng.byteLength).toBe(dividedPlatterMetadata.bytes);
  expect(createHash("sha256").update(dividedPlatterPng).digest("hex")).toBe(dividedPlatterMetadata.sha256);
  const dividedPlatterDecoded = decodeRgbaPngAlpha(dividedPlatterPng);
  expect({ width: dividedPlatterDecoded.width, height: dividedPlatterDecoded.height }).toEqual({
    width: dividedPlatterMetadata.canvas.width, height: dividedPlatterMetadata.canvas.height,
  });
  let left = dividedPlatterDecoded.width;
  let top = dividedPlatterDecoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < dividedPlatterDecoded.height; y += 1) for (let x = 0; x < dividedPlatterDecoded.width; x += 1) {
    if (dividedPlatterDecoded.alpha[y * dividedPlatterDecoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(dividedPlatterMetadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(resolveNoodleSoupComposite("vessel.indigo_bowl", "BRO001", "NDL001")).toBeUndefined();
  expect(resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO002", "NDL001")).toBeUndefined();
  expect(resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO003", "NDL001")).toBeUndefined();
  expect(resolveNoodleSoupComposite("vessel.french_soup_plate", "BRO002", "NDL015")).toBeUndefined();
  expect(resolveNoodleSoupComposite("vessel.tsukemen_set", "BRO001", "NDL001")).toBeUndefined();
  expect(resolveNoodleSoupComposite("vessel.divided_platter", "BRO001", "NDL001")).toBeUndefined();
});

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
  expect(resolveNoodleAsset("NDL001")).toContain("ndl001-oblique-v7.png");
  for (const id of ["NDL002", "NDL003", "NDL004", "NDL005"]) {
    expect(resolveNoodleAsset(id)).toContain(`${id.toLowerCase()}-oblique-v5.png`);
  }
});

it("resolves the divided platter base and registered foreground-rim layer", () => {
  expect(resolveVesselLayerAsset("BWL006")).toContain("bwl006-base.png");
  expect(resolveVesselLayerAsset("BWL029")).toContain("bwl006-foreground-rim.png");
});

it("resolves the tsukemen set base and its separately registered front-rim layer", () => {
  expect(resolveVesselLayerAsset("BWL007")).toContain("bwl007-base.png");
  expect(resolveVesselLayerAsset("BWL030")).toContain("bwl007-foreground-rim.png");
});

it("resolves the wooden service tray as a composited vessel underlay", () => {
  expect(resolveVesselLayerAsset("BWL009")).toContain("bwl009-base.png");
});

it("resolves the draft oblique condiment-saucer candidate for the BWL010 serving set", () => {
  expect(resolveVesselLayerAsset("BWL031")).toContain("bwl010-oblique-v1.png");
});

it("resolves the aligned fine-noodle draft asset used by prototype recipes", () => {
  const url = resolveNoodleAsset("NDL011");
  expect(url).toContain("ndl001-oblique-v6.png");
  const asset = readFileSync(fileURLToPath(url));
  const metadata = JSON.parse(readFileSync("assets/food/noodles/ndl001-oblique-v6.json", "utf8")) as {
    id: string;
    status: string;
    runtimeUse: boolean;
    releaseAllowed: boolean;
    sha256: string;
    bytes: number;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(asset);
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) {
    for (let x = 0; x < decoded.width; x += 1) {
      if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  expect(metadata).toMatchObject({ id: "NDL011", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(asset.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(asset).digest("hex")).toBe(metadata.sha256);
});

it.each([["NDL013", "v8"], ["NDL014", "v9"], ["NDL015", "v10"]] as const)("validates parallel fine-noodle draft %s as transparent, versioned runtime art", (assetId, version) => {
  expect(resolveNoodleAsset(assetId)).toContain(`ndl001-oblique-${version}.png`);
  expect(resolveNoodleAsset("NDL012")).toContain("ndl001-oblique-v7.png");
  const assetPath = `assets/food/noodles/ndl001-oblique-${version}`;
  const asset = readFileSync(`${assetPath}.png`);
  const metadata = JSON.parse(readFileSync(`${assetPath}.json`, "utf8")) as {
    id: string;
    status: string;
    runtimeUse: boolean;
    releaseAllowed: boolean;
    sha256: string;
    bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(asset);
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: assetId, status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(asset.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(asset).digest("hex")).toBe(metadata.sha256);
  expect(decoded.alpha.some((alpha) => alpha === 0)).toBe(true);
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
  const foregroundMask = resolveVesselLayerAsset("BWL018");
  expect(bowl).toContain("bowl-oblique-v6.png");
  expect(frontWall).toContain("bwl001-foreground-oblique-v2.png");
  expect(readFileSync(fileURLToPath(bowl!)).byteLength).toBeGreaterThan(0);
  expect(readFileSync(fileURLToPath(frontWall!)).byteLength).toBeGreaterThan(0);
  expect(foregroundMask).toContain("bwl001-foreground-mask-oblique-v3.svg");
  const svgMask = readFileSync(fileURLToPath(foregroundMask!), "utf8");
  expect(svgMask).toContain('viewBox="0 0 1561 1007"');
  expect(svgMask).toContain('id="near-rim-alpha" fill="#fff"');
  expect(svgMask).not.toContain("<image");
  expect(resolveVesselLayerAsset("BWL999")).toBeUndefined();
});

it("keeps the ivory BWL002 oblique draft synchronized with its metadata and Pixi layers", () => {
  const bowlUrl = resolveVesselLayerAsset("BWL019");
  const maskUrl = resolveVesselLayerAsset("BWL020");
  expect(bowlUrl).toContain("bwl002-oblique-v1.png");
  expect(maskUrl).toContain("bwl002-foreground-mask-oblique-v1.svg");

  const png = readFileSync(fileURLToPath(bowlUrl!));
  const metadata = JSON.parse(readFileSync("assets/food/bowls/bwl002/bwl002-oblique-v1.json", "utf8")) as {
    id: string;
    status: string;
    runtimeUse: boolean;
    releaseAllowed: boolean;
    sha256: string;
    bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "BWL019", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  expect(decoded.alpha[0]).toBe(0);

  const mask = readFileSync(fileURLToPath(maskUrl!), "utf8");
  expect(mask).toContain('viewBox="0 0 1562 1007"');
  expect(mask).toContain('id="near-rim-alpha" fill="#fff"');
  expect(mask).not.toContain("<image");
});

it("resolves the black-glaze BWL003 oblique draft with its registered transparent Pixi layers", () => {
  const bowlUrl = resolveVesselLayerAsset("BWL021");
  const maskUrl = resolveVesselLayerAsset("BWL022");
  expect(bowlUrl).toContain("bwl003-oblique-v1.png");
  expect(maskUrl).toContain("bwl003-foreground-mask-oblique-v1.svg");
  const png = readFileSync(fileURLToPath(bowlUrl!));
  const decoded = decodeRgbaPngAlpha(png);
  const metadata = JSON.parse(readFileSync("assets/food/bowls/bwl003/bwl003-oblique-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "BWL021", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  expect(decoded.alpha[0]).toBe(0);
  const mask = readFileSync(fileURLToPath(maskUrl!), "utf8");
  expect(mask).toContain('viewBox="0 0 1562 1007"');
  expect(mask).toContain('id="near-rim-alpha" fill="#fff"');
  expect(mask).not.toContain("<image");
});

it("resolves the French shallow plate draft with clean transparent bounds and an external Pixi mask", () => {
  const bowlUrl = resolveVesselLayerAsset("BWL023");
  const maskUrl = resolveVesselLayerAsset("BWL024");
  expect(bowlUrl).toContain("bwl004-oblique-v2.png");
  expect(maskUrl).toContain("bwl004-foreground-mask-oblique-v1.svg");
  const png = readFileSync(fileURLToPath(bowlUrl!));
  const decoded = decodeRgbaPngAlpha(png);
  const metadata = JSON.parse(readFileSync("assets/food/bowls/bwl004/bwl004-oblique-v2.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "BWL023", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  expect(decoded.alpha[0]).toBe(0);
  const mask = readFileSync(fileURLToPath(maskUrl!), "utf8");
  expect(mask).toContain('viewBox="0 0 1562 1007"');
  expect(mask).toContain('id="near-rim-alpha" fill="#fff"');
  expect(mask).not.toContain("<image");
});

it("resolves the French flat plate draft with true alpha and a separate foreground mask", () => {
  const bowlUrl = resolveVesselLayerAsset("BWL025");
  const maskUrl = resolveVesselLayerAsset("BWL026");
  expect(bowlUrl).toContain("bwl005-oblique-v1.png");
  expect(maskUrl).toContain("bwl005-foreground-mask-oblique-v1.svg");
  const png = readFileSync(fileURLToPath(bowlUrl!));
  const decoded = decodeRgbaPngAlpha(png);
  const metadata = JSON.parse(readFileSync("assets/food/bowls/bwl005/bwl005-oblique-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "BWL025", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  expect(decoded.alpha[0]).toBe(0);
  const mask = readFileSync(fileURLToPath(maskUrl!), "utf8");
  expect(mask).toContain('viewBox="0 0 1562 1007"');
  expect(mask).toContain('id="near-rim-alpha" fill="#fff"');
  expect(mask).not.toContain("<image");
});

it("resolves the Tamba-style ceramic bowl draft with true alpha and its own foreground mask", () => {
  const bowlUrl = resolveVesselLayerAsset("BWL027");
  const maskUrl = resolveVesselLayerAsset("BWL028");
  expect(bowlUrl).toContain("bwl008-oblique-v1.png");
  expect(maskUrl).toContain("bwl008-foreground-mask-oblique-v1.svg");
  const png = readFileSync(fileURLToPath(bowlUrl!));
  const decoded = decodeRgbaPngAlpha(png);
  const metadata = JSON.parse(readFileSync("assets/food/bowls/bwl008/bwl008-oblique-v1.json", "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "BWL027", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  expect(decoded.alpha[0]).toBe(0);
  const mask = readFileSync(fileURLToPath(maskUrl!), "utf8");
  expect(mask).toContain('viewBox="0 0 1562 1007"');
  expect(mask).toContain('id="near-rim-alpha" fill="#fff"');
  expect(mask).not.toContain("<image");
});

it("resolves the active wide oblique bowl candidate to its draft art", () => {
  const bowl = resolveVesselLayerAsset("BWL017");
  expect(bowl).toContain("bowl-oblique-v7.png");
  expect(readFileSync(fileURLToPath(bowl!)).byteLength).toBeGreaterThan(0);
});

it("keeps every playable prototype recipe on existing oblique dish layers", () => {
  const source = JSON.parse(readFileSync("data/recipes/examples.prototype.json", "utf8")) as {
    recipes: Array<{
      broth: { visualAssetId: string };
      noodles: { visualAssetId: string };
      slots: Array<null | Pick<RecipeSlot, "visualAssetId" | "ingredientId" | "variantState">>;
    }>;
  };
  const bowlUrl = resolveVesselLayerAsset("BWL017");
  const frontMaskUrl = resolveVesselLayerAsset("BWL018");
  expect(bowlUrl).toContain("bowl-oblique-v7.png");
  expect(frontMaskUrl).toContain("foreground-mask-oblique-v3.svg");

  for (const recipe of source.recipes) {
    const brothUrl = resolveBrothAsset(recipe.broth.visualAssetId).url;
    const noodleUrl = resolveNoodleAsset(recipe.noodles.visualAssetId);
    expect(brothUrl).toContain("oblique");
    expect(noodleUrl).toContain("oblique");
    expect(readFileSync(fileURLToPath(brothUrl)).byteLength).toBeGreaterThan(0);
    expect(readFileSync(fileURLToPath(noodleUrl)).byteLength).toBeGreaterThan(0);
    for (const slot of recipe.slots) {
      if (!slot) continue;
      const toppingUrl = resolveToppingAsset(slot);
      expect(toppingUrl).toContain("oblique");
      expect(readFileSync(fileURLToPath(toppingUrl!)).byteLength).toBeGreaterThan(0);
    }
  }
});

it("keeps CMP002 as a verified look-development reference, never a runtime bowl layer", () => {
  const metadataPath = "assets/food/lookdev/ramen-oblique-sample-20261014-v2.json";
  const metadata = JSON.parse(readFileSync(metadataPath, "utf8")) as {
    id: string;
    status: string;
    runtimeUse: boolean;
    releaseAllowed: boolean;
    compositeAsset: string;
    canvas: { width: number; height: number; transparentBackgroundVerified: boolean; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
    sha256: string;
    bytes: number;
    sourceAssets: string[];
  };
  const png = readFileSync(metadata.compositeAsset);
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) {
    for (let x = 0; x < decoded.width; x += 1) {
      if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  expect(metadata).toMatchObject({ id: "CMP002", status: "draft", runtimeUse: false, releaseAllowed: false });
  expect(metadata.sourceAssets).toEqual(["BWL017", "BRO009", "NDL006", "TOP027"]);
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.transparentBackgroundVerified).toBe(true);
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
  expect(resolveVesselLayerAsset(metadata.id)).toBeUndefined();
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

it("keeps the sea-bream oblique candidate transparent and traceable while blocking release", () => {
  const asset = readFileSync("assets/food/toppings/top014-oblique-v6.png");
  const metadata = JSON.parse(readFileSync("assets/food/toppings/top014-oblique-v6.json", "utf8")) as {
    id: string;
    status: string;
    runtimeUse: boolean;
    releaseAllowed: boolean;
    sha256: string;
    bytes: number;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(asset);
  let left = decoded.width;
  let top = decoded.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= metadata.canvas.alphaBoundsThreshold) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "TOP038", status: "draft", runtimeUse: true, releaseAllowed: false });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(decoded.alpha.some((alpha) => alpha === 0)).toBe(true);
  expect(asset.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(asset).digest("hex")).toBe(metadata.sha256);
  const resolved = resolveToppingAsset({ visualAssetId: "TOP038", ingredientId: "ingredient.unknown", variantState: "raw" });
  expect(resolved).toContain("top014-oblique-v6.png");
});
