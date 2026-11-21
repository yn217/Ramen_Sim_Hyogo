import type { GameState } from "../../core/state/types.js";
import { validateRecipe } from "../cooking/domain.js";
import { emptyShopOperations, type ShopDaySummary } from "../../core/state/shop-operations.js";
import type { ServiceDayResult } from "../economy/customer-service.js";
import { isDayPhase } from "../day/game-calendar.js";
import { TutorialService } from "../tutorial/tutorial-service.js";

export interface SaveRecord { schemaVersion: number; contentVersion: string; savedAt: string; state: GameState; }
export const CURRENT_SAVE_SCHEMA_VERSION = 1;
export const LEGACY_SAVE_SCHEMA_VERSION = 0;
export const KNOWN_SAVE_SCHEMA_VERSIONS = [LEGACY_SAVE_SCHEMA_VERSION, CURRENT_SAVE_SCHEMA_VERSION] as const;
const validTrackedQuestId = (value: unknown): boolean => value === undefined || value === null || (typeof value === "string" && value.trim() === value && value.length > 0);
const isRecordObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const FLAVOR_AXES = ["umami", "salt", "aroma", "texture"] as const;
const validFlavor = (value: unknown): boolean => isRecordObject(value) &&
  FLAVOR_AXES.every((axis) => typeof value[axis] === "number" && Number.isFinite(value[axis]));
const validIngredientMap = (value: unknown): boolean => isRecordObject(value) &&
  Object.entries(value).every(([key, ingredient]) => isRecordObject(ingredient) && validId(key) && ingredient.id === key &&
    typeof ingredient.price === "number" && Number.isFinite(ingredient.price) && ingredient.price >= 0 &&
    validFlavor(ingredient.flavor) && Array.isArray(ingredient.compatibleTechniques) && ingredient.compatibleTechniques.every(validId));
const validTechniqueMap = (value: unknown): boolean => isRecordObject(value) &&
  Object.entries(value).every(([key, technique]) => isRecordObject(technique) && validId(key) && technique.id === key &&
    isRecordObject(technique.flavorDelta) && Object.entries(technique.flavorDelta).every(([axis, delta]) =>
      FLAVOR_AXES.includes(axis as typeof FLAVOR_AXES[number]) && typeof delta === "number" && Number.isFinite(delta)));
const validTasteScore = (value: unknown): boolean => isRecordObject(value) &&
  [value.total, value.umami, value.salt, value.aroma, value.texture].every((score) => typeof score === "number" && Number.isFinite(score)) &&
  Array.isArray(value.diagnostics) && value.diagnostics.every((entry) => typeof entry === "string");
