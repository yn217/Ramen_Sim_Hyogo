import harvestConfig from "../../../data/minigames/harvest-timing.json" with { type: "json" };
import acquisitionData from "../../../data/minigames/story-acquisitions.json" with { type: "json" };
import { createHarvestTimingDefinition, loadHarvestTimingConfig } from "../../systems/minigames/harvest-timing.js";
import type { GameEvent, EventContext } from "../../systems/events/event-engine.js";
import type { GameSession } from "./game-session.js";
import { StoryAcquisitionSession } from "./story-acquisition-session.js";

/** Only user-approved event mappings are available. No invented stock for other events. */
export function createStoryHarvestAcquisition(game: Pick<GameSession, "commitStoryAcquisition" | "snapshot">,
  event: GameEvent, slotId: string, eventContext: EventContext = {}) {
  const mapping = acquisitionData.events.find((entry) => entry.eventId === event.id);
  if (!mapping) return undefined;
  const definition = createHarvestTimingDefinition(loadHarvestTimingConfig(harvestConfig));
  if (mapping.gameId !== definition.gameId) throw new Error("acquisition_game_mismatch");
  const unlocked = new Set(game.snapshot.storyProgress?.unlockedIngredientIds ?? []);
  return new StoryAcquisitionSession(game, {
    definition, event, slotId, eventContext, occurrenceId: "once",
    context: { eventId: event.id, ingredientId: mapping.contextIngredientId },
    rewardPolicy: () => Object.entries(mapping.initialStock).filter(([id]) => !unlocked.has(id))
      .map(([id, amount]) => ({ kind: `ingredient:${id}`, amount })),
  });
}
