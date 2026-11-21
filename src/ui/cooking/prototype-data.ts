import ingredientSource from "../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../../data/recipes/examples.prototype.json" with { type: "json" };
import vesselSource from "../../../data/dishes/vessels.prototype.json" with { type: "json" };
import arrangementSource from "../../../data/dishes/auto-layouts.prototype.json" with { type: "json" };
import ingredientSeeds from "../../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules, type RecipeStyle } from "../../systems/cooking/prototype/index.js";
import type { EllipseMask } from "../../systems/plating/geometry/ellipse-mask.js";
import type { VesselSurfaceRegion } from "./multi-surface-vessel.js";
import { loadArrangementTemplateCatalog } from "../../systems/plating/auto/template-catalog.js";
import { addMaskDerivedRamenLayouts } from "../../systems/plating/auto/vessel-ring-layouts.js";
import { buildIngredientAvailabilityCatalog } from "../../systems/ingredients/ingredient-availability.js";
import { buildFreeIngredientCatalog } from "../../systems/cooking/prototype/free-ingredient-catalog.js";
export { prototypeArrangementFootprints, prototypeFootprintCatalog, prototypePlatingFootprintFor } from "../../systems/plating/geometry/prototype-footprints.js";

export const prototypeCatalog = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
export const prototypeRules = rulesSource as PrototypeRules;
export const prototypeRecipes = recipeSource.recipes.map((recipe) => ({
  ...recipe,
  slots: [...recipe.slots],
})) as PrototypeRecipe[];
// A selectable style fixture reuses an existing recipe's sourced quantities and ingredients;
// only its service form and compatible dual-bowl vessel differ.
const tsukemenBase = prototypeRecipes.find((recipe) => recipe.id === "recipe.prototype.clear_chicken")!;
prototypeRecipes.push({
  ...structuredClone(tsukemenBase),
  id: "recipe.prototype.tsukemen_trial",
  style: "tsukemen",
  vesselId: "vessel.tsukemen_set",
  nameKey: "proto.recipe.tsukemen_trial",
  notesJa: "既存の試作値を使ったつけ麺形式の表示・操作確認用レシピ。",
} as PrototypeRecipe);
export const prototypeRecipeDocument = recipeSource;
export const prototypeIngredientSeeds = ingredientSeeds.items;
/** All named items for palette/inspection UI, without treating narrative-only seeds as cookable data. */
export const prototypeIngredientAvailability = buildIngredientAvailabilityCatalog(prototypeIngredientSeeds, prototypeCatalog.ingredients);
/** Free-mode palette source: all names are present; only mastered numeric records are cookable. */
export const prototypeFreeIngredientCatalog = buildFreeIngredientCatalog(prototypeIngredientSeeds, prototypeCatalog);
export interface PrototypeVessel {
  id: string;
  nameJa: string;
  visualAssetId: string;
  cameraVersion: string;
  canvasSize: { width: number; height: number };
  anchor: { x: number; y: number };
  imageBounds: { left: number; top: number; right: number; bottom: number };
  allowedStyles: RecipeStyle[];
  placementArea: { kind: "ellipse"; center: { x: number; y: number }; radii: { x: number; y: number } };
  placementMask: { kind: "ellipse"; center: { x: number; y: number }; radii: { x: number; y: number } };
  liquidSurfaceMask: { kind: "ellipse"; center: { x: number; y: number }; radii: { x: number; y: number } };
  /** Optional per-vessel opacity for the tinted liquid body beneath broth art (0..1). */
  brothSurfaceBaseOpacity?: number;
  /** Optional independent content planes for divided platters and multi-bowl sets. */
  surfaceRegions?: VesselSurfaceRegion[];
  /** Optional transparent service surface rendered behind the main vessel. */
  underlayAssetId?: string;
  /** Underlay square-canvas size relative to the fitted main-vessel width. */
  underlayScale?: number;
  /** Optional underlay center offset in main-vessel-width units. */
  underlayOffset?: { x: number; y: number };
  /** Render a side accessory above the vessel body instead of underneath it. */
  underlayAboveVessel?: boolean;
  frontOcclusionMaskAssetId?: string;
  /** Vessel-specific curved front edge in normalized canvas coordinates, used when an image mask hides too much food. */
  frontOcclusionMaskPath?: {
    start: { x: number; y: number };
    curves: { control: { x: number; y: number }; end: { x: number; y: number } }[];
  };
}

export const prototypeVessels = vesselSource.vessels as PrototypeVessel[];
export const prototypeVessel = prototypeVessels[0]!;
export function prototypeVesselForId(vesselId: string): PrototypeVessel | undefined {
  return prototypeVessels.find((vessel) => vessel.id === vesselId);
}
export const prototypeVesselMask: EllipseMask = {
  center: prototypeVessel.placementMask.center,
  radii: prototypeVessel.placementMask.radii,
};
const loadedPrototypeArrangementCatalog = loadArrangementTemplateCatalog(arrangementSource, {
  ...Object.fromEntries(prototypeVessels.map((vessel) => [vessel.id, vessel.placementMask])),
});
export const prototypeArrangementCatalog = addMaskDerivedRamenLayouts(loadedPrototypeArrangementCatalog,
  prototypeVessels.map((vessel) => {
    const toppingRegion = vessel.surfaceRegions?.find((region) => region.role === "toppings");
    return {
      id: vessel.id,
      allowedStyles: vessel.allowedStyles,
      placementMask: vessel.placementMask,
      // Only a separate toppings region makes a vessel multi-surface; a broth-only region (ivory bowl) keeps ring layouts.
      hasIndependentToppingSurface: vessel.surfaceRegions?.some((region) => region.role === "toppings") ?? false,
      ...(toppingRegion ? { toppingSurfaceMask: { center: toppingRegion.area.center, radii: toppingRegion.area.radii } } : {}),
    };
  }),
);

// The browser slice is a content preview, so its three fixture recipes are explicitly unlocked.
export const prototypeUnlockedEvents = new Set([
  "PRO001", "PRO002", "AW001", "AW002", "HA001",
]);

export const prototypeFreeUnlockedEvents = new Set([
  ...prototypeCatalog.ingredients.map((item) => item.unlockEventId),
  ...prototypeCatalog.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
]);

export const prototypeStartingInventory = {
  "ingredient.chicken_bones": 300,
  "ingredient.noodles": 360,
  "ingredient.scallion": 40,
  "ingredient.onion": 60,
  "ingredient.octopus": 30,
  "ingredient.salt": 2,
};

const recipeNameKeys: Readonly<Record<string, string>> = {
  "recipe.prototype.clear_chicken": "proto.recipe.clear_chicken",
  "recipe.prototype.roasted_onion": "proto.recipe.roasted_onion",
  "recipe.prototype.sea_breeze": "proto.recipe.sea_breeze",
  "recipe.prototype.tsukemen_trial": "proto.recipe.tsukemen_trial",
};

export function getRecipeNameKey(recipeId: string): string {
  return recipeNameKeys[recipeId] ?? recipeId;
}
