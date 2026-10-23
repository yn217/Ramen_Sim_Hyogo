/**
 * SAVE01 economy/day persistence contract (pure domain + injected text port).
 *
 * Persists the shop economy and day-cycle state as one JSON record:
 * - Shop state WITHOUT money (stock quantities, fame, reputation, serviceDays).
 *   Money is owned only by GameState.inventory. It is never written here, and
 *   load receives it from the caller so there is never a second purse.
 * - CalendarState (gameDay, phase, closedDays, dayRecords, lastRequestId, applied phase requests)
 * - RewardLedger (minigame rewards keyed by transactionId)
 * - PersistedAudioVolumes (BGM/SFX only; see audio-settings.ts)
 *
 * ShopSimulation holds no mutable state of its own: menu, prices, unit costs
 * and customer rules are configuration. Its persisted outcome is ShopState.
 *
 * Contract (mirrors save.ts and prototype-cooking-save.ts):
 * - schemaVersion 2 is current. Schemas 0 and 1 are migrated in memory on load;
 *   any other schema is rejected. Schema 1 carried shop.money: it is validated
 *   and discarded, and the caller's inventory money is used instead.
 * - Schema 2 must not contain shop.money. A record that carries it is rejected.
 * - contentVersion and rulesVersion must match the caller's expectation,
 *   otherwise the load is rejected.
 * - Save validates the state and proves the emitted JSON decodes back to a
 *   valid state BEFORE calling port.write. A single port.write replaces the
 *   slot; a throwing write leaves the previous slot content untouched. The
 *   port adapter is responsible for the atomic replace (for example,
 *   write-temp-then-rename on disk).
 * - JSON round-trip restores numeric day keys (serviceDays, closedDays,
 *   dayRecords) as canonical integer-string keys. Non-canonical keys are rejected.
 * - Calendar workLocks are session-scoped and are never persisted; load
 *   always starts with an empty list.
 * - Idempotency is carried by the stored transactionIds. After load, the
 *   existing runNightService / ShopSimulation.commit / commitReward paths
 *   return already_applied for the same transactionId.
 *
 * Migration (schema 0 -> 1), interpretation notes:
 * - Schema 0 records may omit contentVersion/rulesVersion. Such records are
 *   treated as unversioned and stamped with the caller's expectation. If the
 *   fields are present they must match.
 * - Missing optional containers default to empty values: fame and reputation
 *   0, quantities and serviceDays {}, closedDays and dayRecords {}, lastRequestId
 *   null, rewards empty ledger, audio 1/1. The same defaults apply to schema 1.
 * - Required fields (calendar.gameDay, calendar.phase) are never inferred. A record
 *   missing them is rejected. Money is not a record field: the caller passes
 *   inventory.money to load and decode, and it must be a safe non-negative integer.
 * - The stored text is not rewritten on load. It upgrades on the next save.
 */
import type { PersistedAudioVolumes } from "../audio/audio-settings.js";
import type { AppliedPhaseRequest, CalendarState, DayPhase, DayRecord } from "../day/game-calendar.js";
import type { CustomerRules, Order, ServiceDayResult, ShopState } from "../economy/customer-service.js";
import type { PricingRules } from "../economy/shop-simulation.js";
import type { RewardLedger, RewardRecord } from "../minigames/domain.js";

export const ECONOMY_SAVE_SCHEMA_VERSION = 2;
/** Schema 1 stored shop.money. It is validated and discarded on load. */
export const MONEY_BEARING_ECONOMY_SAVE_SCHEMA_VERSION = 1;
export const LEGACY_ECONOMY_SAVE_SCHEMA_VERSION = 0;

const DAY_PHASES: readonly DayPhase[] = ["explore", "research", "service", "result"];

/** Shop state as persisted: ShopState minus money, which lives in GameState.inventory. */
export type PersistedShopState = Omit<ShopState, "money">;

/** What the slot stores. Contains no money. */
export interface EconomyDayState {
  readonly shop: PersistedShopState;
  readonly calendar: CalendarState;
  readonly rewards: RewardLedger;
  readonly audio: PersistedAudioVolumes;
}

/** What load returns: the persisted state with money supplied by the caller's inventory. */
export interface LoadedEconomyDayState {
  readonly shop: ShopState;
  readonly calendar: CalendarState;
  readonly rewards: RewardLedger;
  readonly audio: PersistedAudioVolumes;
}

export interface EconomySaveExpectation {
  readonly contentVersion: string;
  readonly rulesVersion: string;
}

