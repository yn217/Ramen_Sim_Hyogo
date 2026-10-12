import type { DataIssue, DataRecord, GameDataBundle } from "../types.js";

/** Id shape shared by domain IDs (e.g. "ingredient.onion") and asset IDs (e.g. "ING001"). */
export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

/** Fields whose string value must name an asset ID from the manifest. */
export const ASSET_REFERENCE_FIELDS = ["imageId", "visualAssetId"] as const;

/** Any string field ending in "Key" is a localization key (e.g. nameKey, textKey) and must exist in ja and en. */
const LOCALIZATION_KEY_FIELD = /Key$/;

/**
 * Pure semantic validation of a loaded content bundle.
 * Returns every issue found; an empty array means the bundle is consistent.
 * Does not touch the file system, renderer, or clock.
 */
export function validateGameData(bundle: GameDataBundle): DataIssue[] {
  const issues: DataIssue[] = [];
  const error = (code: string, path: string, message: string): void => {
    issues.push({ code, severity: "error", path, message });
  };

  if (bundle.contentVersion.trim() === "") error("invalid_content_version", "contentVersion", "contentVersion must be non-empty");
  if (!Number.isInteger(bundle.toppingSlots) || bundle.toppingSlots < 1) {
    error("invalid_slot_limit", "toppingSlots", "toppingSlots must be a positive integer");
  }

  const assetIds = collectIds(
    "assets",
    bundle.assetIds.map((id, index) => ({ id, path: `assetIds[${index}]` })),
    error,
  );
  const ingredientIds = collectIds("ingredients", bundle.ingredients, error);
  const techniqueIds = collectIds("techniques", bundle.techniques, error);
  const recipeIds = collectIds("recipes", bundle.recipes, error);
  const eventIds = collectIds("events", bundle.events, error);

  // Asset references on every record kind.
  const datasets: Array<[string, readonly DataRecord[]]> = [
    ["ingredients", bundle.ingredients],
    ["techniques", bundle.techniques],
    ["recipes", bundle.recipes],
    ["events", bundle.events],
  ];
  for (const [name, records] of datasets) {
    records.forEach((record, index) => {
      if (!isRecordLike(record)) return;
      const base = `${name}[${index}]`;
      for (const field of ASSET_REFERENCE_FIELDS) {
        const value = record[field];
        if (value === undefined || value === null) continue;
        if (typeof value !== "string") {
          error("invalid_reference_type", `${base}.${field}`, `${field} must be a string asset ID`);
        } else if (!assetIds.has(value)) {
          error("orphan_reference", `${base}.${field}`, `asset ${value} is not in the asset manifest`);
        }
      }
    });
  }

  // Localization keys must resolve in both locales with non-empty text.
  for (const [name, records] of datasets) {
    records.forEach((record, index) => {
      if (!isRecordLike(record)) return;
      for (const [field, value] of Object.entries(record)) {
        if (!LOCALIZATION_KEY_FIELD.test(field) || typeof value !== "string") continue;
        for (const locale of ["ja", "en"] as const) {
          const text = bundle.translations[locale][value];
          if (typeof text !== "string" || text.trim() === "") {
            error("missing_translation", `${name}[${index}].${field}`, `key ${value} has no ${locale} text`);
          }
        }
      }
    });
  }

  // Recipe slot count and references.
  bundle.recipes.forEach((recipe, index) => {
    if (!isRecordLike(recipe)) return;
    const slots = recipe.slots ?? [];
    const base = `recipes[${index}].slots`;
    if (!Array.isArray(slots)) {
      error("invalid_record", base, "slots must be an array");
      return;
    }
    if (slots.length > bundle.toppingSlots) {
      error("slot_overflow", base, `${slots.length} slots exceed the limit of ${bundle.toppingSlots}`);
    }
    slots.forEach((slot: unknown, slotIndex) => {
      if (slot === null) return;
      if (typeof slot !== "string") {
        error("invalid_reference_type", `${base}[${slotIndex}]`, "slot must be an ingredient ID or null");
      } else if (!ingredientIds.has(slot)) {
        error("orphan_reference", `${base}[${slotIndex}]`, `ingredient ${slot} is not defined`);
      }
    });
  });

  // Event prerequisites: references and cycles.
  const graph = new Map<string, readonly string[]>();
  bundle.events.forEach((event, index) => {
    if (!isRecordLike(event) || !eventIds.has(event.id)) return;
    const requires = event.requires ?? [];
    const base = `events[${index}].requires`;
    if (!Array.isArray(requires)) {
      error("invalid_record", base, "requires must be an array");
      return;
    }
    const known: string[] = [];
    requires.forEach((target: unknown, targetIndex) => {
      if (typeof target !== "string") {
        error("invalid_reference_type", `${base}[${targetIndex}]`, "requires entries must be event IDs");
      } else if (!eventIds.has(target)) {
        error("orphan_reference", `${base}[${targetIndex}]`, `event ${target} is not defined`);
      } else {
        known.push(target);
      }
    });
    graph.set(event.id, known);
  });
  issues.push(...findCycles(graph));

  return issues;
}

/** Validates ID shape and uniqueness within one dataset; returns the set of accepted IDs. */
function collectIds(
  dataset: string,
  records: readonly { readonly id: unknown; readonly path?: string }[],
  error: (code: string, path: string, message: string) => void,
): Set<string> {
  const seen = new Set<string>();
  records.forEach((record, index) => {
    const path = record.path ?? `${dataset}[${index}].id`;
    const id = record.id;
    if (typeof id !== "string" || !ID_PATTERN.test(id)) {
      error("invalid_id", path, `invalid ${dataset} ID ${String(id)}`);
      return;
    }
    if (seen.has(id)) {
      error("duplicate_id", path, `duplicate ${dataset} ID ${id}`);
      return;
    }
    seen.add(id);
  });
  return seen;
}

function isRecordLike(value: unknown): value is DataRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Depth-first search for prerequisite cycles. Each cycle is reported once with its path. */
function findCycles(graph: ReadonlyMap<string, readonly string[]>): DataIssue[] {
  const issues: DataIssue[] = [];
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];

  const visit = (id: string): void => {
    state.set(id, "visiting");
    stack.push(id);
    for (const next of graph.get(id) ?? []) {
      const current = state.get(next);
      if (current === "visiting") {
        const cycle = [...stack.slice(stack.indexOf(next)), next];
        issues.push({
          code: "event_cycle",
          severity: "error",
          path: `events.${next}.requires`,
          message: `prerequisite cycle: ${cycle.join(" -> ")}`,
        });
      } else if (current === undefined) {
        visit(next);
      }
    }
    stack.pop();
    state.set(id, "done");
  };

  for (const id of graph.keys()) {
    if (!state.has(id)) visit(id);
  }
  return issues;
}
