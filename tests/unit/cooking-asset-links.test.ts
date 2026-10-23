import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateCookingAssetLinks } from "../../tools/assets-pipeline/cooking-asset-links.mjs";

const temporaryRoots: string[] = [];
afterEach(async () => Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true }))));

function validData(frontOcclusionMaskAssetId: string | null = null) {
  return {
    assets: { assets: [
      { id: "ING001", deliverable: "assets/food/onion.png" },
      { id: "TOP001", deliverable: "assets/food/toppings/top001.png" },
      { id: "TOP002", deliverable: "assets/food/toppings/top002.png" },
      { id: "TOP027", deliverable: "assets/food/toppings/top027.png" },
      { id: "BRO001", deliverable: "assets/food/broths/bro001.png" },
      { id: "BWL011", deliverable: "assets/food/bowls/bwl011.png" },
      { id: "BWL018", deliverable: "assets/food/bowls/bwl018.svg" },
      { id: "MAP002", deliverable: "assets/maps/map002.svg" },
    ] },
    ingredients: { ingredients: [
      { id: "ingredient.onion", visualAssetId: "ING001" },
      { id: "ingredient.chicken_bones", visualAssetId: "ING001" },
    ] },
    techniques: { techniques: [
      { id: "tech.roast_onion", allowedIngredientIds: ["ingredient.onion"], resultState: "roasted", visualAssetId: "TOP002" },
      { id: "tech.clear_stock", allowedIngredientIds: ["ingredient.chicken_bones"], resultState: "clear", visualAssetId: "BRO001" },
    ] },
    components: {
      preparedVariants: [
        { ingredientId: "ingredient.onion", state: "sliced", visualAssetId: "TOP001", techniqueId: null },
        { ingredientId: "ingredient.onion", state: "roasted", visualAssetId: "TOP002", techniqueId: "tech.roast_onion" },
      ],
      broths: [{ id: "broth.clear", sourceIngredientId: "ingredient.chicken_bones", techniqueId: "tech.clear_stock", visualAssetId: "BRO001" }],
    },
    footprints: { footprints: { "ingredient.onion": { assetId: "TOP027", source: "assets/food/toppings/top027.png", mask: { width: 2, height: 2, rows: ["10", "11"] } } } },
    vessels: { vessels: [{ id: "vessel.bowl", visualAssetId: "BWL011", cameraVersion: "oblique-test-v1", canvasSize: { width: 1312, height: 1199 }, anchor: { x: 0.5, y: 0.5 }, imageBounds: { left: 0, top: 0, right: 1, bottom: 1 }, placementArea: { kind: "ellipse", center: { x: 0.5, y: 0.5 }, radii: { x: 0.45, y: 0.4 } }, placementMask: { kind: "ellipse", center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.5 } }, liquidSurfaceMask: { kind: "ellipse", center: { x: 0.5, y: 0.5 }, radii: { x: 0.3, y: 0.3 } }, frontOcclusionMaskAssetId }] },
    regions: { regions: ["tajima", "tamba", "harima", "settsu", "awaji"].map((mapArea, index) => ({ id: `region.${index}`, mapArea })) },
    mapSvg: `<svg viewBox="0 0 100 100">${["tajima", "tamba", "harima", "settsu", "awaji"].map((area) => `<g id="${area}"><path d="M0 0 L1 1 Z"/></g>`).join("")}</svg>`,
  };
}

describe("cooking and world asset cross-references", () => {
  it("accepts a complete prototype graph and reports the intentionally optional bowl occlusion mask", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "asset-links-"));
    temporaryRoots.push(root);
    const source = path.join(root, "assets/food/toppings/top027.png");
    await mkdir(path.dirname(source), { recursive: true });
    await writeFile(source, Buffer.from("fixture"));
    const result = await validateCookingAssetLinks({ ...validData(), root });
    expect(result.ok).toBe(true);
    expect(result.findings).toEqual([expect.objectContaining({ severity: "warning", code: "front_occlusion_mask_not_assigned", id: "vessel.bowl" })]);
  });

  it("accepts a registered near-rim mask without an occlusion warning", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "asset-links-mask-"));
    temporaryRoots.push(root);
    const source = path.join(root, "assets/food/toppings/top027.png");
    await mkdir(path.dirname(source), { recursive: true });
    await writeFile(source, Buffer.from("fixture"));
    const result = await validateCookingAssetLinks({ ...validData("BWL018"), root });
    expect(result.findings).toEqual([]);
  });

  it("catches technique/result-image mismatch, missing mask source and absent region selection paths", async () => {
    const data = validData();
    data.components.preparedVariants[1]!.visualAssetId = "TOP001";
    data.footprints.footprints["ingredient.onion"]!.source = "assets/food/missing.png";
    data.regions.regions[0]!.mapArea = "not-a-region";
    const root = await mkdtemp(path.join(os.tmpdir(), "asset-links-broken-"));
    temporaryRoots.push(root);
    const result = await validateCookingAssetLinks({ ...data, root, mapSvg: "<svg viewBox=\"0 0 100 100\"></svg>" });
    expect(result.ok).toBe(false);
    expect(result.findings.map(({ code }) => code)).toEqual(expect.arrayContaining([
      "variant_technique_asset_mismatch", "missing_footprint_source", "map_selection_geometry_missing", "region_map_area_missing",
    ]));
  });

  it("rejects vessels missing their camera registration and separate placement area", async () => {
    const data = validData();
    const vessel = data.vessels.vessels[0]! as unknown as Record<string, unknown>;
    delete vessel.cameraVersion;
    delete vessel.canvasSize;
    delete vessel.placementArea;
    const result = await validateCookingAssetLinks({ ...data, root: process.cwd() });
    expect(result.findings.map(({ code }) => code)).toEqual(expect.arrayContaining([
      "missing_vessel_camera_version", "invalid_vessel_mask_geometry",
      "invalid_vessel_canvas_size",
    ]));
  });

  it("rejects per-vessel broth base opacity outside the normalized alpha range", async () => {
    const data = validData();
    const vessel = data.vessels.vessels[0]! as unknown as Record<string, unknown>;
    vessel.brothSurfaceBaseOpacity = 1.01;
    const result = await validateCookingAssetLinks({ ...data, root: process.cwd() });
    expect(result.findings.map(({ code }) => code)).toContain("invalid_vessel_broth_surface_base_opacity");
  });
});
