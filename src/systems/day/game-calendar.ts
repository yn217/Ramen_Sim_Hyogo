/**
 * DAY01 GameCalendar (pure domain).
 *
 * Daily cycle: explore -> research -> service -> result -> next day's explore.
 * - Game day changes only through closeDay (explicit "end day" operation).
 *   Wall-clock time and UI animation never advance it.
 * - While any work lock is held (e.g. an open cooking session), phase
 *   transitions and day closing are refused with "work_in_progress".
 * - Every transition is keyed by a requestId/transactionId. Repeating the
 *   same request after it applied returns "already_applied" and leaves the
 *   state unchanged.
 *
 * Interpretation notes (minimal, per spec ambiguity):
 * - The spec does not define seasons in this module; season is not modelled.
 * - Work locks are session-scoped UI/controller flags. They should not be
 *   persisted; a loader should start with an empty list.
 * - The "service" -> "result" transition is performed by day-cycle.ts
 *   (runNightService), which records the DayRecord. This module only knows
 *   that the result phase follows service.
 */

export type DayPhase = "explore" | "research" | "service" | "result";

const DAY_PHASE_NAMES: readonly string[] = ["explore", "research", "service", "result"];

/** Runtime guard for a DayPhase value read from untrusted input (commands, saves). */
export function isDayPhase(value: unknown): value is DayPhase {
  return typeof value === "string" && DAY_PHASE_NAMES.includes(value);
}

export interface DayRecord {
  gameDay: number;
  serviceStatus: "committed" | "failed";
  /** Machine-readable reason when serviceStatus is "failed". */
  reasonCode?: string;
  salesTransactionId?: string;
  servedCount: number;
  unservedCount: number;
  revenue: number;
  costOfGoods: number;
  profit: number;
  moneyBefore: number;
  moneyAfter: number;
  stockDelta: Record<string, number>;
  fameDelta: number;
  reputationDelta: number;
  feedbackKeys: string[];
}

export interface CalendarState {
  gameDay: number;
  phase: DayPhase;
  workLocks: string[];
  /** requestId of the last phase transition applied on this day. */
  lastRequestId: string | null;
  /** Accepted phase requests across days, so delayed retries remain idempotent after save/load or day close. */
  appliedPhaseRequests?: AppliedPhaseRequest[];
  /** gameDay -> transactionId used to close it. */
  closedDays: Record<number, string>;
  /** gameDay -> result record for days whose service has finished. */
  dayRecords: Record<number, DayRecord>;
}

export interface AppliedPhaseRequest {
  readonly requestId: string;
  readonly gameDay: number;
  readonly expected: DayPhase;
}

export type CalendarCode = "applied" | "already_applied";

export type CalendarResult =
  | { ok: true; state: CalendarState; code: CalendarCode }
  | { ok: false; state: CalendarState; reason: CalendarRejection };

export type CalendarRejection =
  | "invalid_day"
  | "invalid_request_id"
  | "wrong_phase"
  | "work_in_progress"
  | "wrong_day"
  | "conflict";

export const FIRST_GAME_DAY = 1;

export function createCalendar(gameDay: number = FIRST_GAME_DAY): CalendarState {
  if (!Number.isSafeInteger(gameDay) || gameDay < 1) throw new Error("invalid_day");
  return { gameDay, phase: "explore", workLocks: [], lastRequestId: null, appliedPhaseRequests: [], closedDays: {}, dayRecords: {} };
}

/** Adds a work lock. Idempotent: locking the same id twice keeps one entry. */
export function acquireWorkLock(state: CalendarState, lockId: string): CalendarState {
  if (!lockId) throw new Error("invalid_work_lock");
  if (state.workLocks.includes(lockId)) return state;
  return { ...state, workLocks: [...state.workLocks, lockId] };
}

/** Releases a work lock. Releasing an absent id is a no-op. */
export function releaseWorkLock(state: CalendarState, lockId: string): CalendarState {
  if (!state.workLocks.includes(lockId)) return state;
  return { ...state, workLocks: state.workLocks.filter((id) => id !== lockId) };
}

export const NEXT_PHASE: Partial<Record<DayPhase, DayPhase>> = {
  explore: "research",
  research: "service",
};

/**
 * Moves explore -> research -> service. The service phase is entered here;
 * finishing it is done by runNightService. Use `expected` to guard against
 * stale UI requests.
 */
export function advancePhase(
  state: CalendarState,
  request: { requestId: string; gameDay: number; expected: DayPhase },
): CalendarResult {
  if (typeof request.requestId !== "string" || request.requestId.trim().length === 0) {
    return { ok: false, state, reason: "invalid_request_id" };
  }
  const priorRequest = state.appliedPhaseRequests?.find((entry) => entry.requestId === request.requestId);
  if (priorRequest) {
    return priorRequest.gameDay === request.gameDay && priorRequest.expected === request.expected
      ? { ok: true, state, code: "already_applied" }
      : { ok: false, state, reason: "conflict" };
  }
  if (request.gameDay !== state.gameDay) return { ok: false, state, reason: "wrong_day" };
  // Compatibility with older in-memory states and saves that only stored the most recent ID.
  if (state.lastRequestId === request.requestId) return { ok: true, state, code: "already_applied" };
  if (state.workLocks.length > 0) return { ok: false, state, reason: "work_in_progress" };
  if (state.phase !== request.expected) return { ok: false, state, reason: "wrong_phase" };
  const next = NEXT_PHASE[state.phase];
  if (!next) return { ok: false, state, reason: "wrong_phase" };
  return {
    ok: true,
    code: "applied",
    state: {
      ...state,
      phase: next,
      lastRequestId: request.requestId,
      appliedPhaseRequests: [...(state.appliedPhaseRequests ?? []), { requestId: request.requestId, gameDay: request.gameDay, expected: state.phase }],
    },
  };
}

/**
 * Closes the current day once its result exists (or it has been recorded).
 * Advances the game day by one and returns to explore. Idempotent per
 * (gameDay, transactionId).
 */
export function closeDay(
  state: CalendarState,
  request: { transactionId: string; gameDay: number },
): CalendarResult {
  const closedWith = state.closedDays[request.gameDay];
  if (closedWith !== undefined) {
    return closedWith === request.transactionId
      ? { ok: true, state, code: "already_applied" }
      : { ok: false, state, reason: "conflict" };
  }
  if (request.gameDay !== state.gameDay) return { ok: false, state, reason: "wrong_day" };
  if (state.workLocks.length > 0) return { ok: false, state, reason: "work_in_progress" };
  if (state.phase !== "result" || state.dayRecords[state.gameDay] === undefined) {
    return { ok: false, state, reason: "wrong_phase" };
  }
  return {
    ok: true,
    code: "applied",
    state: {
      gameDay: state.gameDay + 1,
      phase: "explore",
      workLocks: [],
      lastRequestId: null,
      appliedPhaseRequests: state.appliedPhaseRequests ?? [],
      closedDays: { ...state.closedDays, [request.gameDay]: request.transactionId },
      dayRecords: state.dayRecords,
    },
  };
}
