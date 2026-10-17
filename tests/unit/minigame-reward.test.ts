import { describe, expect, it } from "vitest";
import {
  applyInput,
  cancelSession,
  commitAcquisitionReward,
  commitReward,
  completeSession,
  createSession,
  emptyRewardLedger,
  replaySession,
  startSession,
  type MiniGameDefinition,
  type MiniGameResult,
  type RewardPolicy,
} from "../../src/systems/minigames/domain.js";

interface CountState {
  count: number;
}

const counter: MiniGameDefinition<CountState> = {
  gameId: "test.counter",
  inputKinds: ["tap"],
  maxInputs: 5,
  initialState: () => ({ count: 0 }),
  reduce: (state) => ({ count: state.count + 1 }),
  isComplete: (state) => state.count >= 2,
  score: (state) => state.count * 10,
};

const policy: RewardPolicy = (result) => [{ kind: "point", amount: result.score ?? 0 }];

const completedResult = (sessionId = "s1"): MiniGameResult => {
  const replay = replaySession(counter, sessionId, [
    { seq: 1, kind: "tap" },
    { seq: 2, kind: "tap" },
  ]);
  if (!replay.ok) throw new Error(replay.code);
  return replay.value;
};

const completedAcquisition = () => {
  const context = { eventId: "PRO001", ingredientId: "ingredient.noodles" };
  const created = createSession(counter, "acquisition-session-1", context);
  if (!created.ok) throw new Error("setup");
  const started = startSession(created.value);
  if (!started.ok) throw new Error("setup");
  const first = applyInput(counter, started.value, { seq: 1, kind: "tap" });
  if (!first.ok) throw new Error("setup");
  const second = applyInput(counter, first.value, { seq: 2, kind: "tap" });
  if (!second.ok) throw new Error("setup");
  const completed = completeSession(counter, second.value);
  if (!completed.ok) throw new Error("setup");
  return { context, ...completed.value };
};

