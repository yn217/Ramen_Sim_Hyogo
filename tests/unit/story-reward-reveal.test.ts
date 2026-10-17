import { describe, expect, it } from "vitest";
import { REWARD_STEP_MS, revealedCount, rewardEntries } from "../../src/ui/skin/map/story-reward-reveal.js";

describe("story reward reveal (#83)", () => {
  const summary = { ingredientIds: ["ingredient.egg", "ingredient.scallion"], techniqueIds: ["tech.clear_stock"], moneyDelta: 300 };
  it("lists ingredients, then techniques, then money, deterministically", () => {
    expect(rewardEntries(summary)).toEqual([
      { kind: "ingredient", id: "ingredient.egg" }, { kind: "ingredient", id: "ingredient.scallion" },
      { kind: "technique", id: "tech.clear_stock" }, { kind: "money", amount: 300 },
    ]);
    expect(rewardEntries(summary)).toEqual(rewardEntries(summary));
  });
  it("omits money when unchanged and keeps a negative change", () => {
    expect(rewardEntries({ ingredientIds: [], techniqueIds: [], moneyDelta: 0 })).toEqual([]);
    expect(rewardEntries({ ingredientIds: [], techniqueIds: [], moneyDelta: -50 })).toEqual([{ kind: "money", amount: -50 }]);
  });
  it("reveals one entry at a time and never beyond the total", () => {
    expect(revealedCount(4, 0, false)).toBe(1);
    expect(revealedCount(4, REWARD_STEP_MS, false)).toBe(2);
    expect(revealedCount(4, REWARD_STEP_MS * 10, false)).toBe(4);
    expect(revealedCount(0, 0, false)).toBe(0);
  });
  it("reduced motion shows everything immediately", () => {
    expect(revealedCount(4, 0, true)).toBe(4);
  });
  it("does not mutate the summary", () => {
    const copy = structuredClone(summary);
    rewardEntries(summary);
    expect(summary).toEqual(copy);
  });
});
