import type { ContestResult } from "../../systems/economy/contest-judge.js";
import { recordObjectiveFact, type StoryObjectiveFacts } from "./story-map-session.js";

/**
 * Turns real game results into the objective facts the story map reads. Pure and idempotent: the shell calls these from the
 * actual cooking / contest result and feeds the returned facts back to the map. The map itself never creates a fact.
 */

/** A submitted contest dish counts as an entry whatever its tier (docs/story/gameplay-hooks.md: no tier blocks the story). */
export function recordContestResult(facts: StoryObjectiveFacts, result: Pick<ContestResult, "contestId">): StoryObjectiveFacts {
  return recordObjectiveFact(facts, "contest_entry", result.contestId);
}

/** A technique applied through the real cooking flow counts as the recipe experiment for that technique id. */
export function recordTechniqueUse(facts: StoryObjectiveFacts, techniqueId: string): StoryObjectiveFacts {
  return recordObjectiveFact(facts, "recipe_experiment", techniqueId);
}

/**
 * Idempotent money hand-off. The story state's `money` only ever accumulates event rewards, so the shell stores how much of it
 * it has already paid into the real wallet (`credited`) and pays only the difference. Replaying onChange, reloading, or a
 * second tab can therefore never pay twice; a lower story total never takes money away.
 */
export function reconcileStoryMoney(storyMoney: number, credited: number): { credit: number; credited: number } {
  const credit = Math.max(0, Math.trunc(storyMoney) - Math.trunc(credited));
  return { credit, credited: Math.trunc(credited) + credit };
}
