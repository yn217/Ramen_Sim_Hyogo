/**
 * DAY01 day cycle orchestration (pure domain).
 *
 * runNightService is the "service -> result" transition: it applies the
 * shop's sales through ShopSimulation (ECO01, which reuses CUSTOMER01) and
 * records a DayRecord on the calendar.
 *
 * Interpretation notes (minimal, per spec ambiguity):
 * - Zero-customer days are normal: they commit an empty sale and complete.
 * - Failure policy: if the sales commit throws (invalid state, overflow, or
 *   any domain error), the shop state is left unchanged, the DayRecord is
 *   stored with serviceStatus "failed" and reasonCode, and the calendar still
 *   moves to "result" so the day can be closed. A deterministic failure
 *   therefore cannot soft-lock progression. The failure is visible in the
 *   result record and must be surfaced by the UI.
 * - Idempotency: a repeated runNightService for a day that already has a
 *   DayRecord returns the stored record and the unchanged states.
 */
import type { ShopState } from "../economy/customer-service.js";
import type { DailySalesRecord, ShopSimulation } from "../economy/shop-simulation.js";
import type { CalendarState, DayRecord } from "./game-calendar.js";

export interface NightServiceRequest {
  seed: string;
  menuRevision: number;
}

export interface NightServiceOutcome {
  calendar: CalendarState;
  shop: ShopState;
  /** Undefined only when the calendar refused service (states returned unchanged). */
  record: DayRecord | undefined;
  /** "already_applied" when this day's record already existed. */
  code: "applied" | "already_applied" | "rejected";
  rejected?: "wrong_phase" | "work_in_progress";
}

function fromSales(sales: DailySalesRecord, moneyBefore: number, moneyAfter: number): DayRecord {
  return {
    gameDay: sales.gameDay,
    serviceStatus: "committed",
    salesTransactionId: sales.transactionId,
    servedCount: sales.servedCount,
    unservedCount: sales.unservedCount,
    revenue: sales.revenue,
    costOfGoods: sales.costOfGoods,
    profit: sales.profit,
    moneyBefore,
    moneyAfter,
    stockDelta: { ...sales.stockDelta },
    fameDelta: sales.fameDelta,
    reputationDelta: sales.reputationDelta,
    feedbackKeys: sales.feedback.map((entry) => entry.textKey),
  };
}

function failedRecord(gameDay: number, money: number, reasonCode: string): DayRecord {
  return {
    gameDay,
    serviceStatus: "failed",
    reasonCode,
    servedCount: 0,
    unservedCount: 0,
    revenue: 0,
    costOfGoods: 0,
    profit: 0,
    moneyBefore: money,
    moneyAfter: money,
    stockDelta: {},
    fameDelta: 0,
    reputationDelta: 0,
    feedbackKeys: [],
  };
}

export function runNightService(
  calendar: CalendarState,
  shop: ShopState,
  simulation: ShopSimulation,
  request: NightServiceRequest,
): NightServiceOutcome {
  const existing = calendar.dayRecords[calendar.gameDay];
  if (existing) {
    return { calendar, shop, record: existing, code: "already_applied" };
  }
  if (calendar.workLocks.length > 0) {
    return { calendar, shop, record: undefined, code: "rejected", rejected: "work_in_progress" };
  }
  if (calendar.phase !== "service") {
    return { calendar, shop, record: undefined, code: "rejected", rejected: "wrong_phase" };
  }

  const gameDay = calendar.gameDay;
  let record: DayRecord;
  let nextShop = shop;
  try {
    const plan = simulation.planDay({ gameDay, menuRevision: request.menuRevision, seed: request.seed, state: shop });
    const outcome = simulation.commit(shop, plan);
    nextShop = outcome.state;
    record = fromSales(outcome.record, shop.money, outcome.state.money);
  } catch (error) {
    const reasonCode = error instanceof Error && error.message ? error.message : "unknown_error";
    record = failedRecord(gameDay, shop.money, reasonCode);
    nextShop = shop;
  }

  const nextCalendar: CalendarState = {
    ...calendar,
    phase: "result",
    dayRecords: { ...calendar.dayRecords, [gameDay]: record },
  };
  return { calendar: nextCalendar, shop: nextShop, record, code: "applied" };
}
