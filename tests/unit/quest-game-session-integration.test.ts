import { expect, it } from "vitest";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { QuestDefinition } from "../../src/systems/quests/quest-service.js";
import { ExplorationService } from "../../src/systems/map/exploration-service.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const quests: QuestDefinition[] = [
  {
    id: "quest.first-region",
    titleKey: "quest.first_region.title",
    descriptionKey: "quest.first_region.description",
    type: "regional",
    prerequisiteIds: [],
    conditions: [{ kind: "regionVisit", regionId: "region.aoko" }],
  },
  {
    id: "quest.prologue",
    titleKey: "quest.prologue.title",
    descriptionKey: "quest.prologue.description",
    type: "main",
    prerequisiteIds: [],
    conditions: [{ kind: "eventComplete", eventId: "PRO001" }],
  },
];
const exploration = new ExplorationService(["region.aoko", "region.shionagi", "region.shirashio", "region.setsurei", "region.suishin"].map((id) => ({ id })));

it("persists one optional tracked quest through the game session save/load boundary", () => {
  const savePort = new MemorySavePort();
  const factory = new GameSessionFactory({ savePort, questDefinitions: quests, exploration });
  const session = factory.start("new_game", catalog);

  session.trackQuest("quest.first-region");
  expect(session.snapshot.trackedQuestId).toBe("quest.first-region");
  expect(session.listQuests()[0]).toMatchObject({ status: "active", progress: 0, target: 1 });
  expect(() => session.trackQuest("quest.missing")).toThrow("unknown_quest_id");
  session.visitRegion("region.aoko", "visit-aoko-1");
  session.completeEvent({ id: "PRO001" }, "prologue-once");
  expect(session.listQuests()).toEqual([
    { id: "quest.first-region", progress: 1, target: 1, status: "complete" },
    { id: "quest.prologue", progress: 1, target: 1, status: "complete" },
  ]);

  session.save("quest-slot");
  const loaded = factory.start("continue", catalog, "quest-slot");
  expect(loaded.snapshot.trackedQuestId).toBe("quest.first-region");
  expect(loaded.listQuests()[0]).toMatchObject({ status: "complete", progress: 1 });

  loaded.trackQuest(null);
  expect(loaded.snapshot.trackedQuestId).toBeNull();
  expect(loaded.listQuests()[0]).toMatchObject({ status: "complete" });
});
