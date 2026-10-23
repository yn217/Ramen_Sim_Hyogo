#!/usr/bin/env node
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const safeId = (value) => typeof value === "string" && value.length > 0;
const compare = (left, right) => left < right ? -1 : left > right ? 1 : 0;

/** Cross-checks cooking, bowl, footprint and five-region geometry references without mutating data. */
export async function validateCookingAssetLinks({ root, assets, ingredients, techniques, components, footprints, vessels, regions, mapSvg }) {
  const findings = [];
  const add = (severity, code, id, details, file = null) => findings.push({ severity, code, id: id ?? null, file, details });
  const assetRows = Array.isArray(assets?.assets) ? assets.assets : [];
  const assetsById = new Map();
  for (const asset of assetRows) {
    if (!safeId(asset?.id)) {
      add("error", "invalid_asset_id", null, "asset entry is missing a string ID");
      continue;
    }
    if (assetsById.has(asset.id)) add("error", "duplicate_asset_id", asset.id, "asset ID is declared more than once");
    else assetsById.set(asset.id, asset);
  }
  const ingredientRows = Array.isArray(ingredients?.ingredients) ? ingredients.ingredients : [];
  const ingredientIds = new Set();
  for (const ingredient of ingredientRows) {
    if (!safeId(ingredient?.id) || ingredientIds.has(ingredient.id)) add("error", "invalid_or_duplicate_ingredient_id", ingredient?.id, "ingredient IDs must be non-empty and unique");
    else ingredientIds.add(ingredient.id);
    if (ingredient?.visualAssetId != null && !assetsById.has(ingredient.visualAssetId)) add("error", "missing_ingredient_visual_asset", ingredient.id, ingredient.visualAssetId, "data/ingredients/catalog.prototype.json");
  }

  const techniqueRows = Array.isArray(techniques?.techniques) ? techniques.techniques : [];
  const techniquesById = new Map();
  for (const technique of techniqueRows) {
    if (!safeId(technique?.id) || techniquesById.has(technique.id)) add("error", "invalid_or_duplicate_technique_id", technique?.id, "technique IDs must be non-empty and unique");
    else techniquesById.set(technique.id, technique);
    for (const ingredientId of technique?.allowedIngredientIds ?? []) {
      if (!ingredientIds.has(ingredientId)) add("error", "technique_unknown_ingredient", technique.id, ingredientId, "data/techniques/catalog.prototype.json");
    }
    if (technique?.visualAssetId != null && !assetsById.has(technique.visualAssetId)) add("error", "missing_technique_visual_asset", technique.id, technique.visualAssetId, "data/techniques/catalog.prototype.json");
  }

  const representedTechniqueTargets = new Set();
  const preparedVariantKeys = new Set();
  for (const variant of components?.preparedVariants ?? []) {
    const variantId = `${variant?.ingredientId ?? "?"}:${variant?.state ?? "?"}`;
    if (preparedVariantKeys.has(variantId)) add("error", "duplicate_prepared_variant", variantId, "ingredient/state variant must be unique", "data/dishes/components.prototype.json");
    preparedVariantKeys.add(variantId);
    if (!ingredientIds.has(variant?.ingredientId)) add("error", "variant_unknown_ingredient", variantId, variant?.ingredientId, "data/dishes/components.prototype.json");
    if (!safeId(variant?.state)) add("error", "variant_missing_state", variantId, "prepared variant needs a state", "data/dishes/components.prototype.json");
    if (variant?.visualAssetId != null && !assetsById.has(variant.visualAssetId)) add("error", "missing_variant_visual_asset", variantId, variant.visualAssetId, "data/dishes/components.prototype.json");
    if (variant?.techniqueId != null) {
      const technique = techniquesById.get(variant.techniqueId);
      if (!technique) add("error", "variant_unknown_technique", variantId, variant.techniqueId, "data/dishes/components.prototype.json");
      else {
        representedTechniqueTargets.add(`${technique.id}\0${variant.ingredientId}`);
        if (!(technique.allowedIngredientIds ?? []).includes(variant.ingredientId)) add("error", "variant_technique_ingredient_mismatch", variantId, technique.id, "data/dishes/components.prototype.json");
        if (technique.resultState !== variant.state) add("error", "variant_technique_state_mismatch", variantId, `${technique.resultState} != ${variant.state}`, "data/dishes/components.prototype.json");
        if ((technique.visualAssetId ?? null) !== (variant.visualAssetId ?? null)) add("error", "variant_technique_asset_mismatch", variantId, `${technique.visualAssetId ?? "none"} != ${variant.visualAssetId ?? "none"}`, "data/dishes/components.prototype.json");
      }
    }
  }
  for (const broth of components?.broths ?? []) {
    if (!ingredientIds.has(broth?.sourceIngredientId)) add("error", "broth_unknown_source_ingredient", broth?.id, broth?.sourceIngredientId, "data/dishes/components.prototype.json");
    if (broth?.visualAssetId != null && !assetsById.has(broth.visualAssetId)) add("error", "missing_broth_visual_asset", broth?.id, broth.visualAssetId, "data/dishes/components.prototype.json");
    if (broth?.techniqueId != null) {
      const technique = techniquesById.get(broth.techniqueId);
      if (!technique) add("error", "broth_unknown_technique", broth?.id, broth.techniqueId, "data/dishes/components.prototype.json");
      else {
        representedTechniqueTargets.add(`${technique.id}\0${broth.sourceIngredientId}`);
        if (!(technique.allowedIngredientIds ?? []).includes(broth.sourceIngredientId)) add("error", "broth_technique_ingredient_mismatch", broth.id, technique.id, "data/dishes/components.prototype.json");
        if ((technique.visualAssetId ?? null) !== (broth.visualAssetId ?? null)) add("error", "broth_technique_asset_mismatch", broth.id, `${technique.visualAssetId ?? "none"} != ${broth.visualAssetId ?? "none"}`, "data/dishes/components.prototype.json");
      }
    }
  }
  for (const technique of techniqueRows) {
    const targets = Array.isArray(technique?.allowedIngredientIds) ? technique.allowedIngredientIds : [];
    if (technique?.resultState && targets.length === 0) add("error", "technique_has_no_allowed_targets", technique.id, technique.resultState, "data/techniques/catalog.prototype.json");
    for (const ingredientId of targets) {
      if (!representedTechniqueTargets.has(`${technique.id}\0${ingredientId}`)) add("error", "technique_result_not_visualized", technique.id, `${ingredientId}:${technique.resultState ?? "unknown_state"}`, "data/dishes/components.prototype.json");
    }
  }

  const rootPath = await realpath(root);
  for (const [footprintId, footprint] of Object.entries(footprints?.footprints ?? {})) {
    const asset = assetsById.get(footprint?.assetId);
    if (!asset) add("error", "footprint_unknown_asset", footprintId, footprint?.assetId, "data/dishes/ingredient-footprints.prototype.json");
    const source = typeof footprint?.source === "string" ? footprint.source.replaceAll("\\", "/") : "";
    if (!source || path.posix.isAbsolute(source) || source.split("/").includes("..")) {
      add("error", "unsafe_footprint_source", footprintId, source, "data/dishes/ingredient-footprints.prototype.json");
      continue;
    }
    if (asset?.deliverable && !sourceMatchesDeliverable(source, asset.deliverable)) add("error", "footprint_source_asset_mismatch", footprintId, `${source} not under ${asset.deliverable}`, "data/dishes/ingredient-footprints.prototype.json");
    const absolute = path.resolve(rootPath, ...source.split("/"));
    if (!absolute.startsWith(`${rootPath}${path.sep}`)) add("error", "footprint_path_traversal", footprintId, source, "data/dishes/ingredient-footprints.prototype.json");
    else {
      try {
        const resolved = await realpath(absolute);
        if (!resolved.startsWith(`${rootPath}${path.sep}`)) add("error", "footprint_path_traversal", footprintId, source, "data/dishes/ingredient-footprints.prototype.json");
        else if (!(await stat(resolved)).isFile()) add("error", "footprint_source_not_file", footprintId, source, "data/dishes/ingredient-footprints.prototype.json");
      } catch (error) {
        if (error?.code === "ENOENT" || error?.code === "ENOTDIR") add("error", "missing_footprint_source", footprintId, source, "data/dishes/ingredient-footprints.prototype.json");
        else throw error;
      }
    }
    validateFootprintMask(footprint?.mask, footprintId, add);
  }

  for (const vessel of vessels?.vessels ?? []) {
    if (!assetsById.has(vessel?.visualAssetId)) add("error", "missing_vessel_visual_asset", vessel?.id, vessel?.visualAssetId, "data/dishes/vessels.prototype.json");
    if (typeof vessel?.cameraVersion !== "string" || !vessel.cameraVersion.trim()) add("error", "missing_vessel_camera_version", vessel?.id, "vessel cameraVersion must be a non-empty string", "data/dishes/vessels.prototype.json");
    if (!vessel?.canvasSize || ![vessel.canvasSize.width, vessel.canvasSize.height].every((value) => Number.isSafeInteger(value) && value > 0)) add("error", "invalid_vessel_canvas_size", vessel?.id, "vessel canvasSize must contain positive integer pixel dimensions", "data/dishes/vessels.prototype.json");
    if (!vessel?.anchor || ![vessel.anchor.x, vessel.anchor.y].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) add("error", "invalid_vessel_anchor", vessel?.id, "vessel anchor must be normalized x/y", "data/dishes/vessels.prototype.json");
    if (!vessel?.imageBounds || ![vessel.imageBounds.left, vessel.imageBounds.top, vessel.imageBounds.right, vessel.imageBounds.bottom].every(Number.isFinite) || vessel.imageBounds.left < 0 || vessel.imageBounds.top < 0 || vessel.imageBounds.right > 1 || vessel.imageBounds.bottom > 1 || vessel.imageBounds.right <= vessel.imageBounds.left || vessel.imageBounds.bottom <= vessel.imageBounds.top) add("error", "invalid_vessel_image_bounds", vessel?.id, "vessel imageBounds must be ordered normalized bounds", "data/dishes/vessels.prototype.json");
    validateNormalizedShape(vessel?.placementArea, vessel?.id, "placement_area", add);
    validateNormalizedShape(vessel?.placementMask, vessel?.id, "placement", add);
    validateNormalizedShape(vessel?.liquidSurfaceMask, vessel?.id, "liquid_surface", add);
    if (vessel?.brothSurfaceBaseOpacity != null && (!Number.isFinite(vessel.brothSurfaceBaseOpacity) || vessel.brothSurfaceBaseOpacity < 0 || vessel.brothSurfaceBaseOpacity > 1)) {
      add("error", "invalid_vessel_broth_surface_base_opacity", vessel?.id, "brothSurfaceBaseOpacity must be in the 0..1 range", "data/dishes/vessels.prototype.json");
    }
    if (vessel?.frontOcclusionMaskAssetId != null && !assetsById.has(vessel.frontOcclusionMaskAssetId)) add("error", "missing_front_occlusion_mask_asset", vessel?.id, vessel.frontOcclusionMaskAssetId, "data/dishes/vessels.prototype.json");
    else if (vessel?.frontOcclusionMaskAssetId == null) add("warning", "front_occlusion_mask_not_assigned", vessel?.id, "vessel uses no separately registered front-rim occlusion mask", "data/dishes/vessels.prototype.json");
  }

  const regionRows = Array.isArray(regions?.regions) ? regions.regions : [];
  const mapAsset = assetsById.get("MAP002");
  if (!mapAsset) add("error", "missing_map_geometry_asset", "MAP002", "canonical MAP002 asset is not declared", "data/assets/asset-manifest.json");
  else if (mapAsset.deliverable !== "assets/maps/map002.svg") add("error", "map_geometry_asset_path_mismatch", "MAP002", String(mapAsset.deliverable), "data/assets/asset-manifest.json");
  const viewBox = /<svg\b[^>]*\bviewBox=["']\s*([\d.+-]+)[ ,]+([\d.+-]+)[ ,]+([\d.+-]+)[ ,]+([\d.+-]+)\s*["']/i.exec(String(mapSvg ?? ""));
  if (!viewBox || ![1, 2, 3, 4].every((index) => Number.isFinite(Number(viewBox[index]))) || Number(viewBox[3]) <= 0 || Number(viewBox[4]) <= 0) add("error", "invalid_map_geometry_viewbox", "MAP002", "base selection SVG requires a finite positive viewBox", "assets/maps/map002.svg");
  const svgAreas = new Set([...String(mapSvg ?? "").matchAll(/<g\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/g>/g)].filter((match) => /<path\b[^>]*\bd=["'][^"']+/.test(match[2])).map((match) => match[1]));
  if (!svgAreas.size) add("error", "map_selection_geometry_missing", "MAP002", "base SVG contains no selectable path groups", "assets/maps/map002.svg");
  const regionIds = new Set();
  for (const region of regionRows) {
    if (!safeId(region?.id) || regionIds.has(region.id)) add("error", "invalid_or_duplicate_region_id", region?.id, "region IDs must be non-empty and unique", "data/regions/story-regions.json");
    else regionIds.add(region.id);
    if (!safeId(region?.mapArea) || !svgAreas.has(region.mapArea)) add("error", "region_map_area_missing", region?.id, region?.mapArea, "assets/maps/map002.svg");
  }
  if (regionRows.length !== 5) add("error", "five_region_count_mismatch", "MAP002", `expected 5 region bindings, found ${regionRows.length}`, "data/regions/story-regions.json");

  const sorted = findings.sort((a, b) => compare(a.severity, b.severity) || compare(a.id ?? "", b.id ?? "") || compare(a.code, b.code));
  return { ok: sorted.every((finding) => finding.severity !== "error"), summary: { errors: sorted.filter((finding) => finding.severity === "error").length, warnings: sorted.filter((finding) => finding.severity === "warning").length }, findings: sorted };
}

function sourceMatchesDeliverable(source, deliverable) {
  const declared = String(deliverable).replaceAll("\\", "/").replace(/\/$/, "");
  return source === declared || source.startsWith(`${declared}/`);
}

function validateFootprintMask(mask, id, add) {
  if (!mask || !Number.isSafeInteger(mask.width) || !Number.isSafeInteger(mask.height) || mask.width < 1 || mask.height < 1 || !Array.isArray(mask.rows) || mask.rows.length !== mask.height || mask.rows.some((row) => typeof row !== "string" || row.length !== mask.width || /[^01]/.test(row))) {
    add("error", "invalid_footprint_mask", id, "mask rows must be a width×height bitmap of 0/1 characters", "data/dishes/ingredient-footprints.prototype.json");
  }
}

function validateNormalizedShape(mask, id, kind, add) {
  if (!mask || mask.kind !== "ellipse" || !mask.center || !mask.radii || ![mask.center.x, mask.center.y, mask.radii.x, mask.radii.y].every(Number.isFinite) || mask.radii.x <= 0 || mask.radii.y <= 0) {
    add("error", "invalid_vessel_mask_geometry", id, `${kind} mask must be an ellipse with finite center and positive radii`, "data/dishes/vessels.prototype.json");
  }
}

async function runCli(argv) {
  if (argv.length) throw new Error("assets:links-check does not accept arguments");
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const read = async (file) => JSON.parse(await readFile(path.join(root, file), "utf8"));
  const [assets, ingredients, techniques, components, footprints, vessels, regions, mapSvg] = await Promise.all([
    read("data/assets/asset-manifest.json"), read("data/ingredients/catalog.prototype.json"),
    read("data/techniques/catalog.prototype.json"), read("data/dishes/components.prototype.json"),
    read("data/dishes/ingredient-footprints.prototype.json"), read("data/dishes/vessels.prototype.json"),
    read("data/regions/story-regions.json"), readFile(path.join(root, "assets/maps/map002.svg"), "utf8"),
  ]);
  const result = await validateCookingAssetLinks({ root, assets, ingredients, techniques, components, footprints, vessels, regions, mapSvg });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runCli(process.argv.slice(2)).catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 2;
});
