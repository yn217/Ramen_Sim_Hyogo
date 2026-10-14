import questDocument from "../../../data/quests/quests.prototype.json" with { type: "json" };
import ja from "../../../locales/ja/quests.json" with { type: "json" };
import en from "../../../locales/en/quests.json" with { type: "json" };
import storyEvents from "../../../data/events/story-events.json" with { type: "json" };
import storyRegions from "../../../data/regions/story-regions.json" with { type: "json" };
import contests from "../../../data/contests/contests.json" with { type: "json" };
import techniques from "../../../data/techniques/catalog.prototype.json" with { type: "json" };
import { loadQuestCatalog } from "./quest-catalog.js";

export const PROTOTYPE_QUEST_DEFINITIONS = loadQuestCatalog(questDocument, { ja, en }, {
  eventIds: storyEvents.events.map(({ id }) => id),
  regionIds: storyRegions.regions.map(({ id }) => id),
  contestIds: contests.contests.map(({ id }) => id),
  techniqueIds: techniques.techniques.map(({ id }) => id),
});
