import footprintSource from "../../../../data/dishes/ingredient-footprints.prototype.json" with { type: "json" };
import vesselSource from "../../../../data/dishes/vessels.prototype.json" with { type: "json" };
import type { RecipeSlot } from "../../cooking/prototype/index.js";
import type { NormalizedPlatingMask } from "./normalized-mask.js";
import type { PlatingFootprint } from "./arrangement-geometry.js";
import { loadPrototypeFootprintCatalog, toPrototypePlatingFootprints } from "./prototype-footprint-catalog.js";

export const prototypeFootprintCatalog = loadPrototypeFootprintCatalog(footprintSource);
export const prototypeArrangementFootprints = toPrototypePlatingFootprints(prototypeFootprintCatalog);
const prototypeVesselMasks = Object.fromEntries(vesselSource.vessels.map((vessel) => [
  vessel.id,
  vessel.placementMask as NormalizedPlatingMask,
]));
const vesselToppingScales = Object.fromEntries(vesselSource.vessels.map((vessel) => [
  vessel.id,
  vessel.surfaceRegions?.find((region) => region.role === "toppings")?.renderScale ?? 1,
]));

/** Returns arrangement footprints at the same per-vessel render scale used by Pixi and drag validation. */
export function prototypeArrangementFootprintsFor(vesselId: string): Readonly<Record<string, PlatingFootprint>> {
  const renderScale = vesselToppingScales[vesselId] ?? 1;
  if (!Number.isFinite(renderScale) || renderScale <= 0) throw new Error("invalid_vessel_topping_render_scale");
  if (renderScale === 1) return prototypeArrangementFootprints;
  return Object.fromEntries(Object.entries(prototypeArrangementFootprints).map(([key, footprint]) => [key, {
    ...footprint,
    width: footprint.width * renderScale,
    height: footprint.height * renderScale,
  }]));
}

/** Resolves the footprint for the rendered asset before falling back to its ingredient variant. */
export function prototypePlatingFootprintFor(slot: Pick<RecipeSlot, "ingredientId" | "variantState" | "visualAssetId">, vesselId?: string): PlatingFootprint {
  const assetFootprintKey = slot.visualAssetId ? `asset.${slot.visualAssetId}` : "";
  const variantFootprintKey = `${slot.ingredientId}:${slot.variantState}`;
  const assetFootprint = assetFootprintKey && Object.hasOwn(prototypeArrangementFootprints, assetFootprintKey)
    ? prototypeArrangementFootprints[assetFootprintKey]
    : undefined;
  const footprint = assetFootprint
    ?? (Object.hasOwn(prototypeArrangementFootprints, variantFootprintKey) ? prototypeArrangementFootprints[variantFootprintKey] : undefined)
    ?? (Object.hasOwn(prototypeArrangementFootprints, slot.ingredientId) ? prototypeArrangementFootprints[slot.ingredientId] : undefined)
    ?? {
      width: prototypeFootprintCatalog.prototypeRenderBounds.width,
      height: prototypeFootprintCatalog.prototypeRenderBounds.height,
      mask: { width: 1, height: 1, rows: ["1"] },
    };
  const renderScale = vesselId ? vesselToppingScales[vesselId] ?? 1 : 1;
  return renderScale === 1 ? footprint : { ...footprint, width: footprint.width * renderScale, height: footprint.height * renderScale };
}

export function prototypeVesselMaskFor(vesselId: string): NormalizedPlatingMask | undefined {
  return prototypeVesselMasks[vesselId];
}
