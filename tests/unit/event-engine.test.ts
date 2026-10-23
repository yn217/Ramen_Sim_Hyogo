import { describe, expect, it } from "vitest";
import { EventEngine, type EventState } from "../../src/systems/events/event-engine.js";

const state = (): EventState => ({ completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0 });

describe("EventEngine", () => {
  it("applies dialogue/objective rewards atomically and only once", () => {
    const current = state();
    const engine = new EventEngine(current);
    const event = { id: "HYO-1", objective: { type: "dialogue_complete" as const, dialogueId: "dlg-1" }, rewards: [
      { kind: "unlockIngredient" as const, id: "ingredient.onion" },
      { kind: "unlockTechnique" as const, id: "tech.roast" },
      { kind: "money" as const, amount: 100 },
    ] };
    expect(engine.complete(event, "occ-1").reason).toBe("objective_not_met");
    expect(engine.complete(event, "occ-1", { completedDialogues: ["dlg-1"] }).applied).toBe(true);
    expect(engine.complete(event, "occ-1", { completedDialogues: ["dlg-1"] }).reason).toBe("already_applied");
    expect(current.money).toBe(0);
    expect(engine.getState().money).toBe(100);
    expect(engine.getState().ingredientUnlockGameDays?.["ingredient.onion"]).toBeUndefined();
  });

  it("records the first known game day for newly unlocked knowledge without overwriting it", () => {
    const engine = new EventEngine(state());
    const event = { id: "ONION", rewards: [{ kind: "unlockIngredient" as const, id: "ingredient.onion" }, { kind: "unlockTechnique" as const, id: "tech.roast" }] };
    expect(engine.complete(event, "first", { gameDay: 4 }).applied).toBe(true);
    expect(engine.complete({ id: "ONION-AGAIN", repeat: { mode: "seasonal" }, rewards: [{ kind: "unlockIngredient" as const, id: "ingredient.onion" }] }, "second", { gameDay: 9 }).applied).toBe(true);
    expect(engine.getState().ingredientUnlockGameDays?.["ingredient.onion"]).toBe(4);
    expect(engine.getState().techniqueUnlockGameDays?.["tech.roast"]).toBe(4);
  });

  it("rejects an invalid game day without granting rewards", () => {
    const engine = new EventEngine(state());
    expect(engine.complete({ id: "ONION", rewards: [{ kind: "unlockIngredient", id: "ingredient.onion" }] }, "one", { gameDay: 0 }).reason).toBe("invalid_game_day");
    expect(engine.getState().unlockedIngredientIds).toEqual([]);
  });

  it("does not impose a region order through requirements", () => {
    const current = state();
    const engine = new EventEngine(current);
    const result = engine.complete({ id: "REGION-S", requiresCompleted: ["PROLOGUE"], rewards: [] }, "visit-1", { completedEventIds: ["PROLOGUE"] });
    expect(result.applied).toBe(true);
  });

  it("keeps occurrence history across a seasonal reload", () => {
    const first = new EventEngine(state()).complete({ id: "SEA", repeat: { mode: "seasonal" }, rewards: [{ kind: "money", amount: 5 }] }, "2026:spring");
    const reloaded = new EventEngine(first.state);
    expect(reloaded.complete({ id: "SEA", repeat: { mode: "seasonal" }, rewards: [{ kind: "money", amount: 5 }] }, "2026:spring").reason).toBe("already_applied");
    expect(reloaded.complete({ id: "SEA", repeat: { mode: "seasonal" }, rewards: [{ kind: "money", amount: 5 }] }, "2027:spring").applied).toBe(true);
  });

  it("requires the actual recipe or contest operation", () => {
    const engine = new EventEngine(state());
    expect(engine.complete({ id: "COOK", objective: { type: "recipe_experiment", techniqueId: "tech.roast" } }, "1").reason).toBe("objective_not_met");
    expect(engine.complete({ id: "CONTEST", objective: { type: "contest_entry", contestId: "contest.five_land" } }, "1", { completedContestEntries: ["contest.five_land"] }).applied).toBe(true);
  });

  it("rejects invalid money without changing state", () => {
    const engine = new EventEngine(state());
    for (const amount of [Number.NaN, 0.5, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      const result = engine.complete({ id: `BAD-${String(amount)}`, rewards: [{ kind: "money", amount }] }, `occ-${String(amount)}`);
      expect(result.reason).toBe("invalid_reward");
      expect(result.state.money).toBe(0);
      expect(result.state.occurrenceHistory).toEqual([]);
    }
  });

  it("rejects money rewards whose total would exceed the safe integer range", () => {
    const engine = new EventEngine({ ...state(), money: Number.MAX_SAFE_INTEGER });
    const result = engine.complete({ id: "OVERFLOW", rewards: [{ kind: "money", amount: 1 }] }, "overflow");
    expect(result).toMatchObject({ applied: false, reason: "invalid_reward", state: { money: Number.MAX_SAFE_INTEGER, completedEventIds: [], occurrenceHistory: [] } });
    expect(engine.getState().money).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("rejects combined safe rewards when their sum is unsafe", () => {
    const engine = new EventEngine(state());
    const result = engine.complete({ id: "SUM-OVERFLOW", rewards: [
      { kind: "money", amount: Number.MAX_SAFE_INTEGER },
      { kind: "money", amount: 1 },
    ] }, "sum-overflow");
    expect(result.reason).toBe("invalid_reward");
    expect(engine.getState()).toMatchObject({ money: 0, completedEventIds: [], occurrenceHistory: [] });
  });
});
