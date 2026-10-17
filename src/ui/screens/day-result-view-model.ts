/**
 * SCREEN01 day-result view model. Pure and framework-independent.
 *
 * - Input: GameState only. Closed-day rows come from shopOperations.dayRecords
 *   (written by CLOSE_DAY, one per closed day, including zero-customer and failed
 *   days).
 * - Pending row: the current game day, before CLOSE_DAY, is shown as a
 *   "pending-close" row built from shopOperations.serviceDays (the service result,
 *   or "no service" when the day reached the result phase without a commit).
 *   Cost and profit are null there because unit costs are not in GameState; the
 *   UI shows a notice that they are confirmed when the day ends.
 *   A day with a dayRecord never gets a pending row, so no day is shown twice.
 * - Money is read only from inventory (no second money copy). Fame/reputation
 *   come from shopOperations; a pending row derives fame "before" from the
 *   domain delta and omits the reputation "before" value.
 * - Output is read-only display data: localization keys + numbers + state.
 *   Strings are not formatted here.
 */
import type { GameState } from "../../core/state/types.js";
import type { ShopDaySummary } from "../../core/state/shop-operations.js";
import type { Order, ServiceDayResult } from "../../systems/economy/customer-service.js";

/** Static localization keys emitted by this view model (checked by tests). */
export const DAY_RESULT_VIEW_MODEL_KEYS = [
  "result.title",
  "result.empty",
  "result.status.committed",
  "result.status.none",
  "result.status.failed",
  "result.status.pendingClose",
  "result.status.pendingCloseNone",
  "result.pending.profitAfterClose",
  "result.failed.service_unavailable",
  "result.failed.insufficient_stock",
  "result.failed.unknown",
  "result.reaction.noCustomers",
  "result.reaction.noService",
] as const;

/**
 * Dynamic key patterns: data ids for names, and feedback text keys produced by
 * the customer domain (`customer.feedback.<archetypeId>.<band>`).
 */
export const DAY_RESULT_VIEW_MODEL_KEY_PATTERNS = [
  /^recipe\..+\.name$/,
  /^ingredient\..+\.name$/,
  /^customer\.archetype\..+\.name$/,
  /^customer\.feedback\..+\.(love|good|meh|poor)$/,
] as const;

export type DayResultViewModelStaticKey = (typeof DAY_RESULT_VIEW_MODEL_KEYS)[number];

/** Failure codes the screen knows how to explain; anything else maps to `unknown`. */
const KNOWN_FAILURE_CODES = ["service_unavailable", "insufficient_stock"] as const;

export type DayResultStatus = "committed" | "none" | "failed" | "pending-close";

export interface DayResultReactionView {
  textKey: string;
  archetypeId: string | null;
  /** `customer.archetype.<id>.name` when the customer type is known, otherwise null (reaction only). */
  archetypeNameKey: string | null;
  band: "love" | "good" | "meh" | "poor" | null;
  count: number;
}

export interface DayResultRowView {
  gameDay: number;
  status: DayResultStatus;
  statusKey:
    | "result.status.committed"
    | "result.status.none"
    | "result.status.failed"
    | "result.status.pendingClose"
    | "result.status.pendingCloseNone";
  /** Present only when status is failed. */
  failureReasonKey: "result.failed.service_unavailable" | "result.failed.insufficient_stock" | "result.failed.unknown" | null;
  /** True when no customer ordered that day (includes the status "none" days). */
  noCustomers: boolean;
  reactionNoticeKey: "result.reaction.noCustomers" | "result.reaction.noService" | null;
  servedCount: number;
  unservedCount: number;
  revenue: number;
  /** null while the day is pending-close (unit costs are not in GameState). */
  costOfGoods: number | null;
  /** null while the day is pending-close. */
  profit: number | null;
  /** Shown in place of cost and profit when they are null. */
  pendingNoticeKey: "result.pending.profitAfterClose" | null;
  fame: { before: number; after: number; delta: number };
  reputation: {
    /** null when the domain could not recover the prior value (clamped at 0), or it is not shown. */
    before: number | null;
    after: number;
    delta: number;
    /** False means the UI must omit the "before" side of the reputation display. */
    showBefore: boolean;
  };
  stockDelta: Array<{ ingredientId: string; nameKey: string; delta: number }>;
  soldRecipes: Array<{ recipeId: string; nameKey: string; quantity: number }>;
  customerReactions: DayResultReactionView[];
}

export interface DayResultViewModel {
  titleKey: "result.title";
  /** The game day currently in effect (the next day to be played after CLOSE_DAY). */
  currentGameDay: number;
  /**
   * Closed days ascending by gameDay, followed by at most one pending-close row
   * for the current day. Closed days include zero-customer and failed days.
   */
  days: DayResultRowView[];
  emptyKey: "result.empty" | null;
}