export interface EconomySaveRecord {
  readonly schemaVersion: number;
  readonly contentVersion: string;
  readonly rulesVersion: string;
  readonly savedAt: string;
  readonly state: EconomyDayState;
}

/** Text-level port. Real adapters store the JSON text. write() must replace the slot atomically. */
export interface EconomySavePort {
  read(slotId: string): string | undefined;
  write(slotId: string, text: string): void;
}

/** In-memory adapter for contract tests and headless play. */
export class MemoryEconomySavePort implements EconomySavePort {
  private readonly slots = new Map<string, string>();
  read(slotId: string): string | undefined {
    return this.slots.get(slotId);
  }
  write(slotId: string, text: string): void {
    this.slots.set(slotId, text);
  }
}

/** Combined rules version string for the economy (customer rules + pricing rules). */
export function economyRulesVersion(customer: CustomerRules, pricing: PricingRules): string {
  return `${customer.version}|${pricing.version}`;
}

export function saveEconomyDayState(
  port: EconomySavePort,
  slotId: string,
  state: EconomyDayState,
  expectation: EconomySaveExpectation,
  now = new Date(),
): void {
  if (!slotId.trim()) throw new Error("save_slot_required");
  validateExpectation(expectation);
  const record: EconomySaveRecord = {
    schemaVersion: ECONOMY_SAVE_SCHEMA_VERSION,
    contentVersion: expectation.contentVersion,
    rulesVersion: expectation.rulesVersion,
    savedAt: now.toISOString(),
    // validateEconomyDayState copies only known fields, so any money on the caller's object is dropped.
    state: validateEconomyDayState(state),
  };
  const text = JSON.stringify(record);
  // Prove the emitted text decodes under the same expectation before it replaces the slot.
  // Money is not part of the record; the probe value only exercises the record shape.
  decodeEconomySave(text, expectation, 0);
  port.write(slotId, text);
}

export function loadEconomyDayState(
  port: EconomySavePort,
  slotId: string,
  expectation: EconomySaveExpectation,
  inventoryMoney: number,
): LoadedEconomyDayState | undefined {
  if (!slotId.trim()) throw new Error("save_slot_required");
  validateExpectation(expectation);
  const text = port.read(slotId);
  if (text === undefined) return undefined;
  return decodeEconomySave(text, expectation, inventoryMoney);
}

/**
 * Decodes a slot text and attaches the caller's inventory money to the shop.
 * Schema 0 and 1 records may carry a money field. It is validated and discarded.
 */
export function decodeEconomySave(
  text: string,
  expectation: EconomySaveExpectation,
  inventoryMoney: number,
): LoadedEconomyDayState {
  const money = parseInventoryMoney(inventoryMoney);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("invalid_save_record");
  }
  const o = requireObj(parsed, "invalid_save_record");
  const schema = o.schemaVersion;
  if (schema !== LEGACY_ECONOMY_SAVE_SCHEMA_VERSION && schema !== MONEY_BEARING_ECONOMY_SAVE_SCHEMA_VERSION && schema !== ECONOMY_SAVE_SCHEMA_VERSION) {
    throw new Error("save_schema_version_mismatch");
  }
  if (!isNonEmptyStr(o.savedAt) || !Number.isFinite(Date.parse(o.savedAt))) throw new Error("invalid_save_timestamp");

  const contentVersion = o.contentVersion === undefined ? expectation.contentVersion : o.contentVersion;
  const rulesVersion = o.rulesVersion === undefined ? expectation.rulesVersion : o.rulesVersion;
  if (schema !== LEGACY_ECONOMY_SAVE_SCHEMA_VERSION && (o.contentVersion === undefined || o.rulesVersion === undefined)) {
    throw new Error("invalid_save_record");
  }
  if (typeof contentVersion !== "string" || typeof rulesVersion !== "string") throw new Error("invalid_save_record");
  if (contentVersion !== expectation.contentVersion) throw new Error("save_content_version_mismatch");
  if (rulesVersion !== expectation.rulesVersion) throw new Error("save_rules_version_mismatch");

  const stateObj = requireObj(o.state, "invalid_save_record");
  if (isObj(stateObj.shop) && "money" in stateObj.shop) {
    // Schema 2 never stores money: a record that carries it is malformed, so it is refused.
    if (schema === ECONOMY_SAVE_SCHEMA_VERSION) throw new Error("invalid_save_record");
    // Schema 0/1 money is validated so a corrupt legacy record still fails, then discarded.
    if (!isSafeNonNegInt(stateObj.shop.money)) throw new Error("invalid_shop_money");
  }
  const validated = validateEconomyDayState(stateObj);
  return { ...validated, shop: { ...validated.shop, money } };
}

