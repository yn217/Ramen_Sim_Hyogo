import type { PrototypeRecipe, RecipeSlot } from "../../cooking/prototype/index.js";
import type { AutoArrangeScore } from "../auto/auto-arrange.js";
import { validateOccupiedBitmapMask } from "./alpha-occupancy-mask.js";
import { createNormalizedMaskPointTester, type NormalizedPlatingMask, type NormalizedSpriteFootprint } from "./normalized-mask.js";

const MAX_ARRANGEMENT_SAMPLE_CELLS = 16_777_216;

/** Rendered width/height are in normalized vessel coordinates at scale 1. */
export type PlatingFootprint = NormalizedSpriteFootprint;

export interface ArrangementGeometry {
  resolution: number;
  outsideVesselCells: number;
  overlapCells: number;
  pairOverlaps: Readonly<Record<string, number>>;
}

export interface ArrangementGeometryWeights {
  overlap: number;
  outsideVessel: number;
  /** Explicit slot-pair exemptions resolved by the caller from asset overlap policy. */
  permittedOverlapPairs?: readonly string[];
}

function footprintForSlot(
  footprints: Readonly<Record<string, PlatingFootprint>>,
  slot: Pick<RecipeSlot, "ingredientId" | "variantState" | "visualAssetId">,
): PlatingFootprint | undefined {
  const assetFootprint = slot.visualAssetId ? footprints[`asset.${slot.visualAssetId}`] : undefined;
  return assetFootprint ?? footprints[`${slot.ingredientId}:${slot.variantState}`] ?? footprints[slot.ingredientId];
}

/**
 * Builds an exact occupied-cell containment check for pointer placement.
 * Unlike anchor-only checks, this rejects a sprite whose visible alpha extends
 * beyond the vessel. Each occupied alpha cell is treated as a filled rectangle;
 * checking its transformed corners is exact for convex masks such as the bowl
 * ellipse and conservative for raster masks.
 */
export function createFootprintContainmentTester(
  footprint: PlatingFootprint,
  vesselMask: NormalizedPlatingMask,
): (placement: RecipeSlot["placement"]) => boolean {
  if (!footprint || ![footprint.width, footprint.height].every(Number.isFinite) || footprint.width <= 0 || footprint.height <= 0) {
    throw new Error("invalid_arrangement_footprint");
  }
  const anchorX = footprint.anchorX ?? 0.5;
  const anchorY = footprint.anchorY ?? 0.5;
  if (![anchorX, anchorY].every(Number.isFinite) || anchorX < 0 || anchorX > 1 || anchorY < 0 || anchorY > 1) {
    throw new Error("invalid_arrangement_anchor");
  }
  const mask = validateOccupiedBitmapMask(footprint.mask);
  const isInsideVessel = createNormalizedMaskPointTester(vesselMask);

  return (placement) => {
    if (!placement || ![placement.x, placement.y, placement.rotationDeg, placement.scale].every(Number.isFinite) || placement.scale <= 0) return false;
    const radians = -placement.rotationDeg * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    for (let y = 0; y < mask.height; y += 1) {
      for (let x = 0; x < mask.width; x += 1) {
        if (mask.rows[y]![x] !== "1") continue;
        const left = (x / mask.width - anchorX) * footprint.width * placement.scale;
        const right = ((x + 1) / mask.width - anchorX) * footprint.width * placement.scale;
        const top = (y / mask.height - anchorY) * footprint.height * placement.scale;
        const bottom = ((y + 1) / mask.height - anchorY) * footprint.height * placement.scale;
        for (const [localX, localY] of [[left, top], [right, top], [left, bottom], [right, bottom]] as const) {
          const worldX = placement.x + cos * localX + sin * localY;
          const worldY = placement.y - sin * localX + cos * localY;
          if (!isInsideVessel(worldX, worldY)) return false;
        }
      }
    }
    return true;
  };
}

