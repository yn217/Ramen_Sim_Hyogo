import type { StoryRewardSummary } from "../../screens/story-map-session.js";

/**
 * Order and content of the reward reveal (Issue #83). Display only: the reward was already committed by the session before this
 * runs, so nothing here can add, remove or repeat a grant. Same summary in, same list out.
 */
export type RewardEntry =
  | { kind: "ingredient"; id: string }
  | { kind: "technique"; id: string }
  | { kind: "money"; amount: number };

export function rewardEntries(summary: StoryRewardSummary): RewardEntry[] {
  return [
    ...summary.ingredientIds.map((id): RewardEntry => ({ kind: "ingredient", id })),
    ...summary.techniqueIds.map((id): RewardEntry => ({ kind: "technique", id })),
    ...(summary.moneyDelta !== 0 ? [{ kind: "money", amount: summary.moneyDelta } as RewardEntry] : []),
  ];
}

export const REWARD_STEP_MS = 520;
/** How many entries are visible after `elapsedMs` (reduced motion shows everything at once). */
export const revealedCount = (total: number, elapsedMs: number, reducedMotion: boolean): number =>
  reducedMotion ? total : Math.min(total, Math.floor(elapsedMs / REWARD_STEP_MS) + 1);
