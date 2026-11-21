import acquisitionData from "../../../data/minigames/story-acquisitions.json" with { type: "json" };
import storyEventData from "../../../data/events/story-events.json" with { type: "json" };
import type { GameEvent } from "../../systems/events/event-engine.js";

export interface StoryAcquisitionDefinition {
  eventId: string;
  gameId: string;
  contextIngredientId: string;
  initialStock: Record<string, number>;
  backgroundAssetId?: string;
}

/** Shared typed event catalog: both the game transaction and its presentation use the same mapping. */
export const STORY_ACQUISITIONS: readonly StoryAcquisitionDefinition[] = acquisitionData.events;
const STORY_EVENTS = storyEventData.events as GameEvent[];

export function getStoryEvent(eventId: string): GameEvent | undefined {
  return STORY_EVENTS.find((event) => event.id === eventId);
}

/** Whether a canonical Story event actually grants this ingredient (independent of the optional bonus). */
export function storyEventUnlocksIngredient(eventId: string, ingredientId: string): boolean {
  return STORY_EVENTS.some((event) => event.id === eventId &&
    event.rewards?.some((reward) => reward.kind === "unlockIngredient" && reward.id === ingredientId));
}

export function findStoryAcquisition(eventId: string): StoryAcquisitionDefinition | undefined {
  return STORY_ACQUISITIONS.find((entry) => entry.eventId === eventId);
}

/** Optional bonus bundle; event unlocks are independent and do not reduce this reward. */
export function pendingStoryAcquisitionStock(
  acquisition: StoryAcquisitionDefinition,
  _unlockedIngredientIds: readonly string[] = [],
): Array<{ id: string; amount: number }> {
  return Object.entries(acquisition.initialStock)
    .map(([id, amount]) => ({ id, amount }));
}