const validDomainEvent = (value: unknown): boolean => {
  if (!isRecordObject(value) || !validId(value.transactionId)) return false;
  switch (value.type) {
    case "IngredientPurchased":
      return validId(value.ingredientId) && Number.isSafeInteger(value.quantity) && (value.quantity as number) > 0;
    case "BasicStockRestocked":
      return Number.isSafeInteger(value.gameDay) && (value.gameDay as number) > 0 && Array.isArray(value.items) &&
        value.items.every((item) => isRecordObject(item) && validId(item.ingredientId) && Number.isSafeInteger(item.quantity) && (item.quantity as number) > 0);
    case "RecipeTasted":
      return validId(value.recipeId) && validId(value.scoreId);
    case "RecipeRetryStarted":
      return validId(value.recipeId) && typeof value.revision === "number" &&
        Number.isSafeInteger(value.revision) && value.revision > 0;
    case "ServiceDayCommitted":
      return Number.isSafeInteger(value.gameDay) && (value.gameDay as number) > 0 &&
        [value.revenue, value.servedCount, value.unservedCount].every((item) => Number.isSafeInteger(item) && (item as number) >= 0);
    case "DayClosed":
      return Number.isSafeInteger(value.gameDay) && (value.gameDay as number) > 0 && (value.serviceStatus === "committed" || value.serviceStatus === "none");
    case "PhaseAdvanced":
      return Number.isSafeInteger(value.gameDay) && (value.gameDay as number) > 0 && isDayPhase(value.from) && isDayPhase(value.to);
    default:
      return false;
  }
};
const validCommandResult = (transactionId: string, value: unknown): boolean => {
  if (!isRecordObject(value) || !Array.isArray(value.events)) return false;
  if (value.transactionId !== undefined && (!validId(value.transactionId) || value.transactionId !== transactionId)) return false;
  if (value.ok === false) return typeof value.code === "string" && value.code.length > 0 && value.events.length === 0;
  if (value.ok !== true || (value.code !== "applied" && value.code !== "already_applied") ||
      !value.events.every((event) => validDomainEvent(event) && event.transactionId === transactionId)) return false;
  if (value.score !== undefined && !validTasteScore(value.score)) return false;
  if (value.receipt !== undefined) {
    const receipt = value.receipt;
    if (!isRecordObject(receipt) || !validId(receipt.transactionId) || receipt.transactionId !== transactionId ||
        !Number.isSafeInteger(receipt.cost) || (receipt.cost as number) < 0 ||
        !Array.isArray(receipt.items) || !receipt.items.every((item) => isRecordObject(item) && validId(item.id) && Number.isSafeInteger(item.quantity) && (item.quantity as number) > 0)) return false;
  }
  return true;
};
const validTastingState = (value: unknown): boolean => isRecordObject(value) &&
  (value.lastScore === undefined || validTasteScore(value.lastScore)) &&
  (value.lastRecipeRevision === undefined || (Number.isSafeInteger(value.lastRecipeRevision) && (value.lastRecipeRevision as number) >= 0));
const validCommandInputMap = (value: unknown): boolean => value === undefined || (isRecordObject(value) &&
  Object.entries(value).every(([id, fingerprint]) => validId(id) && typeof fingerprint === "string" && fingerprint.length > 0));
const finiteNonNegative = (value: unknown): boolean => typeof value === "number" && Number.isFinite(value) && value >= 0;
const validDayMapKey = (key: string): boolean => /^(?:[1-9]\d*)$/.test(key) && Number.isSafeInteger(Number(key));
const validOrder = (value: unknown): boolean => isRecordObject(value) && validId(value.orderId) &&
  validId(value.customerTypeId) && validId(value.recipeId) && Number.isSafeInteger(value.quantity) && (value.quantity as number) > 0;
const safeNonNegativeInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const validServiceDay = (value: unknown, day: number): value is ServiceDayResult => {
  if (!isRecordObject(value) || !validId(value.transactionId) || !value.transactionId.startsWith(`service:${day}:`) ||
      !Array.isArray(value.served) || !value.served.every(validOrder) || !Array.isArray(value.unserved) || !value.unserved.every(validOrder) ||
      !safeNonNegativeInteger(value.revenue) || !validQuantityMap(value.ingredientConsumed) || !Array.isArray(value.feedback) ||
      !value.feedback.every((entry) => isRecordObject(entry) && validId(entry.orderId) && validId(entry.textKey) &&
        typeof entry.reputationDelta === "number" && Number.isSafeInteger(entry.reputationDelta)) ||
      !safeNonNegativeInteger(value.fameDelta) || typeof value.reputationDelta !== "number" || !Number.isSafeInteger(value.reputationDelta)) return false;

  const served = value.served as ServiceDayResult["served"];
  const feedback = value.feedback as ServiceDayResult["feedback"];
  const servedQuantity = served.reduce((sum, order) => sum + order.quantity, 0);
  const feedbackDelta = feedback.reduce((sum, entry) => sum + entry.reputationDelta, 0);
  const feedbackCounts = new Map<string, number>();
  for (const entry of feedback) feedbackCounts.set(entry.orderId, (feedbackCounts.get(entry.orderId) ?? 0) + 1);
  return Number.isSafeInteger(servedQuantity) && servedQuantity === value.fameDelta &&
    Number.isSafeInteger(feedbackDelta) && feedbackDelta === value.reputationDelta &&
    feedback.length === served.length && feedbackCounts.size === served.length &&
    served.every((order) => feedbackCounts.get(order.orderId) === 1);
};
const validShopDaySummary = (value: unknown, day: number): value is ShopDaySummary => isRecordObject(value) && value.gameDay === day &&
  (value.serviceStatus === "committed" || value.serviceStatus === "none") && validId(value.closeTransactionId) &&
  (value.salesTransactionId === undefined || validId(value.salesTransactionId)) &&
  [value.servedCount, value.unservedCount, value.revenue, value.costOfGoods, value.fameBefore, value.fameAfter, value.reputationAfter]
    .every(safeNonNegativeInteger) && Number.isSafeInteger(value.profit) && Number.isSafeInteger(value.reputationDelta) &&
  (value.reputationBefore === null || safeNonNegativeInteger(value.reputationBefore)) &&
  isRecordObject(value.stockDelta) && Object.entries(value.stockDelta).every(([id, delta]) => validId(id) && Number.isSafeInteger(delta) && (delta as number) <= 0) &&
  Array.isArray(value.feedbackKeys) && value.feedbackKeys.every(validId);
