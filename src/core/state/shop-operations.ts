/**
 * Bridge between GameState and the pure economy domain (ShopState).
 *
 * Ownership rule: money and ingredient stock are owned ONLY by GameState.inventory.
 * ShopState.money / ShopState.quantities are derived views built here for the
 * duration of one commit and written back to inventory. The optional
 * shopOperations field holds only what inventory does not own (fame, reputation,
 * the served-day ledger). Never persist a second money or quantities copy.
 */
import type { ShopState, ServiceDayResult } from "../../systems/economy/customer-service.js";
import type { ShopSimulation } from "../../systems/economy/shop-simulation.js";
import { NEXT_PHASE, type DayPhase } from "../../systems/day/game-calendar.js";
import type { GameState } from "./types.js";

/**
 * JSON-safe summary of one closed day. Deliberately has no money fields
 * (money lives only in GameState.inventory). Fame and reputation are kept as
 * before/after pairs for the day's result screen.
 */
export interface ShopDaySummary {
  gameDay: number;
  /** "none" means the day closed without a COMMIT_SERVICE_DAY result (0 customers). */
  serviceStatus: "committed" | "none";
  salesTransactionId?: string;
  closeTransactionId: string;
  servedCount: number;
  unservedCount: number;
  revenue: number;
  costOfGoods: number;
  profit: number;
  fameBefore: number;
  fameAfter: number;
  /**
   * null when the value cannot be recovered: the domain clamps reputation at 0
   * (max(0, before + delta)), so a result of 0 with a negative delta hides the prior value.
   */
  reputationBefore: number | null;
  reputationAfter: number;
  reputationDelta: number;
  /** Net stock change per ingredient for the day (<= 0). */
  stockDelta: Record<string, number>;
  feedbackKeys: string[];
}

export interface ShopOperationsState {
  fame: number;
  reputation: number;
  serviceDays: Record<number, ServiceDayResult>;
  /**
   * Closed-day summaries keyed by gameDay, written only by CLOSE_DAY.
   * Optional: saves created before CLOSE_DAY existed omit it.
   */
  dayRecords?: Record<number, ShopDaySummary>;
  /**
   * Current day phase. Omitted (legacy saves, and games that never issue ADVANCE_PHASE) means "explore".
   * When present, COMMIT_SERVICE_DAY requires "service" and CLOSE_DAY requires "result".
   * The game day itself stays in GameState.gameDay; this field holds only the phase.
   */
  phase?: DayPhase;
}

export const emptyShopOperations = (): ShopOperationsState => ({ fame: 0, reputation: 0, serviceDays: {} });

/** Phase in effect; an omitted phase is explore. */
export function dayPhaseOf(state: GameState): DayPhase {
  return state.shopOperations?.phase ?? "explore";
}

/**
 * Allowed ADVANCE_PHASE step. The calendar's explore -> research -> service rule is reused,
 * and service -> result is added here because the calendar leaves it to runNightService.
 * result -> explore is only possible through CLOSE_DAY.
 */
export function nextDayPhase(from: DayPhase): DayPhase | undefined {
  if (from === "service") return "result";
  return NEXT_PHASE[from];
}

export type CloseDayOutcome =
  | { ok: true; code: "applied"; gameDay: number; shopOperations: ShopOperationsState; summary: ShopDaySummary }
  | { ok: true; code: "already_applied" }
  | { ok: false; code: string };

/**
 * Pure close of the current game day. Builds the day summary from the day's
 * service result (or a zero-customer summary when none exists) and advances
 * the game day by one. Does not read or write money or stock.
 *
 * Not runNightService / CalendarState: the phase state machine
 * (explore -> research -> service -> result) is intentionally not connected to
 * GameState yet. Only the service ledger and the day counter are wired here.
 */