const FEEDBACK_KEY = /^customer\.feedback\.(.+)\.(love|good|meh|poor)$/;

/** Shape of a day record as stored. `serviceStatus` may carry "failed" in newer saves. */
type StoredDayRecord = Omit<ShopDaySummary, "serviceStatus"> & { serviceStatus: string; failureCode?: string };

const byKeyAsc = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function toStatus(raw: string): DayResultStatus {
  if (raw === "committed" || raw === "none") return raw;
  return "failed";
}

function toFailureReason(record: StoredDayRecord): DayResultRowView["failureReasonKey"] {
  const code = record.failureCode;
  if (code !== undefined && (KNOWN_FAILURE_CODES as readonly string[]).includes(code)) {
    return code === "service_unavailable" ? "result.failed.service_unavailable" : "result.failed.insufficient_stock";
  }
  return "result.failed.unknown";
}

/** One feedback entry. `customerTypeId` is set when it was matched to a served order, otherwise null. */
interface ReactionEntry {
  textKey: string;
  customerTypeId: string | null;
}

/**
 * Groups feedback by (customer type, reaction text) and counts each group.
 * The customer type comes from the matched order when available; otherwise it is
 * read from the feedback text key (`customer.feedback.<archetypeId>.<band>`), which
 * the domain builds from the same archetype id. Unknown keys get no customer type.
 */
function buildReactions(entries: readonly ReactionEntry[]): DayResultReactionView[] {
  const groups = new Map<string, { textKey: string; archetypeId: string | null; band: DayResultReactionView["band"]; count: number }>();
  for (const { textKey, customerTypeId } of entries) {
    const match = FEEDBACK_KEY.exec(textKey);
    const archetypeId = customerTypeId ?? match?.[1] ?? null;
    const groupKey = `${archetypeId ?? ""}\n${textKey}`;
    const existing = groups.get(groupKey);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(groupKey, {
        textKey,
        archetypeId,
        band: (match?.[2] as DayResultReactionView["band"] | undefined) ?? null,
        count: 1,
      });
    }
  }
  return [...groups.values()]
    .sort((a, b) => byKeyAsc(a.textKey, b.textKey) || byKeyAsc(a.archetypeId ?? "", b.archetypeId ?? ""))
    .map((group) => ({
      ...group,
      archetypeNameKey: group.archetypeId === null ? null : `customer.archetype.${group.archetypeId}.name`,
    }));
}

function buildSoldRecipes(served: readonly Order[]): DayResultRowView["soldRecipes"] {
  const soldByRecipe = new Map<string, number>();
  for (const order of served) soldByRecipe.set(order.recipeId, (soldByRecipe.get(order.recipeId) ?? 0) + order.quantity);
  return [...soldByRecipe.entries()]
    .sort(([a], [b]) => byKeyAsc(a, b))
    .map(([recipeId, quantity]) => ({ recipeId, nameKey: `recipe.${recipeId}.name`, quantity }));
}

/** Signed stock change per ingredient, sorted by id. Input is already a change (<= 0 for consumption). */
function buildStockDelta(delta: Record<string, number>): DayResultRowView["stockDelta"] {
  return Object.entries(delta)
    .sort(([a], [b]) => byKeyAsc(a, b))
    .map(([ingredientId, change]) => ({ ingredientId, nameKey: `ingredient.${ingredientId}.name`, delta: change }));
}

/** A service result stores consumption as a positive amount; the row shows it as a non-positive change. */
function consumptionAsDelta(consumed: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(consumed).map(([ingredientId, used]) => [ingredientId, -used]));
}

const sumQuantity = (orders: readonly Order[]): number => orders.reduce((sum, order) => sum + order.quantity, 0);

function buildRow(gameDay: number, record: StoredDayRecord, state: GameState): DayResultRowView {
  const status = toStatus(record.serviceStatus);
  const operations = state.shopOperations;
  const served = operations?.serviceDays[gameDay]?.served ?? [];
  const servedCount = record.servedCount;
  const unservedCount = record.unservedCount;
  const noCustomers = servedCount + unservedCount === 0;
  const reputationBefore = record.reputationBefore;
  return {
    gameDay,
    status,
    statusKey: status === "committed" ? "result.status.committed" : status === "none" ? "result.status.none" : "result.status.failed",
    failureReasonKey: status === "failed" ? toFailureReason(record) : null,
    noCustomers,
    reactionNoticeKey: status === "none" ? "result.reaction.noService" : noCustomers ? "result.reaction.noCustomers" : null,
    servedCount,
    unservedCount,
    revenue: record.revenue,
    costOfGoods: record.costOfGoods,
    profit: record.profit,
    pendingNoticeKey: null,
    fame: { before: record.fameBefore, after: record.fameAfter, delta: record.fameAfter - record.fameBefore },
    reputation: {
      before: reputationBefore,
      after: record.reputationAfter,
      delta: record.reputationDelta,
      showBefore: reputationBefore !== null,
    },
    stockDelta: buildStockDelta(record.stockDelta ?? {}),
    soldRecipes: buildSoldRecipes(served),
    // Closed-day records keep only the text keys (no order ids), so the type comes from the key.
    customerReactions: buildReactions((record.feedbackKeys ?? []).map((textKey) => ({ textKey, customerTypeId: null }))),
  };
}

