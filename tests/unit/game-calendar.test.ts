import { describe, expect, it } from "vitest";
import {
  acquireWorkLock,
  advancePhase,
  closeDay,
  createCalendar,
  releaseWorkLock,
  type CalendarState,
  type DayRecord,
} from "../../src/systems/day/game-calendar.js";

const emptyRecord = (gameDay: number): DayRecord => ({
  gameDay,
  serviceStatus: "committed",
  servedCount: 0,
  unservedCount: 0,
  revenue: 0,
  costOfGoods: 0,
  profit: 0,
  moneyBefore: 0,
  moneyAfter: 0,
  stockDelta: {},
  fameDelta: 0,
  reputationDelta: 0,
  feedbackKeys: [],
});

const inService = (day = 1): CalendarState => {
  let state = createCalendar(day);
  state = (advancePhase(state, { requestId: "r1", gameDay: day, expected: "explore" }) as { state: CalendarState }).state;
  state = (advancePhase(state, { requestId: "r2", gameDay: day, expected: "research" }) as { state: CalendarState }).state;
  return state;
};

describe("createCalendar", () => {
  it("starts on the given day in explore with no locks", () => {
    expect(createCalendar(3)).toMatchObject({ gameDay: 3, phase: "explore", workLocks: [], dayRecords: {} });
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects invalid day %s", (day) => {
    expect(() => createCalendar(day)).toThrow("invalid_day");
  });
});

describe("advancePhase", () => {
  it("moves explore -> research -> service", () => {
    const toResearch = advancePhase(createCalendar(), { requestId: "a", gameDay: 1, expected: "explore" });
    expect(toResearch.ok && toResearch.state.phase).toBe("research");
    const toService = advancePhase(toResearch.state, { requestId: "b", gameDay: 1, expected: "research" });
    expect(toService.ok && toService.state.phase).toBe("service");
  });

  it("treats a repeated requestId as already applied and leaves state unchanged", () => {
    const first = advancePhase(createCalendar(), { requestId: "dup", gameDay: 1, expected: "explore" });
    if (!first.ok) throw new Error("expected ok");
    const again = advancePhase(first.state, { requestId: "dup", gameDay: 1, expected: "explore" });
    expect(again).toEqual({ ok: true, state: first.state, code: "already_applied" });
  });

  it("recognizes an earlier phase request replayed after a later transition", () => {
    const first = advancePhase(createCalendar(), { requestId: "explore-request", gameDay: 1, expected: "explore" });
    if (!first.ok) throw new Error("expected first transition");
    const second = advancePhase(first.state, { requestId: "research-request", gameDay: 1, expected: "research" });
    if (!second.ok) throw new Error("expected second transition");

    const replay = advancePhase(second.state, { requestId: "explore-request", gameDay: 1, expected: "explore" });
    expect(replay).toEqual({ ok: true, state: second.state, code: "already_applied" });
  });

  it("rejects reusing an applied request ID for a different transition", () => {
    const first = advancePhase(createCalendar(), { requestId: "reused", gameDay: 1, expected: "explore" });
    if (!first.ok) throw new Error("expected first transition");

    expect(advancePhase(first.state, { requestId: "reused", gameDay: 1, expected: "research" })).toEqual({
      ok: false,
      state: first.state,
      reason: "conflict",
    });
  });

  it("recognizes an applied phase request after its day has closed", () => {
    const first = advancePhase(createCalendar(), { requestId: "explore-request", gameDay: 1, expected: "explore" });
    if (!first.ok) throw new Error("expected first transition");
    const second = advancePhase(first.state, { requestId: "research-request", gameDay: 1, expected: "research" });
    if (!second.ok) throw new Error("expected second transition");
    const resultState: CalendarState = { ...second.state, phase: "result", dayRecords: { 1: emptyRecord(1) } };
    const closed = closeDay(resultState, { transactionId: "close-1", gameDay: 1 });
    if (!closed.ok) throw new Error("expected day close");

    const replay = advancePhase(closed.state, { requestId: "explore-request", gameDay: 1, expected: "explore" });
    expect(replay).toEqual({ ok: true, state: closed.state, code: "already_applied" });
  });

  it("rejects a stale expected phase without advancing", () => {
    const result = advancePhase(createCalendar(), { requestId: "x", gameDay: 1, expected: "service" });
    expect(result).toMatchObject({ ok: false, reason: "wrong_phase" });
  });

  it("rejects a request for another game day", () => {
    const result = advancePhase(createCalendar(2), { requestId: "x", gameDay: 1, expected: "explore" });
    expect(result).toMatchObject({ ok: false, reason: "wrong_day" });
  });

  it("does not advance while work is in progress", () => {
    const locked = acquireWorkLock(createCalendar(), "cooking");
    const result = advancePhase(locked, { requestId: "x", gameDay: 1, expected: "explore" });
    expect(result).toMatchObject({ ok: false, reason: "work_in_progress" });
    const released = releaseWorkLock(locked, "cooking");
    expect(advancePhase(released, { requestId: "x", gameDay: 1, expected: "explore" }).ok).toBe(true);
  });
});

describe("work locks", () => {
  it("is idempotent for the same lock id and release of an absent id is a no-op", () => {
    const once = acquireWorkLock(createCalendar(), "cooking");
    const twice = acquireWorkLock(once, "cooking");
    expect(twice.workLocks).toEqual(["cooking"]);
    expect(releaseWorkLock(createCalendar(), "missing")).toEqual(createCalendar());
  });

  it("rejects an empty lock id", () => {
    expect(() => acquireWorkLock(createCalendar(), "")).toThrow();
  });
});

describe("closeDay", () => {
  it("refuses to close before the day has a result record", () => {
    expect(closeDay(inService(), { transactionId: "t", gameDay: 1 })).toMatchObject({ ok: false, reason: "wrong_phase" });
  });

  it("closes a day with a result, advances the game day once, and is idempotent per transactionId", () => {
    const state: CalendarState = { ...inService(), phase: "result", dayRecords: { 1: emptyRecord(1) } };
    const closed = closeDay(state, { transactionId: "end-1", gameDay: 1 });
    expect(closed.ok && closed.state).toMatchObject({ gameDay: 2, phase: "explore", closedDays: { 1: "end-1" } });
    if (!closed.ok) throw new Error("expected ok");
    const again = closeDay(closed.state, { transactionId: "end-1", gameDay: 1 });
    expect(again).toEqual({ ok: true, state: closed.state, code: "already_applied" });
  });

  it("reports a conflict when the same day is closed with a different transactionId", () => {
    const state: CalendarState = { ...inService(), phase: "result", dayRecords: { 1: emptyRecord(1) } };
    const closed = closeDay(state, { transactionId: "end-1", gameDay: 1 });
    if (!closed.ok) throw new Error("expected ok");
    expect(closeDay(closed.state, { transactionId: "other", gameDay: 1 })).toMatchObject({ ok: false, reason: "conflict" });
  });

  it("rejects closing while work is in progress", () => {
    const state: CalendarState = { ...inService(), phase: "result", dayRecords: { 1: emptyRecord(1) }, workLocks: ["cooking"] };
    expect(closeDay(state, { transactionId: "t", gameDay: 1 })).toMatchObject({ ok: false, reason: "work_in_progress" });
  });

  it("rejects closing a day that is not the current day", () => {
    const state: CalendarState = { ...inService(), phase: "result", dayRecords: { 1: emptyRecord(1) } };
    expect(closeDay(state, { transactionId: "t", gameDay: 5 })).toMatchObject({ ok: false, reason: "wrong_day" });
  });
});
