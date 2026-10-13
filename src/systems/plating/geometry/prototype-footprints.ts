import footprintSource from "../../../../data/dishes/ingredient-footprints.prototype.json" with { type: "json" };
import type { RecipeSlot } from "../../cooking/prototype/index.js";
import type { PlatingFootprint } from "./arrangement-geometry.js";
import { loadPrototypeFootprintCatalog, toPrototypePlatingFootprints } from "./prototype-footprint-catalog.js";

export const prototypeFootprintCatalog = loadPrototypeFootprintCatalog(footprintSource);
export const prototypeArrangementFootprints = toPrototypePlatingFootprints(prototypeFootprintCatalog);

/** Resolves the same variant-aware bounds used by the Pixi renderer and geometry checks. */
export function prototypePlatingFootprintFor(slot: Pick<RecipeSlot, "ingredientId" | "variantState">): PlatingFootprint {
  return prototypeArrangementFootprints[`${slot.ingredientId}:${slot.variantState}`]
    ?? prototypeArrangementFootprints[slot.ingredientId]
    ?? {
      width: prototypeFootprintCatalog.prototypeRenderBounds.width,
      height: prototypeFootprintCatalog.prototypeRenderBounds.height,
      mask: { width: 1, height: 1, rows: ["1"] },
    };
}
