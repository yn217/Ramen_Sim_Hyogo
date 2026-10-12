import { containsMaskedSpritePoint, type NormalizedSpriteFootprint } from "../geometry/normalized-mask.js";
import type { Point2 } from "../geometry/ellipse-mask.js";
import type { PlatingRenderPlanEntry } from "./layer-plan.js";

export interface PlatingTransform {
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  locked: boolean;
}

export interface ProjectedSpriteBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PlatingDrawCommand {
  assetId: string;
  layerGroup: PlatingRenderPlanEntry["layerGroup"];
  order: number;
  slotId?: number;
  transform?: PlatingTransform;
  bounds?: ProjectedSpriteBounds;
  selected: boolean;
  pointerTarget: boolean;
  draggable: boolean;
}

/** Adds render-only transforms and alpha-tight bounds to an immutable asset ordering plan. */
export function projectPlatingRenderPlan(
  plan: readonly PlatingRenderPlanEntry[],
  placements: Readonly<Record<number, PlatingTransform>>,
  footprints: Readonly<Record<string, NormalizedSpriteFootprint>>,
  selectedSlotId: number | null = null,
): PlatingDrawCommand[] {
  if (!Array.isArray(plan) || !placements || typeof placements !== "object" || !footprints || typeof footprints !== "object") {
    throw new Error("invalid_plating_projection_input");
  }
  if (selectedSlotId !== null && (!Number.isInteger(selectedSlotId) || selectedSlotId < 0 || selectedSlotId >= 12)) {
    throw new Error("invalid_selected_plating_slot_id");
  }
  const seenSlots = new Set<number>();
  return plan.map((entry, index) => {
    if (!entry || typeof entry.assetId !== "string" || !entry.assetId.trim() || !Number.isInteger(entry.order) || entry.order !== index) {
      throw new Error("invalid_plating_render_plan_order");
    }
    if (entry.layerGroup === "transform_gizmo") {
      if (!Number.isInteger(entry.slotId) || entry.slotId! < 0 || entry.slotId! >= 12 || !seenSlots.has(entry.slotId!)) {
        throw new Error("unbound_plating_transform_gizmo");
      }
      return {
        assetId: entry.assetId, layerGroup: entry.layerGroup, order: entry.order, slotId: entry.slotId,
        selected: true, pointerTarget: true, draggable: true,
      };
    }
    if (entry.layerGroup !== "ingredient") {
      return { assetId: entry.assetId, layerGroup: entry.layerGroup, order: entry.order, selected: false, pointerTarget: false, draggable: false };
    }
    if (!Number.isInteger(entry.slotId) || entry.slotId! < 0 || entry.slotId! >= 12 || seenSlots.has(entry.slotId!)) {
      throw new Error("invalid_plating_projection_slot");
    }
    const slotId = entry.slotId!;
    seenSlots.add(slotId);
    const transform = placements[slotId];
    const footprint = footprints[entry.assetId];
    if (!transform || !footprint || ![transform.x, transform.y, transform.rotationDeg, transform.scale].every(Number.isFinite) ||
        transform.x < 0 || transform.x > 1 || transform.y < 0 || transform.y > 1 || transform.scale <= 0 || typeof transform.locked !== "boolean") {
      throw new Error(`missing_or_invalid_plating_projection_data:${slotId}`);
    }
    if (entry.y !== transform.y) throw new Error(`stale_plating_render_plan:${slotId}`);
    const bounds = occupiedSpriteBounds(transform, footprint);
    return {
      assetId: entry.assetId,
      layerGroup: entry.layerGroup,
      order: entry.order,
      slotId,
      transform: { ...transform },
      bounds,
      selected: selectedSlotId === slotId,
      pointerTarget: true,
      draggable: !transform.locked,
    };
  });
}

/** Tests topmost ingredient first; transparent pixels in front items fall through to behind items. */
export function pickPlatingIngredient(
  point: Point2,
  commands: readonly PlatingDrawCommand[],
  footprints: Readonly<Record<string, NormalizedSpriteFootprint>>,
): number | null {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Array.isArray(commands)) throw new Error("invalid_plating_pick_input");
  for (let index = commands.length - 1; index >= 0; index -= 1) {
    const command = commands[index]!;
    if (command.layerGroup !== "ingredient" || !command.pointerTarget || command.slotId === undefined || !command.transform) continue;
    const footprint = footprints[command.assetId];
    if (!footprint) throw new Error(`missing_plating_hit_mask:${command.assetId}`);
    if (containsMaskedSpritePoint(point, command.transform, footprint)) return command.slotId;
  }
  return null;
}

function occupiedSpriteBounds(transform: PlatingTransform, footprint: NormalizedSpriteFootprint): ProjectedSpriteBounds {
  const { mask, width, height } = footprint;
  const anchorX = footprint.anchorX ?? 0.5;
  const anchorY = footprint.anchorY ?? 0.5;
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0 ||
      ![anchorX, anchorY].every(Number.isFinite) || anchorX < 0 || anchorX > 1 || anchorY < 0 || anchorY > 1 ||
      !Number.isSafeInteger(mask?.width) || mask.width <= 0 || !Number.isSafeInteger(mask?.height) || mask.height <= 0 ||
      !Array.isArray(mask.rows) || mask.rows.length !== mask.height || mask.rows.some((row) => typeof row !== "string" || row.length !== mask.width || /[^01]/.test(row))) {
    throw new Error("invalid_plating_projection_footprint");
  }
  let minMaskX = mask.width;
  let minMaskY = mask.height;
  let maxMaskX = -1;
  let maxMaskY = -1;
  for (let y = 0; y < mask.height; y += 1) {
    for (let x = 0; x < mask.width; x += 1) {
      if (mask.rows[y]![x] !== "1") continue;
      minMaskX = Math.min(minMaskX, x);
      minMaskY = Math.min(minMaskY, y);
      maxMaskX = Math.max(maxMaskX, x);
      maxMaskY = Math.max(maxMaskY, y);
    }
  }
  if (maxMaskX < 0) throw new Error("empty_occupied_bitmap_mask");
  const u0 = minMaskX / mask.width;
  const u1 = (maxMaskX + 1) / mask.width;
  const v0 = minMaskY / mask.height;
  const v1 = (maxMaskY + 1) / mask.height;
  const radians = transform.rotationDeg * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const corners = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].map(([u, v]) => {
    const dx = (u! - anchorX) * width * transform.scale;
    const dy = (v! - anchorY) * height * transform.scale;
    return { x: transform.x + cos * dx - sin * dy, y: transform.y + sin * dx + cos * dy };
  });
  return {
    left: Math.min(...corners.map((point) => point.x)),
    top: Math.min(...corners.map((point) => point.y)),
    right: Math.max(...corners.map((point) => point.x)),
    bottom: Math.max(...corners.map((point) => point.y)),
  };
}
