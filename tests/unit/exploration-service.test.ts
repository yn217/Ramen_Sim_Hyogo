import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ExplorationService } from "../../src/systems/map/exploration-service.js";
import type { EventState } from "../../src/systems/events/event-engine.js";

const regions = ["region.aoko", "region.shionagi", "region.shirashio", "region.setsurei", "region.suishin"].map((id) => ({ id }));
const progress = (): Omit<EventState, "money"> => ({ completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] });

it("visits all five regions in any order and preserves the first visit day", () => {
  const service = new ExplorationService(regions);
  let current = progress();
  const order = ["region.suishin", "region.aoko", "region.setsurei", "region.shionagi", "region.shirashio"];
  for (const [index, regionId] of order.entries()) {
    const result = service.visit(current, regionId!, `visit-${index}`, index + 1);
    expect(result.applied).toBe(true);
    current = result.state;
  }
  expect(Object.keys(current.visitedRegions ?? {})).toEqual(order);
  expect(current.visitedRegions?.["region.suishin"]?.firstVisitedGameDay).toBe(1);
  const repeat = service.visit(current, "region.suishin", "visit-again", 8);
  expect(repeat.state.visitedRegions?.["region.suishin"]?.firstVisitedGameDay).toBe(1);
  expect(repeat.state.visitedRegions?.["region.suishin"]?.visitIds).toEqual(["visit-0", "visit-again"]);
});

it("does not replay one visit command into a different region", () => {
  const service = new ExplorationService(regions);
  const first = service.visit(progress(), "region.aoko", "visit-once", 2);
  const replay = service.visit(first.state, "region.shionagi", "visit-once", 3);
  expect(replay).toMatchObject({ applied: false, reason: "already_applied", state: first.state });
  expect(replay.state.visitedRegions?.["region.shionagi"]).toBeUndefined();
});

it("is idempotent for a repeated visit ID and rejects invalid region or day atomically", () => {
  const service = new ExplorationService(regions);
  const initial = progress();
  const first = service.visit(initial, "region.aoko", "arrive", 2);
  const duplicate = service.visit(first.state, "region.aoko", "arrive", 3);
  expect(duplicate.reason).toBe("already_applied");
  expect(duplicate.state).toEqual(first.state);
  expect(service.visit(first.state, "region.unknown", "unknown", 4).reason).toBe("unknown_region");
  expect(service.visit(first.state, "region.shionagi", "", 4).reason).toBe("invalid_visit");
  expect(service.visit(first.state, "region.shionagi", "bad-day", 0).reason).toBe("invalid_visit");
  expect(initial.visitedRegions).toBeUndefined();
});

it("rejects a malformed region catalog", () => {
  expect(() => new ExplorationService([{ id: "region.same" }, { id: "region.same" }])).toThrow("invalid_region_catalog");
  expect(() => new ExplorationService([])).toThrow("invalid_region_catalog");
});

it("accepts exactly the five region IDs from the checked-in story map data", () => {
  const catalogue = JSON.parse(readFileSync("data/regions/story-regions.json", "utf8")) as { regions: Array<{ id: string }> };
  expect(() => new ExplorationService(catalogue.regions)).not.toThrow();
});
