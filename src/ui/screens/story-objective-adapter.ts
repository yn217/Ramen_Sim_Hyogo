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
