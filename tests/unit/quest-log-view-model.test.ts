import { describe, expect, it } from "vitest";
import { buildQuestLogViewModel, questsFromStoryEvents, type StoryEventLike } from "../../src/ui/screens/quest-log-view-model.js";
import events from "../../data/events/story-events.json" with { type: "json" };

const noFacts = { completedEventIds: [], visitedRegionIds: [], submittedContestIds: [], recipeActions: [] };
const t = (key: string): string => `T:${key}`;
const all = (events as { events: StoryEventLike[] }).events;

describe("quest log view model (story events -> quests)", () => {
  it("builds one valid quest per story event, preserving the prerequisite chain", () => {
    const defs = questsFromStoryEvents(all);
    expect(defs).toHaveLength(all.length);
    expect(defs.find((d) => d.id === "quest.PRO002")?.prerequisiteIds).toEqual(["quest.PRO001"]);
  });

  it("starts with only root events available and hides locked text", () => {
    const vm = buildQuestLogViewModel(all, noFacts, t);
    const pro1 = vm.rows.find((r) => r.id === "quest.PRO001")!;
    const pro2 = vm.rows.find((r) => r.id === "quest.PRO002")!;
    expect(pro1.status).toBe("available");
    expect(pro1.title).toBe("T:story.PRO001.title");
    expect(pro2.status).toBe("locked");
    expect(pro2.title).toBe("???");
    expect(pro2.summary).toBe("");
    expect(vm.counts.total).toBe(all.length);
  });

  it("completing an event unlocks its successor and tracks the chosen quest", () => {
    const vm = buildQuestLogViewModel(all, { ...noFacts, completedEventIds: ["PRO001"] }, t, "quest.PRO002");
    expect(vm.rows.find((r) => r.id === "quest.PRO001")!.status).toBe("complete");
    const pro2 = vm.rows.find((r) => r.id === "quest.PRO002")!;
    expect(pro2.status).toBe("active");
    expect(vm.tracked?.id).toBe("quest.PRO002");
    expect(vm.counts.complete).toBe(1);
  });

  it("rejects tracking an unknown quest", () => {
    expect(() => buildQuestLogViewModel(all, noFacts, t, "quest.NOPE")).toThrow("unknown_quest_id");
  });
});
