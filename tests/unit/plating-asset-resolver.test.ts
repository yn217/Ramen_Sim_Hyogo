import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";
import type { RecipeSlot } from "../../src/systems/cooking/prototype/index.js";
import { resolveBrothAsset, resolveEffectAsset, resolveNoodleAsset, resolveNoodleSoupComposite, resolveToppingAsset, resolveVesselLayerAsset } from "../../src/ui/cooking/plating-asset-resolver.js";

it("resolves the integrated Tamba-bowl chicken-clear broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO001", "NDL002");
  expect(composite).toMatchObject({ id: "NSC075", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc075-bwl027-bro001-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC075", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO001", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it.each([
  ["vessel.indigo_bowl", "BRO001", "NSC027", "nsc027-bwl017-bro001-ndl015-v3.json", null],
  ["vessel.indigo_bowl", "BRO002", "NSC028", "nsc028-bwl017-bro002-ndl015-v1.json", "NSC027"],
  ["vessel.indigo_bowl", "BRO003", "NSC029", "nsc029-bwl017-bro003-ndl015-v1.json", "NSC027"],
  ["vessel.indigo_bowl", "BRO004", "NSC031", "nsc031-bwl017-bro004-ndl015-v1.json", "NSC027"],
  ["vessel.indigo_bowl", "BRO005", "NSC032", "nsc032-bwl017-bro005-ndl015-v1.json", "NSC027"],
  ["vessel.indigo_bowl", "BRO006", "NSC030", "nsc030-bwl017-bro006-ndl015-v1.json", "NSC027"],
  ["vessel.indigo_bowl", "BRO007", "NSC033", "nsc033-bwl017-bro007-ndl015-v1.json", "NSC027"],
  ["vessel.french_soup_plate", "BRO001", "NSC002", "nsc002-bwl023-bro001-ndl015-v2.json", "NSC002"],
  ["vessel.french_soup_plate", "BRO002", "NSC020", "nsc020-bwl023-bro002-ndl015-v1.json", "NSC002"],
  ["vessel.french_soup_plate", "BRO006", "NSC021", "nsc021-bwl023-bro006-ndl015-v1.json", "NSC002"],
  ["vessel.french_soup_plate", "BRO003", "NSC022", "nsc022-bwl023-bro003-ndl015-v1.json", "NSC002"],
  ["vessel.french_soup_plate", "BRO007", "NSC034", "nsc034-bwl023-bro007-ndl015-v1.json", "NSC002"],
  ["vessel.french_soup_plate", "BRO004", "NSC035", "nsc035-bwl023-bro004-ndl015-v1.json", "NSC002"],
  ["vessel.french_soup_plate", "BRO005", "NSC036", "nsc036-bwl023-bro005-ndl015-v1.json", "NSC002"],
  ["vessel.ivory_bowl", "BRO001", "NSC003", "nsc003-bwl019-bro001-ndl015-v2.json", "NSC003"],
  ["vessel.ivory_bowl", "BRO002", "NSC005", "nsc005-bwl019-bro002-ndl015-v2.json", "NSC003"],
  ["vessel.ivory_bowl", "BRO003", "NSC006", "nsc006-bwl019-bro003-ndl015-v1.json", "NSC003"],
  ["vessel.ivory_bowl", "BRO004", "NSC007", "nsc007-bwl019-bro004-ndl015-v1.json", "NSC003"],
  ["vessel.ivory_bowl", "BRO005", "NSC008", "nsc008-bwl019-bro005-ndl015-v1.json", "NSC003"],
  ["vessel.ivory_bowl", "BRO006", "NSC009", "nsc009-bwl019-bro006-ndl015-v1.json", "NSC003"],
  ["vessel.ivory_bowl", "BRO007", "NSC010", "nsc010-bwl019-bro007-ndl015-v1.json", "NSC003"],
  ["vessel.black_glaze_bowl", "BRO001", "NSC011", "nsc011-bwl021-bro001-ndl015-v1.json", null],
  ["vessel.black_glaze_bowl", "BRO002", "NSC016", "nsc016-bwl021-bro002-ndl015-v1.json", "NSC011"],
  ["vessel.black_glaze_bowl", "BRO006", "NSC026", "nsc026-bwl021-bro006-ndl015-v1.json", "NSC011"],
  ["vessel.black_glaze_bowl", "BRO004", "NSC038", "nsc038-bwl021-bro004-ndl015-v1.json", "NSC011"],
  ["vessel.black_glaze_bowl", "BRO005", "NSC041", "nsc041-bwl021-bro005-ndl015-v1.json", "NSC011"],
  ["vessel.black_glaze_bowl", "BRO003", "NSC042", "nsc042-bwl021-bro003-ndl015-v1.json", "NSC011"],
  ["vessel.black_glaze_bowl", "BRO007", "NSC044", "nsc044-bwl021-bro007-ndl015-v1.json", "NSC011"],
  ["vessel.tamba_ware_bowl", "BRO001", "NSC012", "nsc012-bwl027-bro001-ndl015-v1.json", null],
  ["vessel.tamba_ware_bowl", "BRO006", "NSC015", "nsc015-bwl027-bro006-ndl015-v1.json", "NSC012"],
  ["vessel.tamba_ware_bowl", "BRO002", "NSC014", "nsc014-bwl027-bro002-ndl015-v1.json", "NSC012"],
  ["vessel.tamba_ware_bowl", "BRO007", "NSC037", "nsc037-bwl027-bro007-ndl015-v1.json", "NSC012"],
  ["vessel.tamba_ware_bowl", "BRO004", "NSC039", "nsc039-bwl027-bro004-ndl015-v1.json", "NSC012"],
  ["vessel.tamba_ware_bowl", "BRO005", "NSC040", "nsc040-bwl027-bro005-ndl015-v1.json", "NSC012"],
  ["vessel.tamba_ware_bowl", "BRO003", "NSC043", "nsc043-bwl027-bro003-ndl015-v1.json", "NSC012"],
  ["vessel.divided_platter", "BRO002", "NSC023", "nsc023-bwl006-bro002-ndl015-v1.json", "NSC004"],
  ["vessel.divided_platter", "BRO006", "NSC024", "nsc024-bwl006-bro006-ndl015-v1.json", "NSC004"],
  ["vessel.divided_platter", "BRO003", "NSC025", "nsc025-bwl006-bro003-ndl015-v1.json", "NSC004"],
  ["vessel.divided_platter", "BRO004", "NSC045", "nsc045-bwl006-bro004-ndl015-v1.json", "NSC004"],
  ["vessel.divided_platter", "BRO005", "NSC046", "nsc046-bwl006-bro005-ndl015-v1.json", "NSC004"],
  ["vessel.divided_platter", "BRO007", "NSC047", "nsc047-bwl006-bro007-ndl015-v1.json", "NSC004"],
] as const)("resolves %s %s broth+noodle as a single composite", (vesselId, brothId, assetId, metadataPath, geometryMaskId) => {
  const composite = resolveNoodleSoupComposite(vesselId, brothId, "NDL015");
  expect(composite).toMatchObject({ id: assetId });
  expect(composite?.geometryMask?.assetId).toBe(geometryMaskId ?? undefined);
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync(`assets/food/noodle-soup-composites/${metadataPath}`, "utf8")) as {
    id: string; status: string; runtimeUse: boolean; releaseAllowed: boolean; sha256: string; bytes: number;
    geometryMaskAssetId?: string; soupVisualAssetId?: string; noodleVisualAssetId?: string;
  };
  expect(metadata).toMatchObject({ id: assetId, status: "draft", runtimeUse: true, releaseAllowed: false });
  expect(metadata.geometryMaskAssetId).toBe(composite?.geometryMask?.assetId);
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("keeps the Tamba miso composite's measured alpha bounds and content hash in sync", () => {
  const path = "assets/food/noodle-soup-composites/nsc015-bwl027-bro006-ndl015-v1.png";
  const png = readFileSync(path);
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc015-bwl027-bro006-ndl015-v1.json", "utf8")) as {
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
    bytes: number;
    sha256: string;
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
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("keeps the superseded Tamba miso candidate out of runtime selection", () => {
  const manifest = JSON.parse(readFileSync("data/assets/asset-manifest.json", "utf8")) as { assets: { id: string; status: string; runtimeUse: boolean }[] };
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc013-bwl027-bro006-ndl015-v1.json", "utf8")) as { id: string; runtimeUse: boolean; supersededByAssetId: string };
  expect(manifest.assets.find((asset) => asset.id === "NSC013")).toMatchObject({ status: "draft", runtimeUse: false });
  expect(metadata).toMatchObject({ id: "NSC013", runtimeUse: false, supersededByAssetId: "NSC015" });
  expect(resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO006", "NDL015")?.id).toBe("NSC015");
});

it("keeps the wavy-center indigo-bowl candidate out of runtime selection", () => {
  const manifest = JSON.parse(readFileSync("data/assets/asset-manifest.json", "utf8")) as { assets: { id: string; status: string; runtimeUse: boolean; supersededByAssetId?: string }[] };
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc001-bwl017-bro001-ndl015-v2.json", "utf8")) as { id: string; runtimeUse: boolean; supersededByAssetId: string };
  expect(manifest.assets.find((asset) => asset.id === "NSC001")).toMatchObject({ status: "draft", runtimeUse: false, supersededByAssetId: "NSC027" });
  expect(metadata).toMatchObject({ id: "NSC001", runtimeUse: false, supersededByAssetId: "NSC027" });
  expect(resolveNoodleSoupComposite("vessel.indigo_bowl", "BRO001", "NDL015")?.id).toBe("NSC027");
});

it("keeps the Tamba paitan composite's measured alpha bounds and content hash in sync", () => {
  const path = "assets/food/noodle-soup-composites/nsc014-bwl027-bro002-ndl015-v1.png";
  const png = readFileSync(path);
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc014-bwl027-bro002-ndl015-v1.json", "utf8")) as {
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
    bytes: number;
    sha256: string;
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
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("keeps the black-glaze paitan composite's measured alpha bounds and content hash in sync", () => {
  const path = "assets/food/noodle-soup-composites/nsc016-bwl021-bro002-ndl015-v1.png";
  const png = readFileSync(path);
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc016-bwl021-bro002-ndl015-v1.json", "utf8")) as {
    canvas: { width: number; height: number; alphaBoundsThreshold: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
    bytes: number;
    sha256: string;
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
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: metadata.canvas.width, height: metadata.canvas.height });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(png.byteLength).toBe(metadata.bytes);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("does not split-render an ordinary ramen tuple without a registered noodle-soup composite", () => {
  expect(resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO001", "NDL014")).toBeUndefined();
});

it.each([
  ["BRO001", "NSC048", "nsc048-bwl017-bro001-ndl002-v1"],
  ["BRO002", "NSC049", "nsc049-bwl017-bro002-ndl002-v1"],
] as const)("resolves integrated indigo-bowl %s broth with straight NDL002 noodles", (brothId, assetId, stem) => {
  const composite = resolveNoodleSoupComposite("vessel.indigo_bowl", brothId, "NDL002");
  expect(composite).toMatchObject({ id: assetId, url: expect.stringContaining(`${stem}.png`) });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync(`assets/food/noodle-soup-composites/${stem}.json`, "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
  };
  expect(metadata).toMatchObject({ id: assetId, noodleVisualAssetId: "NDL002", soupVisualAssetId: brothId, bytes: png.byteLength });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated indigo-bowl tonkotsu broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.indigo_bowl", "BRO003", "NDL002");
  expect(composite).toMatchObject({ id: "NSC057", geometryMask: { assetId: "NSC027" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc057-bwl017-bro003-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC057", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO003", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1860, height: 845 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({
    left: left / decoded.width,
    top: top / decoded.height,
    right: (right + 1) / decoded.width,
    bottom: (bottom + 1) / decoded.height,
  });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated ivory-bowl tonkotsu broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO003", "NDL002");
  expect(composite).toMatchObject({ id: "NSC058", geometryMask: { assetId: "NSC003" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc058-bwl019-bro003-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC058", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO003", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated shallow-plate tonkotsu broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.french_soup_plate", "BRO003", "NDL002");
  expect(composite).toMatchObject({ id: "NSC059", geometryMask: { assetId: "NSC002" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc059-bwl023-bro003-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC059", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO003", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze-bowl tonkotsu broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO003", "NDL002");
  expect(composite).toMatchObject({ id: "NSC060", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc060-bwl021-bro003-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC060", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO003", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated Tamba-bowl tonkotsu broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO003", "NDL002");
  expect(composite).toMatchObject({ id: "NSC061", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc061-bwl027-bro003-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC061", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO003", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated Tamba-bowl seafood broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO004", "NDL002");
  expect(composite).toMatchObject({ id: "NSC062", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc062-bwl027-bro004-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC062", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO004", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated shallow-plate seafood broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.french_soup_plate", "BRO004", "NDL002");
  expect(composite).toMatchObject({ id: "NSC063", geometryMask: { assetId: "NSC002" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc063-bwl023-bro004-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC063", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO004", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze-bowl seafood broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO004", "NDL002");
  expect(composite).toMatchObject({ id: "NSC064", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc064-bwl021-bro004-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC064", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO004", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated ivory-bowl seafood broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO004", "NDL002");
  expect(composite).toMatchObject({ id: "NSC065", geometryMask: { assetId: "NSC003" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc065-bwl019-bro004-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC065", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO004", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated ivory-bowl beef-bone broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO005", "NDL002");
  expect(composite).toMatchObject({ id: "NSC066", geometryMask: { assetId: "NSC003" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc066-bwl019-bro005-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC066", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO005", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze-bowl beef-bone broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO005", "NDL002");
  expect(composite).toMatchObject({ id: "NSC069", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc069-bwl021-bro005-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC069", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO005", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze-bowl miso broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO006", "NDL002");
  expect(composite).toMatchObject({ id: "NSC070", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc070-bwl021-bro006-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC070", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO006", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze-bowl vegetable-potage broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO007", "NDL002");
  expect(composite).toMatchObject({ id: "NSC071", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc071-bwl021-bro007-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC071", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO007", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated Tamba-bowl beef-bone broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO005", "NDL002");
  expect(composite).toMatchObject({ id: "NSC072", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc072-bwl027-bro005-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC072", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO005", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated Tamba-bowl miso broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO006", "NDL002");
  expect(composite).toMatchObject({ id: "NSC073", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc073-bwl027-bro006-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC073", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO006", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(decoded.alpha.some((alpha) => alpha === 0)).toBe(true);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated Tamba-bowl vegetable-potage broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO007", "NDL002");
  expect(composite).toMatchObject({ id: "NSC074", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc074-bwl027-bro007-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC074", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO007", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(decoded.alpha.some((alpha) => alpha === 0)).toBe(true);
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it.each([
  ["BRO006", "NSC067", "nsc067-bwl019-bro006-ndl002-v1.json"],
  ["BRO007", "NSC068", "nsc068-bwl019-bro007-ndl002-v1.json"],
])("resolves ivory-bowl integrated %s broth with straight NDL002 noodles", (brothId, assetId, metadataFile) => {
  const composite = resolveNoodleSoupComposite("vessel.ivory_bowl", brothId, "NDL002");
  expect(composite).toMatchObject({ id: assetId, geometryMask: { assetId: "NSC003" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync(`assets/food/noodle-soup-composites/${metadataFile}`, "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: assetId, noodleVisualAssetId: "NDL002", soupVisualAssetId: brothId, bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(composite?.alphaBounds).toEqual({ left: left / decoded.width, top: top / decoded.height, right: (right + 1) / decoded.width, bottom: (bottom + 1) / decoded.height });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated ivory-bowl chicken-clear broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO001", "NDL002");
  expect(composite).toMatchObject({ id: "NSC050", geometryMask: { assetId: "NSC003" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc050-bwl019-bro001-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
  };
  expect(metadata).toMatchObject({ id: "NSC050", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO001", bytes: png.byteLength });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated ivory-bowl chicken-paitan with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.ivory_bowl", "BRO002", "NDL002");
  expect(composite).toMatchObject({ id: "NSC054", geometryMask: { assetId: "NSC003" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc054-bwl019-bro002-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC054", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO002", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze bowl chicken-clear broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO001", "NDL002");
  expect(composite).toMatchObject({ id: "NSC051", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc051-bwl021-bro001-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
  };
  expect(metadata).toMatchObject({ id: "NSC051", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO001", bytes: png.byteLength });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated black-glaze bowl chicken-paitan with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.black_glaze_bowl", "BRO002", "NDL002");
  expect(composite).toMatchObject({ id: "NSC055", geometryMask: { assetId: "NSC011" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc055-bwl021-bro002-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC055", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO002", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated Tamba bowl chicken-paitan with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.tamba_ware_bowl", "BRO002", "NDL002");
  expect(composite).toMatchObject({ id: "NSC056", geometryMask: { assetId: "NSC012" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc056-bwl027-bro002-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC056", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO002", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated shallow-plate chicken-clear broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.french_soup_plate", "BRO001", "NDL002");
  expect(composite).toMatchObject({ id: "NSC052", geometryMask: { assetId: "NSC002" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc052-bwl023-bro001-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
  };
  expect(metadata).toMatchObject({ id: "NSC052", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO001", bytes: png.byteLength });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
});

it("resolves the integrated shallow-plate chicken-paitan broth with straight NDL002 noodles", () => {
  const composite = resolveNoodleSoupComposite("vessel.french_soup_plate", "BRO002", "NDL002");
  expect(composite).toMatchObject({ id: "NSC053", geometryMask: { assetId: "NSC002" } });
  const png = readFileSync(fileURLToPath(composite!.url));
  const metadata = JSON.parse(readFileSync("assets/food/noodle-soup-composites/nsc053-bwl023-bro002-ndl002-v1.json", "utf8")) as {
    id: string; noodleVisualAssetId: string; soupVisualAssetId: string; bytes: number; sha256: string;
    canvas: { width: number; height: number; alphaBounds: { left: number; top: number; rightExclusive: number; bottomExclusive: number } };
  };
  const decoded = decodeRgbaPngAlpha(png);
  let left = decoded.width; let top = decoded.height; let right = -1; let bottom = -1;
  for (let y = 0; y < decoded.height; y += 1) for (let x = 0; x < decoded.width; x += 1) {
    if (decoded.alpha[y * decoded.width + x]! <= 8) continue;
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  expect(metadata).toMatchObject({ id: "NSC053", noodleVisualAssetId: "NDL002", soupVisualAssetId: "BRO002", bytes: png.byteLength });
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 1562, height: 1007 });
  expect(metadata.canvas.alphaBounds).toEqual({ left, top, rightExclusive: right + 1, bottomExclusive: bottom + 1 });
  expect(createHash("sha256").update(png).digest("hex")).toBe(metadata.sha256);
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
  expect(resolveNoodleAsset("NDL001")).toContain("ndl001-oblique-v10.png");
  for (const id of ["NDL002", "NDL003", "NDL004", "NDL005"]) {
    expect(resolveNoodleAsset(id)).toContain(`${id.toLowerCase()}-oblique-v5.png`);
  }
});

it("resolves the divided platter base and registered foreground-rim layer", () => {
  expect(resolveVesselLayerAsset("BWL006")).toContain("bwl006-base.png");
  expect(resolveVesselLayerAsset("BWL029")).toContain("bwl006-foreground-rim.png");
});

it("resolves FX001 steam by manifest asset ID without changing its draft status", () => {
  const url = resolveEffectAsset("FX001");
  expect(url).toContain("fx001-steam-strip.png");
  expect(readFileSync(fileURLToPath(url!)).byteLength).toBeGreaterThan(0);
  const manifest = JSON.parse(readFileSync("data/assets/asset-manifest.json", "utf8")) as {
    assets: { id: string; status: string }[];
  };
  expect(manifest.assets.find((asset) => asset.id === "FX001")?.status).toBe("draft");
  expect(resolveEffectAsset("FX999")).toBeUndefined();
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
