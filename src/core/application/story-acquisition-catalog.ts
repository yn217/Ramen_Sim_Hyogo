import acquisitionData from "../../../data/minigames/story-acquisitions.json" with { type: "json" };

export interface StoryAcquisitionDefinition {
  eventId: string;
  gameId: string;
  contextIngredientId: string;
  initialStock: Record<string, number>;
  backgroundAssetId?: string;
}

/** Shared typed event catalog: both the game transaction and its presentation use the same mapping. */
export const STORY_ACQUISITIONS: readonly StoryAcquisitionDefinition[] = acquisitionData.events;

export function findStoryAcquisition(eventId: string): StoryAcquisitionDefinition | undefined {
  return STORY_ACQUISITIONS.find((entry) => entry.eventId === eventId);
}

/** Grants only first-time unlocks, so the reward preview always matches the eventual atomic commit. */
export function pendingStoryAcquisitionStock(
  acquisition: StoryAcquisitionDefinition,
  unlockedIngredientIds: readonly string[],
): Array<{ id: string; amount: number }> {
  const unlocked = new Set(unlockedIngredientIds);
  return Object.entries(acquisition.initialStock)
    .filter(([id]) => !unlocked.has(id))
    .map(([id, amount]) => ({ id, amount }));
}
