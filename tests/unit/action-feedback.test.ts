import { describe, expect, it } from "vitest";
import { MAX_FEEDBACK_SLOTS, diffSlotFeedback, type FeedbackSlot } from "../../src/ui/cooking/action-feedback.js";

const slot = (ingredientId: string, techniqueId: string | null = null, variantState = "raw"): FeedbackSlot => ({ ingredientId, techniqueId, variantState });
const empty = (): (FeedbackSlot | null)[] => Array.from({ length: 12 }, () => null);

describe("slot action feedback (#81)", () => {
  it("gives no feedback on the first render", () => {
    expect(diffSlotFeedback(undefined, [slot("onion"), ...empty().slice(1)]).size).toBe(0);
  });
  it("marks a newly placed topping as added", () => {
    const next = empty(); next[3] = slot("onion");
    expect([...diffSlotFeedback(empty(), next)]).toEqual([[3, "added"]]);
  });
  it("marks a technique or variant change on the same ingredient as cooked", () => {
    const before = empty(); before[1] = slot("onion");
    const roasted = empty(); roasted[1] = slot("onion", "tech.roast_onion", "roasted");
    expect([...diffSlotFeedback(before, roasted)]).toEqual([[1, "cooked"]]);
  });
  it("gives nothing for unchanged recipes or removals", () => {
    const before = empty(); before[0] = slot("onion");
    expect(diffSlotFeedback(before, before).size).toBe(0);
    expect(diffSlotFeedback(before, empty()).size).toBe(0);
  });
  it("replacing the ingredient in a slot counts as added", () => {
    const before = empty(); before[0] = slot("onion");
    const after = empty(); after[0] = slot("octopus");
    expect([...diffSlotFeedback(before, after)]).toEqual([[0, "added"]]);
  });
  it("suppresses bulk changes (load/reset) beyond the per-action cap", () => {
    const next = empty().map((_, i) => (i <= MAX_FEEDBACK_SLOTS ? slot("onion") : null));
    expect(diffSlotFeedback(empty(), next).size).toBe(0);
  });
  it("does not mutate its inputs", () => {
    const before = empty(); const after = empty(); after[0] = slot("onion");
    const snapshot = JSON.stringify([before, after]);
    diffSlotFeedback(before, after);
    expect(JSON.stringify([before, after])).toBe(snapshot);
  });
});