export function closeServiceDay(
  state: GameState,
  gameDay: number,
  closeTransactionId: string,
  service?: Pick<ShopSimulation, "costOfIngredients">,
): CloseDayOutcome {
  if (!Number.isSafeInteger(gameDay) || gameDay < 1) return { ok: false, code: "invalid_day" };
  const operations = state.shopOperations ?? emptyShopOperations();
  const existing = operations.dayRecords?.[gameDay];
  if (gameDay !== state.gameDay) {
    // The day just closed is repeated (e.g. a new commandId for the same day): report it as already applied.
    if (gameDay === state.gameDay - 1 && existing) return { ok: true, code: "already_applied" };
    return { ok: false, code: "wrong_day" };
  }
  if (existing) return { ok: false, code: "day_already_closed" };
  // Only enforced when a phase has been set explicitly; legacy games close without it.
  if (operations.phase !== undefined && operations.phase !== "result") return { ok: false, code: "wrong_phase" };

  const sales = operations.serviceDays[gameDay];
  if (sales && !service) return { ok: false, code: "service_simulation_unavailable" };

  let summary: ShopDaySummary;
  if (sales && service) {
    const servedCount = sales.served.reduce((sum, order) => sum + order.quantity, 0);
    const unservedCount = sales.unserved.reduce((sum, order) => sum + order.quantity, 0);
    const costOfGoods = service.costOfIngredients(sales.ingredientConsumed);
    const stockDelta: Record<string, number> = {};
    for (const [ingredientId, used] of Object.entries(sales.ingredientConsumed)) stockDelta[ingredientId] = -used;
    summary = {
      gameDay,
      serviceStatus: "committed",
      salesTransactionId: sales.transactionId,
      closeTransactionId,
      servedCount,
      unservedCount,
      revenue: sales.revenue,
      costOfGoods,
      profit: sales.revenue - costOfGoods,
      fameBefore: operations.fame - sales.fameDelta,
      fameAfter: operations.fame,
      // Fame delta is never negative, so fame has no clamp and its before value is exact.
      reputationBefore: operations.reputation === 0 && sales.reputationDelta < 0 ? null : operations.reputation - sales.reputationDelta,
      reputationAfter: operations.reputation,
      reputationDelta: sales.reputationDelta,
      stockDelta,
      feedbackKeys: sales.feedback.map((entry) => entry.textKey),
    };
  } else {
    summary = {
      gameDay,
      serviceStatus: "none",
      closeTransactionId,
      servedCount: 0,
      unservedCount: 0,
      revenue: 0,
      costOfGoods: 0,
      profit: 0,
      fameBefore: operations.fame,
      fameAfter: operations.fame,
      reputationBefore: operations.reputation,
      reputationAfter: operations.reputation,
      reputationDelta: 0,
      stockDelta: {},
      feedbackKeys: [],
    };
  }

  return {
    ok: true,
    code: "applied",
    gameDay: gameDay + 1,
    shopOperations: {
      ...operations,
      dayRecords: { ...operations.dayRecords, [gameDay]: summary },
      // The next day starts in explore. Left absent when no phase was ever set.
      ...(operations.phase !== undefined ? { phase: "explore" as const } : {}),
    },
    summary,
  };
}

/** Read-only projection of GameState into the domain's ShopState. Does not mutate input. */
export function toShopView(state: GameState): ShopState {
  const operations = state.shopOperations ?? emptyShopOperations();
  return {
    money: state.inventory.money,
    quantities: { ...state.inventory.quantities },
    fame: operations.fame,
    reputation: operations.reputation,
    serviceDays: structuredClone(operations.serviceDays),
  };
}

/**
 * Returns the inventory and shopOperations that result from a committed ShopState.
 * Non-tradeable quantities are reduced by the amount consumed, never below zero,
 * mirroring consumeRecipe so that nonTradeable <= owned still holds.
 */
export function fromShopView(state: GameState, shop: ShopState): Pick<GameState, "inventory" | "shopOperations"> {
  const nonTradeable: Record<string, number> = { ...(state.inventory.nonTradeableQuantities ?? {}) };
  for (const [id, before] of Object.entries(state.inventory.quantities)) {
    const after = shop.quantities[id] ?? 0;
    const used = Math.max(0, before - after);
    if (used > 0) nonTradeable[id] = Math.max(0, (nonTradeable[id] ?? 0) - used);
  }
  return {
    inventory: {
      ...state.inventory,
      money: shop.money,
      quantities: { ...shop.quantities },
      nonTradeableQuantities: nonTradeable,
    },
    shopOperations: {
      // Spread keeps optional fields (dayRecords written by CLOSE_DAY) intact across COMMIT_SERVICE_DAY.
      ...state.shopOperations,
      fame: shop.fame,
      reputation: shop.reputation,
      serviceDays: structuredClone(shop.serviceDays),
    },
  };
}
