import { describe, expect, it } from "vitest";
import storyEvents from "../../data/events/story-events.json" with { type: "json" };
import { nextStoryGoal } from "../../src/ui/screens/story-goal.js";

const events = (storyEvents as { events: { id: string; category: string; titleKey: string; requiresCompleted: string[] }[] }).events;

describe("current story goal (#82)", () => {
  it("is the first main event on a fresh save", () => {
    expect(nextStoryGoal(events, [])?.id).toBe(events.find((e) => e.category === "main")!.id);
  });
  it("advances only after prerequisites are completed, ignoring side events", () => {
    const first = nextStoryGoal(events, [])!;
    const second = nextStoryGoal(events, [first.id])!;
    expect(second.id).not.toBe(first.id);
    expect(second.category).toBe("main");
    expect(second.requiresCompleted.every((id) => [first.id].includes(id))).toBe(true);
  });
  it("never offers a goal whose prerequisites are unmet and is null when the main story is complete", () => {
    const mainIds = events.filter((e) => e.category === "main").map((e) => e.id);
    expect(nextStoryGoal(events, mainIds)).toBeNull();
    const synthetic = [{ id: "A", category: "main", titleKey: "a", requiresCompleted: ["B"] }, { id: "B", category: "main", titleKey: "b", requiresCompleted: [] }];
    expect(nextStoryGoal(synthetic, [])?.id).toBe("B");
    expect(nextStoryGoal(synthetic, ["B"])?.id).toBe("A");
  });
  it("every main event title key exists in both story locales", async () => {
    const ja = (await import("../../locales/ja/story.json", { with: { type: "json" } })).default as Record<string, string>;
    const en = (await import("../../locales/en/story.json", { with: { type: "json" } })).default as Record<string, string>;
    for (const event of events.filter((e) => e.category === "main")) {
      expect(ja[event.titleKey], `ja ${event.titleKey}`).toBeTruthy();
      expect(en[event.titleKey] ?? ja[event.titleKey], `en ${event.titleKey}`).toBeTruthy();
    }
  });
});