export interface ArrangementGeometryScoreOptions {
  footprints: Readonly<Record<string, PlatingFootprint>>;
  vesselMask: NormalizedPlatingMask;
  resolution: number;
  weights: ArrangementGeometryWeights;
}

/**
 * Samples transformed occupied pixels on a caller-selected vessel-space grid.
 * This reports geometry only; it does not decide acceptable overlaps or score weights.
 */
export function measureArrangementGeometry(
  slots: readonly (RecipeSlot | null)[],
  placements: Readonly<Record<number, RecipeSlot["placement"]>>,
  footprints: Readonly<Record<string, PlatingFootprint>>,
  vesselMask: NormalizedPlatingMask,
  resolution: number,
): ArrangementGeometry {
  if (slots.length !== 12 || !Number.isSafeInteger(resolution) || resolution < 1 || resolution > 512) throw new Error("invalid_arrangement_geometry_options");

  const occupiedBySlot = new Map<number, Set<string>>();
  const outside = new Set<string>();
  const isInsideVessel = createNormalizedMaskPointTester(vesselMask);
  let sampledCells = 0;
  for (const slot of slots) {
    if (!slot) continue;
    const placement = placements[slot.slotId];
    const footprint = footprintForSlot(footprints, slot);
    if (!placement || !footprint || ![placement.x, placement.y, placement.rotationDeg, placement.scale, footprint.width, footprint.height].every(Number.isFinite) ||
      placement.scale <= 0 || footprint.width <= 0 || footprint.height <= 0) throw new Error(`invalid_arrangement_footprint:${slot.slotId}`);
    const anchorX = footprint.anchorX ?? 0.5;
    const anchorY = footprint.anchorY ?? 0.5;
    if (![anchorX, anchorY].every(Number.isFinite) || anchorX < 0 || anchorX > 1 || anchorY < 0 || anchorY > 1) throw new Error(`invalid_arrangement_anchor:${slot.slotId}`);
    const mask = validateOccupiedBitmapMask(footprint.mask);
    const radians = -placement.rotationDeg * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const bounds = [
      [(0 - anchorX) * footprint.width * placement.scale, (0 - anchorY) * footprint.height * placement.scale],
      [(1 - anchorX) * footprint.width * placement.scale, (0 - anchorY) * footprint.height * placement.scale],
      [(0 - anchorX) * footprint.width * placement.scale, (1 - anchorY) * footprint.height * placement.scale],
      [(1 - anchorX) * footprint.width * placement.scale, (1 - anchorY) * footprint.height * placement.scale],
    ].map(([localX, localY]) => ({
      x: cos * localX! + sin * localY!,
      y: -sin * localX! + cos * localY!,
    }));
    const minX = Math.floor((placement.x + Math.min(...bounds.map((point) => point.x))) * resolution);
    const maxX = Math.ceil((placement.x + Math.max(...bounds.map((point) => point.x))) * resolution) - 1;
    const minY = Math.floor((placement.y + Math.min(...bounds.map((point) => point.y))) * resolution);
    const maxY = Math.ceil((placement.y + Math.max(...bounds.map((point) => point.y))) * resolution) - 1;
    const sampleWidth = maxX - minX + 1;
    const sampleHeight = maxY - minY + 1;
    const itemSamples = sampleWidth * sampleHeight;
    if (![minX, maxX, minY, maxY, itemSamples].every(Number.isSafeInteger) || itemSamples <= 0 || sampledCells + itemSamples > MAX_ARRANGEMENT_SAMPLE_CELLS) {
      throw new Error("arrangement_sampling_limit_exceeded");
    }
    sampledCells += itemSamples;
    const itemCells = new Set<string>();
    for (let y = minY; y <= maxY; y += 1) {
      const worldY = (y + 0.5) / resolution;
      for (let x = minX; x <= maxX; x += 1) {
        const worldX = (x + 0.5) / resolution;
        const dx = worldX - placement.x;
        const dy = worldY - placement.y;
        const localX = (cos * dx - sin * dy) / (footprint.width * placement.scale) + anchorX;
        const localY = (sin * dx + cos * dy) / (footprint.height * placement.scale) + anchorY;
        if (localX < 0 || localX >= 1 || localY < 0 || localY >= 1) continue;
        const maskX = Math.floor(localX * mask.width);
        const maskY = Math.floor(localY * mask.height);
        if (mask.rows[maskY]![maskX] !== "1") continue;
        const cell = `${x},${y}`;
        itemCells.add(cell);
        if (!isInsideVessel(worldX, worldY)) outside.add(cell);
      }
    }
    occupiedBySlot.set(slot.slotId, itemCells);
  }

  const pairOverlaps: Record<string, number> = {};
  const slotIds = [...occupiedBySlot.keys()].sort((a, b) => a - b);
  for (let left = 0; left < slotIds.length; left += 1) {
    for (let right = left + 1; right < slotIds.length; right += 1) {
      const a = slotIds[left]!;
      const b = slotIds[right]!;
      const cellsB = occupiedBySlot.get(b)!;
      let count = 0;
      for (const cell of occupiedBySlot.get(a)!) if (cellsB.has(cell)) count += 1;
      if (count > 0) pairOverlaps[`${a}:${b}`] = count;
    }
  }
  const overlapCells = Object.values(pairOverlaps).reduce((sum, count) => sum + count, 0);
  return { resolution, outsideVesselCells: outside.size, overlapCells, pairOverlaps };
}

