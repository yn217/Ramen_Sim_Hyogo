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
