import type { ArrangementTemplate, AutoPlacement } from "./auto-arrange.js";
import { containsNormalizedMaskPoint, type NormalizedPlatingMask } from "../geometry/normalized-mask.js";

export interface ArrangementTemplateCatalog {
  schemaVersion: 1;
  status: "prototype_layout_draft";
  layoutVersion: string;
  vessels: Record<string, ArrangementTemplate[]>;
}

/** Validates a layout document against loaded vessel IDs and their declared placement masks. */
export function loadArrangementTemplateCatalog(source: unknown, vesselMasks: Readonly<Record<string, NormalizedPlatingMask>>): ArrangementTemplateCatalog {
  const document = record(source, "invalid_arrangement_catalog");
  if (document.schemaVersion !== 1 || document.status !== "prototype_layout_draft" || typeof document.layoutVersion !== "string" || !document.layoutVersion.trim() || !Array.isArray(document.vessels)) {
    throw new Error("invalid_arrangement_catalog");
  }

  const vessels: Record<string, ArrangementTemplate[]> = {};
  for (const [vesselIndex, rawVessel] of document.vessels.entries()) {
    const vessel = record(rawVessel, `invalid_arrangement_vessel:${vesselIndex}`);
    if (typeof vessel.vesselId !== "string" || !Object.hasOwn(vesselMasks, vessel.vesselId) || Object.hasOwn(vessels, vessel.vesselId) || !Array.isArray(vessel.templates) || vessel.templates.length === 0) {
      throw new Error(`invalid_arrangement_vessel:${vesselIndex}`);
    }
    const mask = vesselMasks[vessel.vesselId]!;
    const templates: ArrangementTemplate[] = [];
    const templateIds = new Set<string>();
    for (const [templateIndex, rawTemplate] of vessel.templates.entries()) {
      const template = record(rawTemplate, `invalid_arrangement_template:${vessel.vesselId}:${templateIndex}`);
      if (typeof template.id !== "string" || !template.id.trim() || templateIds.has(template.id) || !Array.isArray(template.placements) || template.placements.length !== 12) {
        throw new Error(`invalid_arrangement_template:${vessel.vesselId}:${templateIndex}`);
      }
      templateIds.add(template.id);
      const placements: Record<number, AutoPlacement> = {};
      template.placements.forEach((rawPlacement, slotId) => {
        const placement = record(rawPlacement, `invalid_arrangement_placement:${template.id}:${slotId}`);
        if (![placement.x, placement.y, placement.rotationDeg, placement.scale].every((value) => typeof value === "number" && Number.isFinite(value)) || (placement.scale as number) <= 0) {
          throw new Error(`invalid_arrangement_placement:${template.id}:${slotId}`);
        }
        const candidate = { x: placement.x as number, y: placement.y as number, rotationDeg: placement.rotationDeg as number, scale: placement.scale as number };
        if (!containsNormalizedMaskPoint(mask, candidate)) throw new Error(`arrangement_placement_outside_mask:${vessel.vesselId}:${template.id}:${slotId}`);
        placements[slotId] = candidate;
      });
      templates.push({ id: template.id, placements });
    }
    vessels[vessel.vesselId] = templates;
  }
  if (Object.keys(vessels).length === 0) throw new Error("arrangement_catalog_has_no_vessels");
  return { schemaVersion: 1, status: "prototype_layout_draft", layoutVersion: document.layoutVersion, vessels: structuredClone(vessels) };
}

function record(value: unknown, errorCode: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(errorCode);
  return value as Record<string, unknown>;
}
