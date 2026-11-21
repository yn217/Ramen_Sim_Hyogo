import { containsNormalizedMaskPoint, type NormalizedPlatingMask } from "../geometry/normalized-mask.js";
import type { ArrangementTemplate } from "./auto-arrange.js";
import type { ArrangementTemplateCatalog } from "./template-catalog.js";

export interface AutoLayoutVessel {
  readonly id: string;
  readonly allowedStyles: readonly string[];
  readonly placementMask: NormalizedPlatingMask;
  /** Marks an explicitly partitioned vessel that needs a toppings-region mask for safe generation. */
  readonly hasIndependentToppingSurface?: boolean;
  /** Explicit toppings-only surface for multi-surface vessels; never infer it from the whole vessel. */
  readonly toppingSurfaceMask?: NormalizedPlatingMask;
}

/**
 * Gives ordinary single-surface ramen vessels deterministic, vessel-local ring candidates.
 * Multi-surface vessels only receive candidates when their toppings area is explicitly authored;
 * this prevents a generic ring from targeting a dipping cup or another service surface.
 */
export function addMaskDerivedRamenLayouts(
  catalog: ArrangementTemplateCatalog,
  vessels: readonly AutoLayoutVessel[],
): ArrangementTemplateCatalog {
  const result = structuredClone(catalog);
  for (const vessel of vessels) {
    if (!vessel.allowedStyles.includes("ramen") || result.vessels[vessel.id]) continue;
    if (vessel.hasIndependentToppingSurface && !vessel.toppingSurfaceMask) continue;
    const placementMask = vessel.toppingSurfaceMask ?? vessel.placementMask;
    const templates = makeRingTemplates(vessel.id, placementMask);
    if (templates.length > 0) result.vessels[vessel.id] = templates;
  }
  return result;
}

function makeRingTemplates(vesselId: string, mask: NormalizedPlatingMask): ArrangementTemplate[] {
  if (!("center" in mask) || !("radii" in mask)) return [];
  return [0.42, 0.32].map((radius, variant) => {
    const phase = variant * Math.PI / 12;
    // Keep full ingredient footprints inside tighter vessels instead of scaling a large
    // bowl's normalized pattern unchanged. Geometry scoring then selects the less crowded fit.
    const safeScale = Math.min(
      1,
      (mask.radii.x * (1 - radius)) / 0.12,
      (mask.radii.y * (1 - radius)) / 0.17,
    );
    // Keep the safety margin for narrow compartments. A global minimum can make a
    // topping footprint larger than the surface and cause every candidate to fail.
    const scale = safeScale * 0.9;
    const placements: Record<number, { x: number; y: number; rotationDeg: number; scale: number }> = {};
    for (let slotId = 0; slotId < 12; slotId += 1) {
      // Slot 1 is the natural center garnish position. The next six make an even
      // outer ring, then the remaining five fill a smaller inner ring. This keeps
      // one-to-four ingredient recipes from clustering in the ring's first quadrant.
      const ringIndex = slotId - 1;
      const ringRadius = slotId === 0 ? 0 : ringIndex < 6 ? radius : radius * 0.5;
      const angle = phase + (ringIndex < 6 ? ringIndex : ringIndex - 6) * (ringIndex < 6 ? Math.PI / 3 : (Math.PI * 2) / 5);
      const candidate = {
        x: mask.center.x + Math.cos(angle) * mask.radii.x * ringRadius,
        y: mask.center.y + Math.sin(angle) * mask.radii.y * ringRadius,
        rotationDeg: slotId * 30 + variant * 15,
        scale,
      };
      if (!containsNormalizedMaskPoint(mask, candidate)) return { id: `mask-ring-${variant + 1}`, placements: {} };
      placements[slotId] = candidate;
    }
    return { id: `${vesselId}-mask-ring-${variant + 1}`, placements };
  }).filter((template) => Object.keys(template.placements).length === 12);
}
