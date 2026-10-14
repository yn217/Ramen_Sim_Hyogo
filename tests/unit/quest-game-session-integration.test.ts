import { expect, it } from "vitest";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { QuestDefinition, QuestFacts } from "../../src/systems/quests/quest-service.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const quests: QuestDefinition[] = [{
  id: "quest.first-region",
  titleKey: "quest.first_region.title",
  descriptionKey: "quest.first_region.description",
  type: "regional",
  prerequisiteIds: [],
  conditions: [{ kind: "regionVisit", regionId: "region.aoko" }],
}];
const facts: QuestFacts = { completedEventIds: [], visitedRegionIds: [], submittedContestIds: [], recipeActions: [] };

it("persists one optional tracked quest through the game session save/load boundary", () => {
  const savePort = new MemorySavePort();
  const factory = new GameSessionFactory({ savePort, questDefinitions: quests });
  const session = factory.start("new_game", catalog);

  session.trackQuest("quest.first-region");
  expect(session.snapshot.trackedQuestId).toBe("quest.first-region");
  expect(session.listQuests(facts)[0]).toMatchObject({ status: "active", progress: 0, target: 1 });
  expect(() => session.trackQuest("quest.missing")).toThrow("unknown_quest_id");

  session.save("quest-slot");
  const loaded = factory.start("continue", catalog, "quest-slot");
  expect(loaded.snapshot.trackedQuestId).toBe("quest.first-region");
  expect(loaded.listQuests({ ...facts, visitedRegionIds: ["region.aoko"] })[0]).toMatchObject({ status: "complete", progress: 1 });

  loaded.trackQuest(null);
  expect(loaded.snapshot.trackedQuestId).toBeNull();
  expect(loaded.listQuests(facts)[0]).toMatchObject({ status: "available" });
});
