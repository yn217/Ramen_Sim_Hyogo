import type { GameState } from "../../core/state/types.js";
import { validateRecipe } from "../cooking/domain.js";
import { emptyShopOperations } from "../../core/state/shop-operations.js";
import { isDayPhase } from "../day/game-calendar.js";
import { TutorialService } from "../tutorial/tutorial-service.js";

export interface SaveRecord { schemaVersion: number; contentVersion: string; savedAt: string; state: GameState; }
export const CURRENT_SAVE_SCHEMA_VERSION = 1;
export const LEGACY_SAVE_SCHEMA_VERSION = 0;
export const KNOWN_SAVE_SCHEMA_VERSIONS = [LEGACY_SAVE_SCHEMA_VERSION, CURRENT_SAVE_SCHEMA_VERSION] as const;
const validTrackedQuestId = (value: unknown): boolean => value === undefined || value === null || (typeof value === "string" && value.trim() === value && value.length > 0);
const isRecordObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
function hasRequiredGameStateShape(value: unknown): value is GameState {
  if (!isRecordObject(value) || !isRecordObject(value.catalog) || !isRecordObject(value.recipe) || !isRecordObject(value.tasting) || !isRecordObject(value.appliedCommands)) return false;
  if (!validOfferMap(value.catalog.offers) || !isRecordObject(value.catalog.ingredients) || !isRecordObject(value.catalog.techniques)) return false;
  if (!Number.isSafeInteger(value.schemaVersion) || typeof value.contentVersion !== "string" || !value.contentVersion.trim() ||
      !Number.isSafeInteger(value.gameDay) || (value.gameDay as number) < 1 ||
      !Number.isSafeInteger(value.recipeRevision) || (value.recipeRevision as number) < 0) return false;
  try {
    validateRecipe(value.recipe as unknown as GameState["recipe"]);
    return true;
  } catch {
    return false;
  }
}
const validId = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.trim() === value;
const validOfferMap = (value: unknown): boolean =>
  typeof value === "object" && value !== null && !Array.isArray(value) &&
  Object.entries(value).every(([, offer]) =>
    isRecordObject(offer) && validId(offer.id) &&
    (offer.stock === undefined || offer.stock === null || (Number.isSafeInteger(offer.stock) && (offer.stock as number) >= 0)));
const validQuantityMap = (value: unknown): value is Record<string, number> =>
  typeof value === "object" && value !== null && !Array.isArray(value) &&
  Object.entries(value).every(([id, quantity]) => validId(id) && Number.isSafeInteger(quantity) && quantity >= 0);
const validShopStockMap = (value: unknown): value is Record<string, number | null> =>
  typeof value === "object" && value !== null && !Array.isArray(value) &&
  Object.entries(value).every(([id, stock]) => validId(id) && (stock === null || (Number.isSafeInteger(stock) && (stock as number) >= 0)));
const validTransactionRecord = (value: unknown): boolean => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.kind === "purchase") {
    return validId(record.offerId) && Number.isSafeInteger(record.quantity) && (record.quantity as number) > 0 &&
      Number.isSafeInteger(record.cost) && (record.cost as number) >= 0 &&
      (record.ingredientId === undefined || validId(record.ingredientId));
  }
  if (record.kind === "basic-stock-restock") {
    return Number.isSafeInteger(record.gameDay) && (record.gameDay as number) > 0 && validQuantityMap(record.quantities) &&
      Object.values(record.quantities).some((quantity) => quantity > 0);
  }
  if (record.kind === "tasting") {
    return typeof record.recipeFingerprint === "string" && record.recipeFingerprint.length > 0 &&
      Array.isArray(record.ingredientIds) && record.ingredientIds.every(validId);
  }
  return false;
};
const validTransactionMap = (value: unknown): boolean =>
  typeof value === "object" && value !== null && !Array.isArray(value) &&
  Object.entries(value).every(([id, record]) => validId(id) && validTransactionRecord(record));
const validInventory = (value: unknown, allowMissingTransactionMap = false): boolean => {
  if (typeof value !== "object" || value === null) return false;
  const inventory = value as { money?: unknown; quantities?: unknown; nonTradeableQuantities?: unknown; appliedTransactions?: unknown };
  if (!Number.isSafeInteger(inventory.money) || (inventory.money as number) < 0 || !validQuantityMap(inventory.quantities)) return false;
  if (inventory.nonTradeableQuantities !== undefined && !validQuantityMap(inventory.nonTradeableQuantities)) return false;
  if (inventory.appliedTransactions === undefined) {
    if (!allowMissingTransactionMap) return false;
  } else if (!validTransactionMap(inventory.appliedTransactions)) return false;
  if (inventory.nonTradeableQuantities === undefined) return true;
  const owned = inventory.quantities;
  return Object.entries(inventory.nonTradeableQuantities).every(([id, quantity]) => quantity <= (owned[id] ?? 0));
};
export interface SavePort {
  read(slotId: string): SaveRecord | undefined;
  write(slotId: string, record: SaveRecord): void;
  listSlots(): string[];
  /** Preserve the raw slot before an explicit recovery replaces unreadable data. */
  quarantine?(slotId: string): void;
}

