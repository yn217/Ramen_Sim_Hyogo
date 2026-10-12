import { expect, it } from "vitest";
import { QuestService, type QuestFacts } from "../../src/systems/quests/quest-service.js";

const facts: QuestFacts = { completedEventIds: [], visitedRegionIds: [], submittedContestIds: [], recipeActions: [] };
it("counts all five regions independently of visit order", () => {
  const regions = ["shionagi", "shirashio", "aoko", "setsurei", "suishin"];
  const service = new QuestService([{ id: "journey", titleKey: "quest.journey", descriptionKey: "quest.journey.description", type: "main", prerequisiteIds: [], conditions: regions.map((regionId) => ({ kind: "regionVisit", regionId })) }]);
  expect(service.list({ ...facts, visitedRegionIds: [...regions].reverse() })[0]).toMatchObject({ progress: 5, target: 5, status: "complete" });
  expect(service.list({ ...facts, visitedRegionIds: [regions[0]!, regions[0]!] })[0]?.progress).toBe(1);
});
it("deduplicates accepted technique actions and persists tracking as an ID", () => {
  const service = new QuestService([{ id: "roast", titleKey: "quest.roast", descriptionKey: "quest.roast.description", type: "cooking", prerequisiteIds: [], conditions: [{ kind: "recipeAction", techniqueId: "tech.roast_onion", requiredCount: 2 }] }]);
  const action = { id: "command-1", techniqueId: "tech.roast_onion" };
  expect(service.list({ ...facts, recipeActions: [action, action] }, service.track("roast"))[0]).toMatchObject({ progress: 1, target: 2, status: "active" });
  expect(service.track(null)).toBeNull();
});
