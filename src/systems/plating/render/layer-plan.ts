/** Renderer-independent ordering contract for a composed dish preview. */
export type PlatingLayerGroup =
  | "bowl_back_interior"
  | "soup_surface"
  | "noodles"
  | "ingredient"
  | "sauce_oil_garnish"
  | "bowl_front_rim"
  | "steam_dish_top_effect"
  | "transform_gizmo";

export interface PlatingRenderItem {
  /** Stable asset-manifest identifier; display names and file paths are not accepted here. */
  assetId: string;
  /** Optional stable instance key when a group contains multiple independent visuals. */
  instanceId?: string;
}

export interface PlatingIngredientRenderItem extends PlatingRenderItem {
  /** Fixed recipe topping slot, in the inclusive range 0..11. */
  slotId: number;
  /** Normalized dish-local placement y; ascending y is drawn first. */
  y: number;
}

export interface PlatingRenderPlanInput {
  bowlBackInterior: PlatingRenderItem;
  soupSurface?: PlatingRenderItem | null;
  noodles?: PlatingRenderItem | null;
  ingredients: readonly PlatingIngredientRenderItem[];
  saucesOilsSmallGarnish?: readonly PlatingRenderItem[];
  bowlFrontRim?: PlatingRenderItem | null;
  steamDishTopEffects?: readonly PlatingRenderItem[];
  selectedSlotId?: number | null;
  /** Gizmos are included only when a valid ingredient slot is selected. */
  selectedGizmos?: readonly PlatingRenderItem[];
}

export interface PlatingRenderPlanEntry extends PlatingRenderItem {
  layerGroup: PlatingLayerGroup;
  /** Zero-based stable order within the complete plan. */
  order: number;
  slotId?: number;
  y?: number;
}

/**
 * Produces a stable scene-graph ordering without loading assets, drawing, or mutating game state.
 * Ingredients use normalized y ascending, then slotId ascending; this deterministic tie-break
 * resolves equal-depth cases without inventing a separate visual priority.
 */
export function buildPlatingRenderPlan(input: PlatingRenderPlanInput): PlatingRenderPlanEntry[] {
  if (!input || typeof input !== "object") throw new Error("invalid_plating_render_plan_input");
  if (!Array.isArray(input.ingredients) || input.ingredients.length > 12) throw new Error("invalid_plating_render_ingredients");

  const entries: Omit<PlatingRenderPlanEntry, "order">[] = [];
  append(entries, "bowl_back_interior", input.bowlBackInterior);
  appendOptional(entries, "soup_surface", input.soupSurface);
  appendOptional(entries, "noodles", input.noodles);

  const slotIds = new Set<number>();
  const ingredients = input.ingredients.map((item) => {
    validateAssetItem(item);
    if (!Number.isInteger(item.slotId) || item.slotId < 0 || item.slotId >= 12 || slotIds.has(item.slotId)) {
      throw new Error("invalid_plating_render_slot_id");
    }
    if (!Number.isFinite(item.y) || item.y < 0 || item.y > 1) throw new Error("invalid_plating_render_y");
    slotIds.add(item.slotId);
    return item;
  }).sort((a, b) => a.y - b.y || a.slotId - b.slotId);
  for (const item of ingredients) entries.push({ ...item, layerGroup: "ingredient" });

  appendMany(entries, "sauce_oil_garnish", input.saucesOilsSmallGarnish ?? []);
  appendOptional(entries, "bowl_front_rim", input.bowlFrontRim);
  appendMany(entries, "steam_dish_top_effect", input.steamDishTopEffects ?? []);

  if (input.selectedSlotId !== undefined && input.selectedSlotId !== null) {
    if (!Number.isInteger(input.selectedSlotId) || input.selectedSlotId < 0 || input.selectedSlotId >= 12) {
      throw new Error("invalid_selected_plating_slot_id");
    }
    if (slotIds.has(input.selectedSlotId) && input.selectedGizmos !== undefined) {
      if (!Array.isArray(input.selectedGizmos)) throw new Error("invalid_selected_plating_gizmos");
      for (const item of input.selectedGizmos) {
        validateAssetItem(item);
        entries.push({ ...item, layerGroup: "transform_gizmo", slotId: input.selectedSlotId });
      }
    }
  }

  return entries.map((entry, order) => ({ ...entry, order }));
}

function appendOptional(
  entries: Omit<PlatingRenderPlanEntry, "order">[],
  layerGroup: PlatingLayerGroup,
  item: PlatingRenderItem | null | undefined,
): void {
  if (item != null) append(entries, layerGroup, item);
}

function appendMany(
  entries: Omit<PlatingRenderPlanEntry, "order">[],
  layerGroup: PlatingLayerGroup,
  items: readonly PlatingRenderItem[],
): void {
  if (!Array.isArray(items)) throw new Error("invalid_plating_render_group");
  for (const item of items) append(entries, layerGroup, item);
}

function append(
  entries: Omit<PlatingRenderPlanEntry, "order">[],
  layerGroup: PlatingLayerGroup,
  item: PlatingRenderItem,
): void {
  validateAssetItem(item);
  entries.push({ ...item, layerGroup });
}

function validateAssetItem(item: PlatingRenderItem): void {
  if (!item || typeof item !== "object" || typeof item.assetId !== "string" || item.assetId.trim().length === 0) {
    throw new Error("plating_render_asset_id_required");
  }
  if (item.instanceId !== undefined && (typeof item.instanceId !== "string" || item.instanceId.trim().length === 0)) {
    throw new Error("invalid_plating_render_instance_id");
  }
}