const validShopOperations = (value: unknown): boolean => {
  if (!isRecordObject(value) || !safeNonNegativeInteger(value.fame) || !safeNonNegativeInteger(value.reputation) || !isRecordObject(value.serviceDays) ||
      !Object.entries(value.serviceDays).every(([key, record]) => validDayMapKey(key) && validServiceDay(record, Number(key))) ||
      (value.phase !== undefined && !isDayPhase(value.phase))) return false;
  if (value.dayRecords === undefined) return true;
  if (!isRecordObject(value.dayRecords)) return false;
  for (const [key, record] of Object.entries(value.dayRecords)) {
    const day = Number(key);
    if (!validDayMapKey(key) || !validShopDaySummary(record, day)) return false;
    const sales = value.serviceDays[key] as ServiceDayResult | undefined;
    if (record.serviceStatus === "committed") {
      if (!sales || !validServiceDay(sales, day) || record.salesTransactionId !== sales.transactionId ||
          record.servedCount !== sales.served.reduce((sum: number, order: { quantity: number }) => sum + order.quantity, 0) ||
          record.unservedCount !== sales.unserved.reduce((sum: number, order: { quantity: number }) => sum + order.quantity, 0) ||
          record.revenue !== sales.revenue || record.fameAfter - record.fameBefore !== sales.fameDelta ||
          record.reputationDelta !== sales.reputationDelta || record.profit !== record.revenue - record.costOfGoods ||
          (record.reputationBefore !== null && record.reputationAfter !== Math.max(0, record.reputationBefore + record.reputationDelta))) return false;
      const consumed = sales.ingredientConsumed;
      const stockDelta = record.stockDelta;
      if (Object.keys(consumed).length !== Object.keys(stockDelta).length ||
          Object.entries(consumed).some(([id, amount]) => stockDelta[id] !== -amount)) return false;
      if (record.feedbackKeys.length !== sales.feedback.length || record.feedbackKeys.some((key: string, index: number) => key !== sales.feedback[index]?.textKey)) return false;
    } else if (sales || record.salesTransactionId !== undefined || record.servedCount !== 0 || record.unservedCount !== 0 ||
        record.revenue !== 0 || record.costOfGoods !== 0 || record.profit !== 0 || record.fameAfter !== record.fameBefore ||
        record.reputationBefore === null || record.reputationAfter !== record.reputationBefore || record.reputationDelta !== 0 ||
        Object.keys(record.stockDelta).length > 0 || record.feedbackKeys.length > 0) {
      return false;
    }
  }
  return true;
};
function hasRequiredGameStateShape(value: unknown): value is GameState {
  if (!isRecordObject(value) || !isRecordObject(value.catalog) || !isRecordObject(value.recipe) ||
      !validTastingState(value.tasting) || !isRecordObject(value.appliedCommands) ||
      !Object.entries(value.appliedCommands).every(([id, result]) => validId(id) && validCommandResult(id, result)) ||
      !validCommandInputMap(value.commandInputs)) return false;
  if (!validOfferMap(value.catalog.offers) || !validIngredientMap(value.catalog.ingredients) || !validTechniqueMap(value.catalog.techniques)) return false;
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
const validStoryKitchenApplied = (value: unknown): boolean =>
  typeof value === "object" && value !== null && !Array.isArray(value) &&
  Object.entries(value).every(([transactionId, quantities]) =>
    validId(transactionId) && typeof quantities === "object" && quantities !== null && !Array.isArray(quantities) &&
    Object.entries(quantities).every(([ingredientId, quantity]) => validId(ingredientId) && Number.isSafeInteger(quantity) && (quantity as number) > 0));
const validStoryPendingAcquisitions = (value: unknown): boolean =>
  Array.isArray(value) && value.every(validId) && new Set(value).size === value.length;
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
  if (savedState.storyProgress !== undefined && !validStoryProgress(savedState.storyProgress)) throw new Error("invalid_save_record");
  if (savedState.storyKitchenApplied !== undefined && !validStoryKitchenApplied(savedState.storyKitchenApplied)) throw new Error("invalid_save_record");
  if (savedState.storyPendingAcquisitionEventIds !== undefined && !validStoryPendingAcquisitions(savedState.storyPendingAcquisitionEventIds)) throw new Error("invalid_save_record");
  if (savedState.shopStocks !== undefined && !validShopStockMap(savedState.shopStocks)) throw new Error("invalid_save_record");
  if (savedState.shopOperations !== undefined && !validShopOperations(savedState.shopOperations)) throw new Error("invalid_save_record");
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
  if (state.storyProgress !== undefined) {
    const storyProgressError = getStoryProgressError(state.storyProgress);
    if (storyProgressError) throw new Error(storyProgressError);
  }
  if (state.storyKitchenApplied !== undefined && !validStoryKitchenApplied(state.storyKitchenApplied)) throw new Error("invalid_save_record");
  if (state.storyPendingAcquisitionEventIds !== undefined && !validStoryPendingAcquisitions(state.storyPendingAcquisitionEventIds)) throw new Error("invalid_save_record");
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
  if (state.shopOperations === undefined) state.shopOperations = emptyShopOperations();
  const operations = state.shopOperations;
  if (!validShopOperations(operations)) throw new Error("invalid_save_record");
  if (state.schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION || state.contentVersion !== saveRecord.contentVersion) throw new Error("invalid_save_record");
  return state;
}