/**
 * Validates an economy/day state of unknown origin and returns a fresh, normalized copy.
 * Throws an Error whose message is a stable reason code. workLocks are dropped.
 */
export function validateEconomyDayState(input: unknown): EconomyDayState {
  const o = requireObj(input, "invalid_economy_state");
  const shop = parseShop(o.shop);
  const calendar = parseCalendar(o.calendar);
  const rewards = parseLedger(o.rewards);
  const audio = parseAudio(o.audio);
  crossCheck(shop, calendar);
  return { shop, calendar, rewards, audio };
}

function parseInventoryMoney(value: unknown): number {
  if (!isSafeNonNegInt(value)) fail("invalid_shop_money");
  return value;
}

// ---------------------------------------------------------------------------
// Parsing helpers
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;

function fail(code: string): never {
  throw new Error(code);
}

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireObj(value: unknown, code: string): Obj {
  if (!isObj(value)) fail(code);
  return value;
}

function isNonEmptyStr(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function isSafeNonNegInt(value: unknown): value is number {
  return isSafeInt(value) && value >= 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isFiniteNonNeg(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isVolume(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1;
}

function isKey(id: string): boolean {
  return id.length > 0 && id !== "__proto__";
}

function validateExpectation(expectation: EconomySaveExpectation): void {
  if (!isNonEmptyStr(expectation.contentVersion) || !isNonEmptyStr(expectation.rulesVersion)) {
    fail("invalid_save_expectation");
  }
}

/** Canonical positive integer day key. "01", "0", "1.5" and negatives are rejected. */
function parseDayKey(key: string): number {
  if (!/^[1-9][0-9]*$/.test(key)) fail("invalid_day_key");
  const day = Number(key);
  if (!Number.isSafeInteger(day)) fail("invalid_day_key");
  return day;
}

function dayMap<T>(value: unknown, code: string, parse: (entry: unknown, day: number) => T): Record<number, T> {
  if (value === undefined) return {};
  const o = requireObj(value, code);
  const out: Record<number, T> = {};
  for (const [key, entry] of Object.entries(o)) {
    const day = parseDayKey(key);
    out[day] = parse(entry, day);
  }
  return out;
}

function numberMap(value: unknown, code: string, accept: (n: unknown) => boolean): Record<string, number> {
  if (value === undefined) return {};
  const o = requireObj(value, code);
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(o)) {
    if (!isKey(id) || !accept(n)) fail(code);
    out[id] = n as number;
  }
  return out;
}

function parseShop(value: unknown): PersistedShopState {
  const o = requireObj(value, "invalid_shop_state");
  const quantities = numberMap(o.quantities, "invalid_stock_quantity", isSafeNonNegInt);
  const fame = o.fame === undefined ? 0 : o.fame;
  const reputation = o.reputation === undefined ? 0 : o.reputation;
  if (!isFiniteNonNeg(fame)) fail("invalid_shop_fame");
  if (!isFiniteNonNeg(reputation)) fail("invalid_shop_reputation");
  const serviceDays = dayMap(o.serviceDays, "invalid_service_day_record", parseServiceDay);
  return { quantities, fame, reputation, serviceDays };
}

function parseOrder(value: unknown): Order {
  const o = requireObj(value, "invalid_service_day_record");
  if (!isNonEmptyStr(o.orderId) || !isNonEmptyStr(o.customerTypeId) || !isNonEmptyStr(o.recipeId) || !isSafeNonNegInt(o.quantity)) {
    fail("invalid_service_day_record");
  }
  return { orderId: o.orderId, customerTypeId: o.customerTypeId, recipeId: o.recipeId, quantity: o.quantity };
}

function parseOrderList(value: unknown): Order[] {
  if (!Array.isArray(value)) fail("invalid_service_day_record");
  return value.map(parseOrder);
}

function parseServiceDay(value: unknown, day: number): ServiceDayResult {
  const o = requireObj(value, "invalid_service_day_record");
  if (!isNonEmptyStr(o.transactionId) || !o.transactionId.startsWith(`service:${day}:`)) fail("invalid_service_day_record");
  const served = parseOrderList(o.served);
  const unserved = parseOrderList(o.unserved);
  if (!isSafeNonNegInt(o.revenue) || !isSafeNonNegInt(o.fameDelta) || !isFiniteNumber(o.reputationDelta)) {
    fail("invalid_service_day_record");
  }
  const servedCount = served.reduce((sum, order) => sum + order.quantity, 0);
  if (servedCount !== o.fameDelta) fail("invalid_service_day_record");
  const ingredientConsumed = numberMap(o.ingredientConsumed, "invalid_service_day_record", isSafeNonNegInt);
  if (!Array.isArray(o.feedback)) fail("invalid_service_day_record");
  const feedback = o.feedback.map((entry: unknown) => {
    const f = requireObj(entry, "invalid_service_day_record");
    if (!isNonEmptyStr(f.orderId) || !isNonEmptyStr(f.textKey) || !isFiniteNumber(f.reputationDelta)) fail("invalid_service_day_record");
    return { orderId: f.orderId, textKey: f.textKey, reputationDelta: f.reputationDelta };
  });
  return {
    transactionId: o.transactionId,
    served,
    unserved,
    revenue: o.revenue,
    ingredientConsumed,
    feedback,
    fameDelta: o.fameDelta,
    reputationDelta: o.reputationDelta,
  };
}

function parseDayRecord(value: unknown, day: number): DayRecord {
  const o = requireObj(value, "invalid_day_record");
  if (o.gameDay !== day) fail("invalid_day_record");
  if (
    !isSafeNonNegInt(o.servedCount) ||
    !isSafeNonNegInt(o.unservedCount) ||
    !isSafeNonNegInt(o.revenue) ||
    !isSafeNonNegInt(o.costOfGoods) ||
    !isSafeNonNegInt(o.moneyBefore) ||
    !isSafeNonNegInt(o.moneyAfter) ||
    !isSafeInt(o.profit) ||
    !isSafeNonNegInt(o.fameDelta) ||
    !isFiniteNumber(o.reputationDelta)
  ) {
    fail("invalid_day_record");
  }
  if (o.profit !== o.revenue - o.costOfGoods) fail("invalid_day_record");
  const stockDelta = numberMap(o.stockDelta, "invalid_day_record", (n) => isSafeInt(n) && n <= 0);
  if (!Array.isArray(o.feedbackKeys) || !o.feedbackKeys.every(isNonEmptyStr)) fail("invalid_day_record");
  const base = {
    gameDay: day,
    servedCount: o.servedCount,
    unservedCount: o.unservedCount,
    revenue: o.revenue,
    costOfGoods: o.costOfGoods,
    profit: o.profit,
    moneyBefore: o.moneyBefore,
    moneyAfter: o.moneyAfter,
    stockDelta,
    fameDelta: o.fameDelta,
    reputationDelta: o.reputationDelta,
    feedbackKeys: [...o.feedbackKeys] as string[],
  };
  if (o.serviceStatus === "committed") {
    if (!isNonEmptyStr(o.salesTransactionId) || o.reasonCode !== undefined) fail("invalid_day_record");
    if (o.moneyAfter !== o.moneyBefore + o.revenue) fail("invalid_day_record");
    return { ...base, serviceStatus: "committed", salesTransactionId: o.salesTransactionId };
  }
  if (o.serviceStatus === "failed") {
    if (!isNonEmptyStr(o.reasonCode) || o.salesTransactionId !== undefined) fail("invalid_day_record");
    if (o.revenue !== 0 || o.moneyAfter !== o.moneyBefore) fail("invalid_day_record");
    return { ...base, serviceStatus: "failed", reasonCode: o.reasonCode };
  }
  return fail("invalid_day_record");
}

function parseCalendar(value: unknown): CalendarState {
  const o = requireObj(value, "invalid_calendar");
  if (!isSafeInt(o.gameDay) || o.gameDay < 1) fail("invalid_calendar");
  if (typeof o.phase !== "string" || !DAY_PHASES.includes(o.phase as DayPhase)) fail("invalid_calendar");
  if (o.lastRequestId !== undefined && o.lastRequestId !== null && typeof o.lastRequestId !== "string") fail("invalid_calendar");
  const lastRequestId = typeof o.lastRequestId === "string" ? o.lastRequestId : null;
  const gameDay = o.gameDay;
  const appliedPhaseRequests = parseAppliedPhaseRequests(o.appliedPhaseRequests, gameDay);
  const closedDays = dayMap(o.closedDays, "invalid_calendar", (entry) => {
    if (!isNonEmptyStr(entry)) fail("invalid_calendar");
    return entry;
  });
  const dayRecords = dayMap(o.dayRecords, "invalid_calendar", parseDayRecord);
  for (const day of Object.keys(closedDays)) {
    if (Number(day) >= gameDay) fail("invalid_calendar");
  }
  for (const day of Object.keys(dayRecords)) {
    if (Number(day) > gameDay) fail("invalid_calendar");
  }
  // workLocks are session-scoped and never persisted; any stored value is ignored.
  return { gameDay, phase: o.phase as DayPhase, workLocks: [], lastRequestId, appliedPhaseRequests, closedDays, dayRecords };
}

function parseAppliedPhaseRequests(value: unknown, currentDay: number): AppliedPhaseRequest[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) fail("invalid_calendar");
  const seen = new Set<string>();
  return value.map((entry: unknown) => {
    const request = requireObj(entry, "invalid_calendar");
    if (!isNonEmptyStr(request.requestId) || seen.has(request.requestId)) fail("invalid_calendar");
    if (!isSafeInt(request.gameDay) || request.gameDay < 1 || request.gameDay > currentDay) fail("invalid_calendar");
    if (request.expected !== "explore" && request.expected !== "research") fail("invalid_calendar");
    seen.add(request.requestId);
    return { requestId: request.requestId, gameDay: request.gameDay, expected: request.expected };
  });
}

function parseLedger(value: unknown): RewardLedger {
  if (value === undefined) return { records: {} };
  const o = requireObj(value, "invalid_reward_ledger");
  const entries = requireObj(o.records ?? {}, "invalid_reward_ledger");
  const records: Record<string, RewardRecord> = {};
  for (const [key, entry] of Object.entries(entries)) {
    if (!isKey(key)) fail("invalid_reward_ledger");
    const r = requireObj(entry, "invalid_reward_ledger");
    if (r.transactionId !== key || !isNonEmptyStr(r.sessionId) || !isNonEmptyStr(r.gameId)) fail("invalid_reward_ledger");
    const result = requireObj(r.result, "invalid_reward_ledger");
    if (result.completed !== true || result.sessionId !== r.sessionId || (result.gameId !== undefined && result.gameId !== r.gameId) || !isFiniteNonNeg(result.score)) {
      fail("invalid_reward_ledger");
    }
    let context: { eventId: string; ingredientId: string } | undefined;
    if (result.context !== undefined) {
      const c = requireObj(result.context, "invalid_reward_ledger");
      if (!isNonEmptyStr(c.eventId) || !isNonEmptyStr(c.ingredientId)) fail("invalid_reward_ledger");
      context = { eventId: c.eventId, ingredientId: c.ingredientId };
    }
    if (!Array.isArray(r.grants)) fail("invalid_reward_ledger");
    const grants = r.grants.map((grant: unknown) => {
      const g = requireObj(grant, "invalid_reward_ledger");
      if (!isNonEmptyStr(g.kind) || !isFiniteNonNeg(g.amount)) fail("invalid_reward_ledger");
      return { kind: g.kind, amount: g.amount };
    });
    records[key] = {
      transactionId: key,
      sessionId: r.sessionId,
      gameId: r.gameId,
      result: {
        sessionId: r.sessionId,
        gameId: r.gameId,
        ...(context ? { context } : {}),
        completed: true,
        score: result.score,
      },
      grants,
    };
  }
  return { records };
}

function parseAudio(value: unknown): PersistedAudioVolumes {
  if (value === undefined) return { bgm: 1, sfx: 1 };
  const o = requireObj(value, "invalid_audio_settings");
  if (!isVolume(o.bgm) || !isVolume(o.sfx)) fail("invalid_audio_settings");
  return { bgm: o.bgm, sfx: o.sfx };
}

/** Cross-field consistency: each committed day has exactly one matching serviceDays entry (double-commit guard). */
function crossCheck(shop: PersistedShopState, calendar: CalendarState): void {
  for (const [day, record] of Object.entries(calendar.dayRecords)) {
    // day keys are canonical integers (validated by parseDayKey)
    if (record.serviceStatus !== "committed") continue;
    const sales = shop.serviceDays[Number(day)];
    if (!sales || sales.transactionId !== record.salesTransactionId) fail("inconsistent_day_record");
  }
  for (const [day, sales] of Object.entries(shop.serviceDays)) {
    const record = calendar.dayRecords[Number(day)];
    if (!record || record.serviceStatus !== "committed" || record.salesTransactionId !== sales.transactionId) {
      fail("inconsistent_day_record");
    }
  }
}