/** Converts measured geometry to a candidate loss using project-supplied weights and exemptions. */
export function scoreArrangementGeometryLoss(geometry: ArrangementGeometry, weights: ArrangementGeometryWeights): number {
  if (!Number.isFinite(weights.overlap) || weights.overlap < 0 || !Number.isFinite(weights.outsideVessel) || weights.outsideVessel < 0 ||
      !Array.isArray(weights.permittedOverlapPairs ?? [])) throw new Error("invalid_arrangement_geometry_weights");
  const permitted = new Set(weights.permittedOverlapPairs ?? []);
  if (permitted.size !== (weights.permittedOverlapPairs ?? []).length || [...permitted].some((pair) => {
    if (!/^\d{1,2}:\d{1,2}$/.test(pair)) return true;
    const [left, right] = pair.split(":").map(Number);
    return left! < 0 || right! >= 12 || left! >= right! || `${left}:${right}` !== pair;
  })) {
    throw new Error("invalid_arrangement_overlap_exemptions");
  }
  const overlapLoss = Object.entries(geometry.pairOverlaps).reduce((sum, [pair, cells]) => {
    if (!Number.isSafeInteger(cells) || cells < 0) throw new Error("invalid_arrangement_geometry_result");
    return sum + (permitted.has(pair) ? 0 : cells);
  }, 0);
  if (!Number.isSafeInteger(geometry.outsideVesselCells) || geometry.outsideVesselCells < 0) throw new Error("invalid_arrangement_geometry_result");
  return overlapLoss * weights.overlap + geometry.outsideVesselCells * weights.outsideVessel;
}

/** Creates the candidate-score callback consumed by autoArrangeRecipe. */
export function createArrangementGeometryScore(options: ArrangementGeometryScoreOptions): AutoArrangeScore {
  if (!Number.isSafeInteger(options.resolution) || options.resolution < 1 || options.resolution > 512) throw new Error("invalid_arrangement_geometry_options");
  const score: AutoArrangeScore = (recipe, placements) => scoreArrangementGeometryLoss(
    measureArrangementGeometry(recipe.slots, placements, options.footprints, options.vesselMask, options.resolution),
    options.weights,
  );
  score.isFeasible = (recipe, placements) => {
    for (const slot of recipe.slots) {
      if (!slot) continue;
      const placement = placements[slot.slotId];
      const footprint = footprintForSlot(options.footprints, slot);
      if (!placement || !footprint || !createFootprintContainmentTester(footprint, options.vesselMask)(placement)) return false;
    }
    return true;
  };
  return score;
}
