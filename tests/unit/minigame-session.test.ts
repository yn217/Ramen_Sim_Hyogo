import { describe, expect, it } from "vitest";
import {
  applyInput,
  cancelSession,
  completeSession,
  createSession,
  replaySession,
  startSession,
  validateDefinition,
  type MiniGameDefinition,
  type MiniGameInput,
  type MiniGameSession,
} from "../../src/systems/minigames/domain.js";
import {
  evaluateRecipe,
  emptyRecipe,
  addTopping,
  applyTechnique,
  type Ingredient,
  type Recipe,
  type Technique,
} from "../../src/systems/cooking/domain.js";

// テスト専用の最小定義。実ゲームの内容ではない。
interface TallyState {
  hits: number;
  total: number;
}

const tally: MiniGameDefinition<TallyState> = {
  gameId: "test.tally",
  inputKinds: ["hit", "miss"],
  maxInputs: 10,
  initialState: () => ({ hits: 0, total: 0 }),
  reduce: (state, input) =>
    input.kind === "hit"
      ? { hits: state.hits + 1, total: state.total + (input.value ?? 1) }
      : state,
  isComplete: (state) => state.hits >= 3,
  score: (state) => state.total,
};

const hit = (seq: number, value?: number): MiniGameInput =>
  value === undefined ? { seq, kind: "hit" } : { seq, kind: "hit", value };
const miss = (seq: number): MiniGameInput => ({ seq, kind: "miss" });

function playing(): MiniGameSession<TallyState> {
  const created = createSession(tally, "s1");
  if (!created.ok) throw new Error(created.code);
  const started = startSession(created.value);
  if (!started.ok) throw new Error(started.code);
  return started.value;
}

