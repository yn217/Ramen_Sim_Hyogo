import { expect, it } from "vitest";
import { QuestService, type QuestDefinition, type QuestFacts } from "../../src/systems/quests/quest-service.js";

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

it("rejects duplicate conditions and malformed condition references before progress can be inflated", () => {
  const base: QuestDefinition = { id: "quest.test", titleKey: "quest.test.title", descriptionKey: "quest.test.description", type: "main", prerequisiteIds: [], conditions: [{ kind: "regionVisit", regionId: "region.aoko" }] };
  expect(() => new QuestService([{ ...base, conditions: [...base.conditions, ...base.conditions] }])).toThrow("duplicate_quest_condition");
  expect(() => new QuestService([{ ...base, conditions: [{ kind: "regionVisit", regionId: " " }] }])).toThrow("invalid_quest_condition");
  expect(() => new QuestService([{ ...base, conditions: [{ kind: "unrecognized" } as never] }])).toThrow("invalid_quest_condition");
});

it("rejects malformed quest identities, types and prerequisite references", () => {
  const base: QuestDefinition = { id: "quest.test", titleKey: "quest.test.title", descriptionKey: "quest.test.description", type: "main", prerequisiteIds: [], conditions: [{ kind: "eventComplete", eventId: "event.ready" }] };
  expect(() => new QuestService([{ ...base, id: " " }])).toThrow("invalid_quest_definition");
  expect(() => new QuestService([{ ...base, type: "unknown" as never }])).toThrow("invalid_quest_type");
  expect(() => new QuestService([{ ...base, prerequisiteIds: ["quest.missing"] }])).toThrow("unknown_quest_prerequisite");
  expect(() => new QuestService([{ ...base, prerequisiteIds: [base.id] }])).toThrow("quest_dependency_cycle");
});

it("keeps validated quest definitions independent of later caller mutations", () => {
  const definitions: QuestDefinition[] = [{
    id: "quest.visit", titleKey: "quest.visit.title", descriptionKey: "quest.visit.description",
    type: "main", prerequisiteIds: [], conditions: [{ kind: "regionVisit", regionId: "region.aoko" }],
  }];
  const service = new QuestService(definitions);
  const completed = { ...facts, visitedRegionIds: ["region.aoko"] };
  const expected = service.list(completed, "quest.visit");

  const condition = definitions[0]!.conditions[0]!;
  if (condition.kind === "regionVisit") condition.regionId = "region.changed";
  definitions[0]!.titleKey = "changed.title";
  expect(service.list(completed, "quest.visit")).toEqual(expected);

  definitions[0]!.prerequisiteIds.push("quest.visit");
  expect(service.list(completed, "quest.visit")).toEqual(expected);

  definitions.length = 0;
  expect(service.list(completed)).toEqual(expected);
  expect(service.track("quest.visit")).toBe("quest.visit");
});
