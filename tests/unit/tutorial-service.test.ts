import { describe, expect, it } from "vitest";
import { TutorialService, type TutorialStep } from "../../src/systems/tutorial/tutorial-service.js";
import type { GameState } from "../../src/core/state/types.js";

const state = { scene: "story" } as unknown as GameState;
const steps: TutorialStep[] = [
  { id: "dialogue", version: 1, contextScene: "story", promptTextKey: "tutorial.dialogue", completion: { type: "event_completed", key: "event.prologue" }, skippable: true, prerequisites: [] },
  { id: "taste", version: 1, contextScene: "cooking", promptTextKey: "tutorial.taste", completion: { type: "command_observed", key: "CONFIRM_TASTING" }, skippable: false, prerequisites: ["dialogue"] },
  { id: "map", version: 1, contextScene: "map", promptTextKey: "tutorial.map", completion: { type: "ui_confirm", key: "journal.opened" }, skippable: true, prerequisites: ["taste"] },
];
const create = (catalog = steps) => new TutorialService(catalog, undefined, { selectContextScene: (game) => (game as unknown as { scene: string }).scene });

describe("TutorialService", () => {
  it("waits for committed facts, prerequisites, and matching scene in catalog order", () => {
    const service = create();
    expect(service.next(state)?.id).toBe("dialogue");
    expect(() => service.complete("dialogue", state)).toThrow("tutorial_completion_condition_not_met");
    service.onUiConfirmed("event.prologue");
    expect(service.next(state)?.id).toBe("dialogue");
    expect(() => service.complete("dialogue", state)).toThrow("tutorial_completion_condition_not_met");
    service.onEventCompleted("event.prologue");
    expect(service.next(state)).toMatchObject({ id: "dialogue" });
    service.complete("dialogue", state);
    expect(service.next({ scene: "map" } as unknown as GameState)).toBeNull();
    expect(service.next({ scene: "cooking" } as unknown as GameState)?.id).toBe("taste");
    expect(() => service.complete("taste", { scene: "cooking" } as unknown as GameState)).toThrow("tutorial_completion_condition_not_met");
    service.onCommandCommitted({ type: "CONFIRM_TASTING", transactionId: "taste-1", recipeId: "r1", recipeRevision: 1 });
    expect(service.next({ scene: "cooking" } as unknown as GameState)).toMatchObject({ id: "taste" });
  });

  it("does not expose validated tutorial definitions through the next-step view", () => {
    const service = create();
    const visibleStep = service.next(state)!;

    // A presentation consumer may annotate or mutate its view; that must not
    // rewrite the service-owned completion contract after catalog validation.
    visibleStep.completion.key = "event.forged";
    visibleStep.prerequisites.push("taste");

    expect(service.next(state)).toMatchObject({
      id: "dialogue",
      completion: { type: "event_completed", key: "event.prologue" },
      prerequisites: [],
    });
    service.onEventCompleted("event.prologue");
    expect(service.complete("dialogue", state).completedStepIds).toEqual(["dialogue"]);
  });

  it("supports explicit UI-confirm steps without treating UI clicks as command completion", () => {
    const service = create([{ ...steps[2]!, prerequisites: [] }]);
    expect(service.next({ scene: "map" } as unknown as GameState)?.id).toBe("map");
    expect(() => service.complete("map", { scene: "map" } as unknown as GameState)).toThrow("tutorial_completion_condition_not_met");
    service.onUiConfirmed("journal.opened");
    expect(service.next({ scene: "map" } as unknown as GameState)?.id).toBe("map");
    expect(service.complete("map", { scene: "map" } as unknown as GameState).completedStepIds).toEqual(["map"]);
    expect(service.next({ scene: "map" } as unknown as GameState)).toBeNull();
  });

  it("enforces skippable policy and records skipped steps without repeating them", () => {
    const service = create();
    expect(() => service.skip("taste")).toThrow("tutorial_step_not_skippable");
    const saved = service.skip("dialogue");
    expect(saved.skippedStepIds).toEqual(["dialogue"]);
    expect(service.next(state)).toBeNull();
    expect(service.serialize().skippedStepIds).toEqual(["dialogue"]);
  });

  it("round-trips versioned progress and rejects malformed or incompatible saves", () => {
    const service = create();
    service.skip("dialogue");
    const encoded = service.serialize();
    expect(TutorialService.deserialize(encoded)).toEqual(encoded);
    expect(() => TutorialService.deserialize({ ...encoded, version: 2 })).toThrow("invalid_tutorial_progress");
    expect(() => TutorialService.deserialize({ ...encoded, completedStepIds: ["x", "x"] })).toThrow("invalid_tutorial_progress");
    expect(() => create().next(state, { version: 1, completedStepIds: ["not-in-catalog"], skippedStepIds: [] })).toThrow("unknown_tutorial_progress_step");
  });

  it("validates duplicate, unknown prerequisite, and cyclic catalog entries", () => {
    expect(() => create([steps[0]!, steps[0]!])).toThrow("invalid_or_duplicate_tutorial_step_id");
    expect(() => create([{ ...steps[0]!, prerequisites: ["missing"] }])).toThrow("unknown_tutorial_prerequisite");
    expect(() => create([
      { ...steps[0]!, prerequisites: ["other"] },
      { ...steps[1]!, id: "other", prerequisites: ["dialogue"] },
    ])).toThrow("tutorial_dependency_cycle");
  });

  it("rejects unknown command completion keys and out-of-order completion", () => {
    expect(() => create([{ ...steps[0]!, completion: { type: "command_observed", key: "BUY_BUTTON" } }])).toThrow("unknown_tutorial_command");
    const service = create();
    expect(() => service.complete("taste", { scene: "cooking" } as unknown as GameState)).toThrow("tutorial_step_not_ready");
  });
});