describe("minigame definition and session lifecycle", () => {
  it("rejects invalid definitions", () => {
    expect(validateDefinition({ ...tally, gameId: "" })).toEqual({ ok: false, code: "invalid_definition" });
    expect(validateDefinition({ ...tally, gameId: "1bad" })).toEqual({ ok: false, code: "invalid_definition" });
    expect(validateDefinition({ ...tally, inputKinds: [] })).toEqual({ ok: false, code: "invalid_definition" });
    expect(validateDefinition({ ...tally, inputKinds: ["hit", "hit"] })).toEqual({ ok: false, code: "invalid_definition" });
    expect(validateDefinition({ ...tally, maxInputs: 0 })).toEqual({ ok: false, code: "invalid_definition" });
    expect(validateDefinition({ ...tally, maxInputs: 1.5 })).toEqual({ ok: false, code: "invalid_definition" });
    expect(validateDefinition(tally).ok).toBe(true);
  });

  it("rejects empty session ids and inputs before start", () => {
    expect(createSession(tally, "")).toEqual({ ok: false, code: "invalid_session_id" });
    const created = createSession(tally, "s1");
    if (!created.ok) throw new Error("setup");
    expect(applyInput(tally, created.value, hit(1))).toEqual({ ok: false, code: "invalid_status" });
    expect(completeSession(tally, created.value)).toEqual({ ok: false, code: "invalid_status" });
  });

  it("rejects malformed, unknown, out-of-order, duplicate and over-limit inputs without changing the session", () => {
    const session = playing();
    const bad: MiniGameInput[] = [
      { seq: 0, kind: "hit" },
      { seq: 1.5, kind: "hit" },
      { seq: 1, kind: "" },
      { seq: 1, kind: "unknown" },
      { seq: 1, kind: "hit", value: Number.NaN },
      { seq: 1, kind: "hit", value: Number.POSITIVE_INFINITY },
      { seq: 2, kind: "hit" },
    ];
    for (const input of bad) {
      const result = applyInput(tally, session, input);
      expect(result.ok).toBe(false);
    }
    expect(applyInput(tally, session, { seq: 1, kind: "hit" })).toMatchObject({ ok: true });
    const once = applyInput(tally, session, hit(1));
    if (!once.ok) throw new Error("setup");
    expect(applyInput(tally, once.value, hit(1))).toEqual({ ok: false, code: "input_out_of_order" });
    expect(applyInput(tally, once.value, hit(3))).toEqual({ ok: false, code: "input_out_of_order" });

    const limited: MiniGameDefinition<TallyState> = { ...tally, maxInputs: 1 };
    const created = createSession(limited, "s2");
    if (!created.ok) throw new Error("setup");
    const started = startSession(created.value);
    if (!started.ok) throw new Error("setup");
    const first = applyInput(limited, started.value, miss(1));
    if (!first.ok) throw new Error("setup");
    expect(applyInput(limited, first.value, miss(2))).toEqual({ ok: false, code: "input_limit_reached" });
  });

  it("refuses to complete an unfinished session and does not change it", () => {
    const session = playing();
    expect(completeSession(tally, session)).toEqual({ ok: false, code: "not_complete" });
    expect(session.status).toBe("playing");
  });

  it("completes deterministically from the input list", () => {
    const inputs = [hit(1, 5), miss(2), hit(3, 2), hit(4, 7)];
    const first = replaySession(tally, "s1", inputs);
    const second = replaySession(tally, "s1", inputs);
    expect(first).toEqual({ ok: true, value: { sessionId: "s1", gameId: "test.tally", completed: true, score: 14 } });
    expect(second).toEqual(first);
  });

  it("does not depend on input object identity or the order of previous replays", () => {
    const inputs = [hit(1, 1), hit(2, 2), hit(3, 3)];
    const a = replaySession(tally, "s9", inputs);
    replaySession(tally, "other", [hit(1, 100), hit(2, 100), hit(3, 100)]);
    const b = replaySession(tally, "s9", inputs.map((input) => ({ ...input })));
    expect(a).toEqual(b);
    expect(a).toEqual({ ok: true, value: { sessionId: "s9", gameId: "test.tally", completed: true, score: 6 } });
  });

  it("keeps previous session snapshots untouched when inputs are applied", () => {
    const session = playing();
    const before = JSON.stringify(session);
    const next = applyInput(tally, session, hit(1, 4));
    expect(next.ok).toBe(true);
    expect(JSON.stringify(session)).toBe(before);
  });

  it("cancel from ready or playing yields no score and cannot be completed afterwards", () => {
    const created = createSession(tally, "s3");
    if (!created.ok) throw new Error("setup");
    const cancelledReady = cancelSession(created.value);
    expect(cancelledReady).toEqual({
      ok: true,
      value: {
        session: expect.objectContaining({ status: "cancelled", sessionId: "s3" }),
        result: { sessionId: "s3", gameId: "test.tally", completed: false },
      },
    });

    const midway = applyInput(tally, playing(), hit(1, 9));
    if (!midway.ok) throw new Error("setup");
    const cancelled = cancelSession(midway.value);
    if (!cancelled.ok) throw new Error("setup");
    expect(cancelled.value.result).toEqual({ sessionId: "s1", gameId: "test.tally", completed: false });
    expect(cancelled.value.result).not.toHaveProperty("score");
    expect(completeSession(tally, cancelled.value.session)).toEqual({ ok: false, code: "invalid_status" });
    expect(cancelSession(cancelled.value.session)).toEqual({ ok: false, code: "invalid_status" });
  });

  it("does not change cooking results when a minigame is played, completed or cancelled", () => {
    const ingredients: Record<string, Ingredient> = {
      onion: { id: "onion", price: 10, flavor: { umami: 3, salt: 1, aroma: 2, texture: 1 }, compatibleTechniques: ["roast"] },
      broth: { id: "broth", price: 20, flavor: { umami: 5, salt: 2, aroma: 1, texture: 0 }, compatibleTechniques: [] },
    };
    const techniques: Record<string, Technique> = {
      roast: { id: "roast", flavorDelta: { aroma: 4, umami: 1 } },
    };
    let recipe: Recipe = addTopping(emptyRecipe(), 0, "onion");
    recipe = applyTechnique(recipe, 0, techniques.roast!, ingredients.onion!);
    const frozen = JSON.stringify(recipe);
    const scoreBefore = evaluateRecipe(recipe, ingredients, techniques);

    const completed = replaySession(tally, "s1", [hit(1, 50), hit(2, 50), hit(3, 50)]);
    expect(completed.ok).toBe(true);
    const cancelled = cancelSession(playing());
    expect(cancelled.ok).toBe(true);

    expect(JSON.stringify(recipe)).toBe(frozen);
    expect(evaluateRecipe(recipe, ingredients, techniques)).toEqual(scoreBefore);
  });
});