export class MemorySavePort implements SavePort {
  private readonly records = new Map<string, SaveRecord>();
  readonly quarantined = new Map<string, SaveRecord>();
  read(slotId: string): SaveRecord | undefined { const value = this.records.get(slotId); return value ? structuredClone(value) : undefined; }
  write(slotId: string, record: SaveRecord): void { this.records.set(slotId, structuredClone(record)); }
  listSlots(): string[] { return [...this.records.keys()].sort(); }
  quarantine(slotId: string): void { const value = this.records.get(slotId); if (value) this.quarantined.set(slotId, structuredClone(value)); }
}

export function saveGame(port: SavePort, slotId: string, state: GameState, now = new Date()): SaveRecord {
  if (!slotId.trim()) throw new Error("save_slot_required");
  if (!hasRequiredGameStateShape(state)) throw new Error("invalid_save_record");
  if (state.schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION) throw new Error("save_schema_version_mismatch");
  const savedState = structuredClone(state);
  if (!validTrackedQuestId(savedState.trackedQuestId)) throw new Error("invalid_save_record");
  if (!validInventory(savedState.inventory)) throw new Error("invalid_save_record");
  if (savedState.shopStocks !== undefined && !validShopStockMap(savedState.shopStocks)) throw new Error("invalid_save_record");
  if (savedState.tutorialProgress !== undefined) {
    try {
      savedState.tutorialProgress = TutorialService.deserialize(savedState.tutorialProgress);
    } catch {
      throw new Error("invalid_save_record");
    }
  }
  const record: SaveRecord = { schemaVersion: savedState.schemaVersion, contentVersion: savedState.contentVersion, savedAt: now.toISOString(), state: savedState };
  port.write(slotId, record);
  return record;
}

export function loadGame(port: SavePort, slotId: string, expectedSchemaVersion: number): GameState | undefined {
  if (!slotId.trim()) throw new Error("save_slot_required");
  const record = port.read(slotId);
  if (record === undefined) return undefined;
  if (!isRecordObject(record)) throw new Error("invalid_save_record");
  if (!hasRequiredGameStateShape(record.state)) throw new Error("invalid_save_record");
  const saveRecord = record as unknown as SaveRecord;
  if (typeof saveRecord.savedAt !== "string" || !Number.isFinite(Date.parse(saveRecord.savedAt))) throw new Error("invalid_save_record");
  if (!KNOWN_SAVE_SCHEMA_VERSIONS.includes(saveRecord.schemaVersion as typeof KNOWN_SAVE_SCHEMA_VERSIONS[number])) throw new Error("save_schema_version_mismatch");
  if (expectedSchemaVersion !== CURRENT_SAVE_SCHEMA_VERSION) throw new Error("unsupported_target_schema_version");
  const state = structuredClone(saveRecord.state);
  if (!validTrackedQuestId(state.trackedQuestId)) throw new Error("invalid_save_record");
  if (!validInventory(state.inventory, saveRecord.schemaVersion === LEGACY_SAVE_SCHEMA_VERSION)) throw new Error("invalid_save_record");
  if (state.shopStocks !== undefined && !validShopStockMap(state.shopStocks)) throw new Error("invalid_save_record");
  if (saveRecord.schemaVersion === LEGACY_SAVE_SCHEMA_VERSION) {
    state.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
    state.inventory.appliedTransactions ??= {};
    state.recipeHistory ??= [];
    state.recipeEditorState ??= { recipe: structuredClone(state.recipe), undoStack: [], redoStack: [] };
    state.storyProgress ??= { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
  }
  if (state.tutorialProgress !== undefined) {
    try {
      state.tutorialProgress = TutorialService.deserialize(state.tutorialProgress);
    } catch {
      throw new Error("invalid_save_record");
    }
  }
  state.shopStocks ??= Object.fromEntries(Object.values(state.catalog.offers).map((offer) => [offer.id, offer.stock ?? null]));
  // Saves created before service days have no shopOperations; default it without touching money or stock (owned by inventory).
  state.shopOperations ??= emptyShopOperations();
  const operations = state.shopOperations;
  if (!Number.isFinite(operations.fame) || operations.fame < 0 || !Number.isFinite(operations.reputation) || operations.reputation < 0 || typeof operations.serviceDays !== "object" || operations.serviceDays === null) {
    throw new Error("invalid_save_record");
  }
  // dayRecords is optional (absent in saves before CLOSE_DAY); only its shape is checked here.
  if (operations.dayRecords !== undefined && (typeof operations.dayRecords !== "object" || operations.dayRecords === null || Array.isArray(operations.dayRecords))) {
    throw new Error("invalid_save_record");
  }
  // phase is optional (absent in saves before ADVANCE_PHASE); when present it must be a known day phase.
  if (operations.phase !== undefined && !isDayPhase(operations.phase)) throw new Error("invalid_save_record");
  if (state.schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION || state.contentVersion !== saveRecord.contentVersion) throw new Error("invalid_save_record");
  return state;
}
