import { containsNormalizedMaskPoint, type NormalizedPlatingMask } from "../geometry/normalized-mask.js";
import type { ArrangementTemplate } from "./auto-arrange.js";
import type { ArrangementTemplateCatalog } from "./template-catalog.js";

export interface AutoLayoutVessel {
  readonly id: string;
  readonly allowedStyles: readonly string[];
  readonly placementMask: NormalizedPlatingMask;
  /** Special service surfaces require an authored arrangement rather than a generic bowl ring. */
  readonly hasIndependentToppingSurface?: boolean;
}

/**
 * Gives ordinary single-surface ramen vessels deterministic, vessel-local ring candidates.
 * Multi-surface platters keep their authored templates because a generic ring could target
 * a dipping cup or side-garnish well instead of the noodle/eating surface.
 */
export function addMaskDerivedRamenLayouts(
  catalog: ArrangementTemplateCatalog,
  vessels: readonly AutoLayoutVessel[],
): ArrangementTemplateCatalog {
  const result = structuredClone(catalog);
  for (const vessel of vessels) {
    if (!vessel.allowedStyles.includes("ramen") || vessel.hasIndependentToppingSurface || result.vessels[vessel.id]) continue;
    const templates = makeRingTemplates(vessel.id, vessel.placementMask);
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
    const scale = Math.max(0.45, safeScale * 0.9);
    const placements: Record<number, { x: number; y: number; rotationDeg: number; scale: number }> = {};
    for (let slotId = 0; slotId < 12; slotId += 1) {
      const angle = phase + slotId * Math.PI / 6;
      const candidate = {
        x: mask.center.x + Math.cos(angle) * mask.radii.x * radius,
        y: mask.center.y + Math.sin(angle) * mask.radii.y * radius,
        rotationDeg: slotId * 30 + variant * 15,
        scale,
      };
      if (!containsNormalizedMaskPoint(mask, candidate)) return { id: `mask-ring-${variant + 1}`, placements: {} };
      placements[slotId] = candidate;
    }
    return { id: `${vesselId}-mask-ring-${variant + 1}`, placements };
  }).filter((template) => Object.keys(template.placements).length === 12);
}