/** Validate persisted Story progress at the owning save boundary, including data merged from map-only writes. */
function validStoryProgress(value: unknown): boolean {
  return getStoryProgressError(value) === undefined;
}

/** Keep save-load diagnostics aligned with Story's recovery UI instead of collapsing them into a generic record error. */
function getStoryProgressError(value: unknown): string | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "invalid_lists";
  const progress = value as Record<string, unknown>;
  const isStringArray = (input: unknown): input is string[] => Array.isArray(input) && input.every((item) => typeof item === "string" && item.length > 0);
  for (const field of ["completedEventIds", "unlockedIngredientIds", "unlockedTechniqueIds", "flags"] as const) {
    if (!isStringArray(progress[field])) return "invalid_lists";
  }
  if (progress.occurrenceHistory !== undefined && !isStringArray(progress.occurrenceHistory)) return "invalid_lists";
  for (const field of ["ingredientUnlockGameDays", "techniqueUnlockGameDays"] as const) {
    const days = progress[field];
    if (days === undefined) continue;
    if (!days || typeof days !== "object" || Array.isArray(days)) return "invalid_unlock_days";
    if (Object.entries(days).some(([id, day]) => !id || !Number.isSafeInteger(day) || (day as number) < 1)) return "invalid_unlock_days";
  }
  const visits = progress.visitedRegions;
  if (visits === undefined) return undefined;
  if (!visits || typeof visits !== "object" || Array.isArray(visits)) return "invalid_visits";
  const validVisits = Object.entries(visits).every(([regionId, record]) => {
    if (!regionId || !record || typeof record !== "object" || Array.isArray(record)) return false;
    const visit = record as Record<string, unknown>;
    return Number.isSafeInteger(visit.firstVisitedGameDay)
      && (visit.firstVisitedGameDay as number) >= 1
      && isStringArray(visit.visitIds);
  });
  return validVisits ? undefined : "invalid_visits";
}
