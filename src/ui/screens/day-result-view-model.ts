/**
 * SCREEN01 day-result view model. Pure and framework-independent.
 *
 * - Input: GameState only. Rows come from shopOperations.dayRecords (written by
 *   CLOSE_DAY, one per closed day, including zero-customer and failed days) and
 *   the per-day service results in shopOperations.serviceDays.
 * - Money is read only from inventory (no second money copy). Fame/reputation
 *   come from shopOperations as before/after pairs recorded by the domain.
 * - Output is read-only display data: localization keys + numbers + state.
 *   Strings are not formatted here.
 */
import type { GameState } from "../../core/state/types.js";
import type { ShopDaySummary } from "../../core/state/shop-operations.js";

/** Static localization keys emitted by this view model (checked by tests). */
export const DAY_RESULT_VIEW_MODEL_KEYS = [
  "result.title",
  "result.empty",
  "result.status.committed",
  "result.status.none",
  "result.status.failed",
  "result.failed.service_unavailable",
  "result.failed.insufficient_stock",
  "result.failed.unknown",
  "result.reaction.noCustomers",
] as const;

/**
 * Dynamic key patterns: data ids for names, and feedback text keys produced by
 * the customer domain (`customer.feedback.<archetypeId>.<band>`).
 */
export const DAY_RESULT_VIEW_MODEL_KEY_PATTERNS = [
  /^recipe\.[^.]+\.name$/,
  /^ingredient\.[^.]+\.name$/,
  /^customer\.archetype\.[^.]+\.name$/,
  /^customer\.feedback\..+\.(love|good|meh|poor)$/,
] as const;

export type DayResultViewModelStaticKey = (typeof DAY_RESULT_VIEW_MODEL_KEYS)[number];

/** Failure codes the screen knows how to explain; anything else maps to `unknown`. */
const KNOWN_FAILURE_CODES = ["service_unavailable", "insufficient_stock"] as const;

export type DayResultStatus = "committed" | "none" | "failed";

export interface DayResultReactionView {
  textKey: string;
  archetypeId: string | null;
  band: "love" | "good" | "meh" | "poor" | null;
  count: number;
}

export interface DayResultRowView {
  gameDay: number;
  status: DayResultStatus;
  statusKey: "result.status.committed" | "result.status.none" | "result.status.failed";
  /** Present only when status is failed. */
  failureReasonKey: "result.failed.service_unavailable" | "result.failed.insufficient_stock" | "result.failed.unknown" | null;
  /** True when no customer ordered that day (includes the status "none" days). */
  noCustomers: boolean;
  reactionNoticeKey: "result.reaction.noCustomers" | null;
  servedCount: number;
  unservedCount: number;
  revenue: number;
  costOfGoods: number;
  profit: number;
  fame: { before: number; after: number; delta: number };
  reputation: {
    /** null when the domain could not recover the prior value (clamped at 0). */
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
  /** Closed days, ascending by gameDay. Includes zero-customer and failed days. */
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

function buildReactions(feedbackKeys: readonly string[]): DayResultReactionView[] {
  const counts = new Map<string, number>();
  for (const key of feedbackKeys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([a], [b]) => byKeyAsc(a, b))
    .map(([textKey, count]) => {
      const match = FEEDBACK_KEY.exec(textKey);
      return {
        textKey,
        archetypeId: match?.[1] ?? null,
        band: (match?.[2] as DayResultReactionView["band"] | undefined) ?? null,
        count,
      };
    });
}

function buildRow(gameDay: number, record: StoredDayRecord, state: GameState): DayResultRowView {
  const status = toStatus(record.serviceStatus);
  const operations = state.shopOperations;
  const served = operations?.serviceDays[gameDay]?.served ?? [];
  const soldByRecipe = new Map<string, number>();
  for (const order of served) soldByRecipe.set(order.recipeId, (soldByRecipe.get(order.recipeId) ?? 0) + order.quantity);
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
    reactionNoticeKey: noCustomers ? "result.reaction.noCustomers" : null,
    servedCount,
    unservedCount,
    revenue: record.revenue,
    costOfGoods: record.costOfGoods,
    profit: record.profit,
    fame: { before: record.fameBefore, after: record.fameAfter, delta: record.fameAfter - record.fameBefore },
    reputation: {
      before: reputationBefore,
      after: record.reputationAfter,
      delta: record.reputationDelta,
      showBefore: reputationBefore !== null,
    },
    stockDelta: Object.entries(record.stockDelta)
      .sort(([a], [b]) => byKeyAsc(a, b))
      .map(([ingredientId, delta]) => ({ ingredientId, nameKey: `ingredient.${ingredientId}.name`, delta })),
    soldRecipes: [...soldByRecipe.entries()]
      .sort(([a], [b]) => byKeyAsc(a, b))
      .map(([recipeId, quantity]) => ({ recipeId, nameKey: `recipe.${recipeId}.name`, quantity })),
    customerReactions: buildReactions(record.feedbackKeys),
  };
}

/** Builds the day-result screen data from closed-day records. Pure; does not mutate state. */
export function buildDayResultViewModel(state: GameState): DayResultViewModel {
  const records = state.shopOperations?.dayRecords ?? {};
  const days = Object.keys(records)
    .map(Number)
    .filter((day) => Number.isSafeInteger(day))
    .sort((a, b) => a - b)
    .map((day) => buildRow(day, records[day] as unknown as StoredDayRecord, state));
  return {
    titleKey: "result.title",
    currentGameDay: state.gameDay,
    days,
    emptyKey: days.length === 0 ? "result.empty" : null,
  };
}