/** Pending row for a committed service result that CLOSE_DAY has not closed yet. */
function buildCommittedPendingRow(gameDay: number, sales: ServiceDayResult, state: GameState): DayResultRowView {
  const fameAfter = state.shopOperations?.fame ?? 0;
  const reputationAfter = state.shopOperations?.reputation ?? 0;
  const servedCount = sumQuantity(sales.served);
  const unservedCount = sumQuantity(sales.unserved);
  const noCustomers = servedCount + unservedCount === 0;
  const servedTypeByOrderId = new Map(sales.served.map((order) => [order.orderId, order.customerTypeId] as const));
  return {
    gameDay,
    status: "pending-close",
    statusKey: "result.status.pendingClose",
    failureReasonKey: null,
    noCustomers,
    reactionNoticeKey: noCustomers ? "result.reaction.noCustomers" : null,
    servedCount,
    unservedCount,
    revenue: sales.revenue,
    costOfGoods: null,
    profit: null,
    pendingNoticeKey: "result.pending.profitAfterClose",
    fame: { before: fameAfter - sales.fameDelta, after: fameAfter, delta: sales.fameDelta },
    // The prior reputation is not used; only the change is shown.
    reputation: { before: null, after: reputationAfter, delta: sales.reputationDelta, showBefore: false },
    stockDelta: buildStockDelta(consumptionAsDelta(sales.ingredientConsumed)),
    soldRecipes: buildSoldRecipes(sales.served),
    customerReactions: buildReactions(
      sales.feedback.map((entry) => ({ textKey: entry.textKey, customerTypeId: servedTypeByOrderId.get(entry.orderId) ?? null })),
    ),
  };
}

/** Pending row for a day that reached the result phase without a service commit. */
function buildNoServicePendingRow(gameDay: number, state: GameState): DayResultRowView {
  const fame = state.shopOperations?.fame ?? 0;
  const reputation = state.shopOperations?.reputation ?? 0;
  return {
    gameDay,
    status: "pending-close",
    statusKey: "result.status.pendingCloseNone",
    failureReasonKey: null,
    noCustomers: true,
    reactionNoticeKey: "result.reaction.noService",
    servedCount: 0,
    unservedCount: 0,
    revenue: 0,
    costOfGoods: 0,
    profit: 0,
    pendingNoticeKey: null,
    fame: { before: fame, after: fame, delta: 0 },
    reputation: { before: reputation, after: reputation, delta: 0, showBefore: true },
    stockDelta: [],
    soldRecipes: [],
    customerReactions: [],
  };
}

/**
 * The current day's pending row, or null. Only the current game day can be pending,
 * because CLOSE_DAY closes exactly that day. Older service results without a record
 * (legacy saves) are not shown as pending.
 */
function buildPendingRow(state: GameState): DayResultRowView | null {
  const operations = state.shopOperations;
  if (!operations) return null;
  const gameDay = state.gameDay;
  if (operations.dayRecords?.[gameDay] !== undefined) return null;
  const sales = operations.serviceDays[gameDay];
  if (sales) return buildCommittedPendingRow(gameDay, sales, state);
  if (operations.phase === "result") return buildNoServicePendingRow(gameDay, state);
  return null;
}

/** Builds the day-result screen data. Pure; does not mutate state. */
export function buildDayResultViewModel(state: GameState): DayResultViewModel {
  const records = state.shopOperations?.dayRecords ?? {};
  const closed = Object.keys(records)
    .map(Number)
    .filter((day) => Number.isSafeInteger(day))
    .sort((a, b) => a - b)
    .map((day) => buildRow(day, records[day] as unknown as StoredDayRecord, state));
  const pending = buildPendingRow(state);
  const days = pending ? [...closed, pending] : closed;
  return {
    titleKey: "result.title",
    currentGameDay: state.gameDay,
    days,
    emptyKey: days.length === 0 ? "result.empty" : null,
  };
}