describe("minigame reward commit", () => {
  it("keeps committed context and idempotency independent of later caller mutations", () => {
    const { result } = completedAcquisition();
    const original = { ...result, context: { ...result.context! } };
    const first = commitReward(emptyRewardLedger(), "tx-context", result, counter.gameId, policy);
    if (!first.ok) throw new Error(first.code);

    Object.assign(result, { sessionId: "changed-session", score: 999 });
    Object.assign(result.context!, { eventId: "PRO002", ingredientId: "ingredient.changed" });

    expect(first.value.record.result).toEqual(original);
    expect(first.value.ledger.records["tx-context"]?.result).toEqual(original);
    expect(commitReward(first.value.ledger, "tx-context", original, counter.gameId, policy))
      .toMatchObject({ ok: true, value: { status: "already_applied" } });
    expect(commitReward(first.value.ledger, "tx-context", result, counter.gameId, policy))
      .toEqual({ ok: false, code: "transaction_conflict" });
  });

  it("isolates policy mutations, including retained context, from caller and persisted results", () => {
    const { result } = completedAcquisition();
    const original = { ...result, context: { ...result.context! } };
    let retained: MiniGameResult | undefined;
    const mutatingPolicy: RewardPolicy = (input) => {
      retained = input;
      const grants = policy(input);
      Object.assign(input, { sessionId: "policy-session", completed: false, score: 999 });
      Object.assign(input.context!, { eventId: "PRO002", ingredientId: "ingredient.changed" });
      return grants;
    };
    const first = commitReward(emptyRewardLedger(), "tx-policy", result, counter.gameId, mutatingPolicy);
    if (!first.ok) throw new Error(first.code);
    Object.assign(retained!.context!, { eventId: "PRO003" });

    expect(result).toEqual(original);
    expect(first.value.record).toMatchObject({ sessionId: original.sessionId, result: original, grants: policy(original) });
    expect(first.value.ledger.records["tx-policy"]?.result).toEqual(original);
    expect(commitReward(first.value.ledger, "tx-policy", result, counter.gameId, () => {
      throw new Error("retry must not invoke policy");
    })).toMatchObject({ ok: true, value: { status: "already_applied" } });
  });

  it("applies once and returns already_applied for the same transactionId and session", () => {
    const first = commitReward(emptyRewardLedger(), "tx-1", completedResult(), counter.gameId, policy);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.status).toBe("applied");
    expect(first.value.record.grants).toEqual([{ kind: "point", amount: 20 }]);

    let policyCalls = 0;
    const countingPolicy: RewardPolicy = (result) => {
      policyCalls++;
      return policy(result);
    };
    const second = commitReward(first.value.ledger, "tx-1", completedResult(), counter.gameId, countingPolicy);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.status).toBe("already_applied");
    expect(second.value.ledger).toBe(first.value.ledger);
    expect(second.value.record).toEqual(first.value.record);
    expect(policyCalls).toBe(0);
  });

  it("rejects a reused transactionId for a different session without changing the ledger", () => {
    const first = commitReward(emptyRewardLedger(), "tx-1", completedResult("s1"), counter.gameId, policy);
    if (!first.ok) throw new Error("setup");
    const conflict = commitReward(first.value.ledger, "tx-1", completedResult("s2"), counter.gameId, policy);
    expect(conflict).toEqual({ ok: false, code: "transaction_conflict" });
    expect(commitReward(first.value.ledger, "tx-1", { ...completedResult("s1"), score: 999 }, counter.gameId, policy))
      .toEqual({ ok: false, code: "transaction_conflict" });
    expect(first.value.ledger.records["tx-1"]?.sessionId).toBe("s1");
  });

  it("commits an acquisition only for the completed event, ingredient, and game context", () => {
    const acquisition = completedAcquisition();

    const committed = commitAcquisitionReward(emptyRewardLedger(), "PRO001:acquire-noodles", counter, acquisition.session, acquisition.result, {
      ...acquisition.context,
      gameId: counter.gameId,
    }, policy);
    expect(committed).toMatchObject({ ok: true, value: { status: "applied", record: { sessionId: "acquisition-session-1", gameId: "test.counter" } } });
    if (!committed.ok) throw new Error("setup");
    expect(commitAcquisitionReward(committed.value.ledger, "PRO001:acquire-noodles", counter, acquisition.session, acquisition.result, {
      ...acquisition.context,
      gameId: counter.gameId,
    }, policy)).toMatchObject({ ok: true, value: { status: "already_applied" } });
    expect(commitAcquisitionReward(emptyRewardLedger(), "wrong-event", counter, acquisition.session, acquisition.result, {
      eventId: "PRO002",
      ingredientId: acquisition.context.ingredientId,
      gameId: counter.gameId,
    }, policy)).toEqual({ ok: false, code: "invalid_result_context" });
    expect(commitAcquisitionReward(emptyRewardLedger(), "wrong-game", counter, acquisition.session, acquisition.result, {
      ...acquisition.context,
      gameId: "test.other",
    }, policy)).toEqual({ ok: false, code: "invalid_result_context" });
    expect(commitAcquisitionReward(emptyRewardLedger(), "forged-score", counter, acquisition.session, {
      ...acquisition.result,
      score: 999,
    }, { ...acquisition.context, gameId: counter.gameId }, policy)).toEqual({ ok: false, code: "invalid_result_context" });
  });

  it("preserves Story acquisition context through cancellation but rejects it for reward", () => {
    const created = createSession(counter, "cancelled-acquisition", { eventId: "PRO001", ingredientId: "ingredient.noodles" });
    if (!created.ok) throw new Error("setup");
    const cancelled = cancelSession(created.value);
    if (!cancelled.ok) throw new Error("setup");
    expect(cancelled.value.result).toEqual({
      sessionId: "cancelled-acquisition",
      gameId: "test.counter",
      context: { eventId: "PRO001", ingredientId: "ingredient.noodles" },
      completed: false,
    });
    expect(commitAcquisitionReward(emptyRewardLedger(), "cancelled", counter, cancelled.value.session, cancelled.value.result, {
      eventId: "PRO001",
      ingredientId: "ingredient.noodles",
      gameId: counter.gameId,
    }, policy)).toEqual({ ok: false, code: "not_completed_result" });
  });

  it("does not mutate the input ledger when committing", () => {
    const ledger = emptyRewardLedger();
    const before = JSON.stringify(ledger);
    const next = commitReward(ledger, "tx-2", completedResult("s2"), counter.gameId, policy);
    expect(next.ok).toBe(true);
    expect(JSON.stringify(ledger)).toBe(before);
  });

  it("does not grant rewards for cancelled, incomplete or score-less results", () => {
    const created = createSession(counter, "s3");
    if (!created.ok) throw new Error("setup");
    const started = startSession(created.value);
    if (!started.ok) throw new Error("setup");
    const cancelled = cancelSession(started.value);
    if (!cancelled.ok) throw new Error("setup");

    expect(commitReward(emptyRewardLedger(), "tx-c", cancelled.value.result, counter.gameId, policy))
      .toEqual({ ok: false, code: "not_completed_result" });
    expect(commitReward(emptyRewardLedger(), "tx-n", { sessionId: "s3", gameId: counter.gameId, completed: true }, counter.gameId, policy))
      .toEqual({ ok: false, code: "not_completed_result" });
  });

  it("refuses to complete an incomplete session, so no completed result can be produced for it", () => {
    const created = createSession(counter, "s5");
    if (!created.ok) throw new Error("setup");
    const started = startSession(created.value);
    if (!started.ok) throw new Error("setup");
    expect(completeSession(counter, started.value)).toEqual({ ok: false, code: "not_complete" });
  });

  it("rejects empty transactionIds and invalid grants atomically", () => {
    expect(commitReward(emptyRewardLedger(), "", completedResult(), counter.gameId, policy))
      .toEqual({ ok: false, code: "invalid_transaction_id" });

    const negative: RewardPolicy = () => [{ kind: "point", amount: -1 }];
    expect(commitReward(emptyRewardLedger(), "tx-x", completedResult(), counter.gameId, negative))
      .toEqual({ ok: false, code: "invalid_reward_grant" });

    const nan: RewardPolicy = () => [{ kind: "point", amount: Number.NaN }];
    expect(commitReward(emptyRewardLedger(), "tx-y", completedResult(), counter.gameId, nan))
      .toEqual({ ok: false, code: "invalid_reward_grant" });
  });

  it("returns the same reward for the same input list across repeated commits", () => {
    const a = commitReward(emptyRewardLedger(), "tx-d", completedResult(), counter.gameId, policy);
    const b = commitReward(emptyRewardLedger(), "tx-d", completedResult(), counter.gameId, policy);
    expect(a).toEqual(b);
  });
});
