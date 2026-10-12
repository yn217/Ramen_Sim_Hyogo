import { describe, expect, it } from "vitest";
import { getSlotGridDestination } from "../../src/ui/cooking/slot-grid-navigation.js";

describe("six-column topping slot keyboard navigation", () => {
  it.each([
    [0, "ArrowRight", 1],
    [5, "ArrowRight", 5],
    [6, "ArrowLeft", 6],
    [6, "ArrowUp", 0],
    [5, "ArrowDown", 11],
    [11, "ArrowRight", 11],
    [0, "ArrowUp", 0],
  ] as const)("moves from slot %i with %s to slot %i", (index, key, destination) => {
    expect(getSlotGridDestination(index, key)).toBe(destination);
  });

  it("ignores non-arrow keys and invalid focused slots", () => {
    expect(getSlotGridDestination(2, "Enter")).toBeNull();
    expect(getSlotGridDestination(-1, "ArrowRight")).toBeNull();
    expect(getSlotGridDestination(12, "ArrowRight")).toBeNull();
  });

  it("rejects invalid grid dimensions", () => {
    expect(() => getSlotGridDestination(0, "ArrowRight", 12, 0)).toThrow("invalid_slot_grid_dimensions");
  });
});
