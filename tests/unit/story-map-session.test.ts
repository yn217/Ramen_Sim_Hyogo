import { describe, expect, it } from "vitest";
import { StoryMapSession, createLocalStorageStoryStore, parseStoredStoryState, STORY_MAP_SAVE_KEY, type StoryMapSessionEvent } from "../../src/ui/screens/story-map-session.js";
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import eventFile from "../../data/events/story-events.json" with { type: "json" };

const regions = (regionFile as { regions: { id: string }[] }).regions;
const events = (eventFile as { events: StoryMapSessionEvent[] }).events;
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("story map session", () => {
  it("applies a visit once and persists it; a reload restores it", () => {
    const storage = memory();
    const a = new StoryMapSession(events, regions, createLocalStorageStoryStore(storage), 3);
    expect(a.visit("region.aoko").applied).toBe(true);
    expect(a.visit("region.aoko").applied).toBe(false);
    const b = new StoryMapSession(events, regions, createLocalStorageStoryStore(storage), 5);
    expect(Object.keys(b.state().visitedRegions ?? {})).toEqual(["region.aoko"]);
    expect(b.state().visitedRegions!["region.aoko"]!.firstVisitedGameDay).toBe(3);
  });

  it("completes events through the engine: prerequisites enforced, rewards granted once", () => {
    const session = new StoryMapSession(events, regions, createLocalStorageStoryStore(memory()), 2);
    expect(session.playEvent("PRO002").reason).toBe("requirements_not_met");
    expect(session.playEvent("PRO001").applied).toBe(true);
    expect(session.state().unlockedIngredientIds).toContain("ingredient.chicken_bones");
    const again = session.playEvent("PRO001");
    expect(again.applied).toBe(false);
    expect(again.reason).toBe("already_applied");
    expect(session.state().unlockedIngredientIds.filter((id) => id === "ingredient.chicken_bones")).toHaveLength(1);
    expect(session.playEvent("PRO002").applied).toBe(true);
  });

  it("any region can be visited first (free order, no soft-lock)", () => {
    const session = new StoryMapSession(events, regions, createLocalStorageStoryStore(memory()), 1);
    for (const id of [...regions.map((r) => r.id)].reverse()) expect(session.visit(id).applied).toBe(true);
    expect(Object.keys(session.state().visitedRegions ?? {})).toHaveLength(5);
  });

  it("falls back to a fresh state on a corrupt or foreign save instead of crashing", () => {
    const storage = memory();
    storage.setItem(STORY_MAP_SAVE_KEY, "{not json");
    expect(new StoryMapSession(events, regions, createLocalStorageStoryStore(storage), 1).state().completedEventIds).toEqual([]);
    storage.setItem(STORY_MAP_SAVE_KEY, JSON.stringify({ schemaVersion: 99, state: {} }));
    expect(new StoryMapSession(events, regions, createLocalStorageStoryStore(storage), 1).state().completedEventIds).toEqual([]);
    expect(parseStoredStoryState({ schemaVersion: 1, state: { completedEventIds: [1], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0 } })).toBeNull();
  });
});
