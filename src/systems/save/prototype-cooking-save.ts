import type { PrototypeCatalogue, PrototypeRules } from "../cooking/prototype/index.js";
import { validateRecipe } from "../cooking/prototype/index.js";
import type { PrototypeCookingSnapshot } from "../cooking/prototype/session-state.js";

export interface PrototypeCookingSaveRecord {
  schemaVersion: 1 | 2 | 3;
  rulesVersion: string;
  savedAt: string;
  state: PrototypeCookingSnapshot | (Omit<PrototypeCookingSnapshot, "inventoryPolicy" | "tastingHistory" | "undoRecipes" | "redoRecipes"> & { inventoryPolicy?: PrototypeCookingSnapshot["inventoryPolicy"]; tastingHistory?: PrototypeCookingSnapshot["tastingHistory"]; undoRecipes?: PrototypeCookingSnapshot["undoRecipes"]; redoRecipes?: PrototypeCookingSnapshot["redoRecipes"] });
}

export interface PrototypeCookingSavePort {
  read(slotId: string): PrototypeCookingSaveRecord | undefined;
  write(slotId: string, record: PrototypeCookingSaveRecord): void;
}

/** In-memory adapter for contract tests and headless play; disk/browser adapters can implement the same port. */
export class MemoryPrototypeCookingSavePort implements PrototypeCookingSavePort {
  private readonly records = new Map<string, PrototypeCookingSaveRecord>();
  read(slotId: string): PrototypeCookingSaveRecord | undefined {
    const record = this.records.get(slotId);
    return record ? structuredClone(record) : undefined;
  }
  write(slotId: string, record: PrototypeCookingSaveRecord): void {
    this.records.set(slotId, structuredClone(record));
  }
}

export function savePrototypeCooking(
  port: PrototypeCookingSavePort,
  slotId: string,
  state: PrototypeCookingSnapshot,
  catalogue: PrototypeCatalogue,
  rules: PrototypeRules,
  now = new Date(),
): PrototypeCookingSaveRecord {
  if (!slotId.trim()) throw new Error("save_slot_required");
  validateRecipe(state.recipe, catalogue, rules);
  const record: PrototypeCookingSaveRecord = {
    schemaVersion: 3,
    rulesVersion: rules.rulesVersion,
    savedAt: now.toISOString(),
    state: structuredClone(state),
  };
  port.write(slotId, record);
  return structuredClone(record);
}

export function loadPrototypeCooking(
  port: PrototypeCookingSavePort,
  slotId: string,
  expectedRulesVersion: string,
): PrototypeCookingSaveRecord {
  if (!slotId.trim()) throw new Error("save_slot_required");
  const record = port.read(slotId);
  if (record === undefined) throw new Error("save_not_found");
  // Check the raw persisted shape before accessing nested state during migration.
  // Storage adapters can return malformed data despite the static port type.
  if (record === null || typeof record !== "object" || Array.isArray(record) ||
      !record.state || typeof record.state !== "object" || Array.isArray(record.state)) {
    throw new Error("invalid_cooking_save");
  }
  if (record.schemaVersion !== 1 && record.schemaVersion !== 2 && record.schemaVersion !== 3) throw new Error("save_schema_version_mismatch");
  if (record.rulesVersion !== expectedRulesVersion) throw new Error("save_rules_version_mismatch");
  if (!Number.isFinite(Date.parse(record.savedAt))) throw new Error("invalid_save_timestamp");
  const migrated = structuredClone(record);
  if (migrated.schemaVersion === 1) {
    migrated.schemaVersion = 2;
  }
  migrated.state = { ...migrated.state, tastingHistory: migrated.state.tastingHistory ?? [], undoRecipes: migrated.state.undoRecipes ?? [], redoRecipes: migrated.state.redoRecipes ?? [] };
  return migrated;
}
