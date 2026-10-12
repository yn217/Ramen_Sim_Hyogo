import { describe, expect, it } from "vitest";
import { buildFiveRegionMapViewModel, type MapEventLike, type RegionLike } from "../../src/ui/screens/five-region-map-view-model.js";
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import eventFile from "../../data/events/story-events.json" with { type: "json" };

const regions = (regionFile as { regions: RegionLike[] }).regions;
const events = (eventFile as { events: MapEventLike[] }).events;
const t = (k: string): string => `T:${k}`;
const none = { completedEventIds: [], visitedRegions: {} };

describe("five-region map view model", () => {
  it("lists exactly five regions, all selectable in any order, with no spoilers before progress", () => {
    const vm = buildFiveRegionMapViewModel(regions, events, none, t, null);
    expect(vm.nodes).toHaveLength(5);
    expect(vm.visitedCount).toBe(0);
    for (const region of regions) {
      const detail = buildFiveRegionMapViewModel(regions, events, none, t, region.id).selected!;
      expect(detail.node.id).toBe(region.id);
      expect(detail.events.length).toBe(detail.node.totalEvents);
      for (const row of detail.events.filter((e) => e.status === "locked")) { expect(row.title).toBe("???"); expect(row.summary).toBe(""); }
      for (const ingredient of detail.ingredients) expect(ingredient.name).toBe("???");
    }
  });

  it("counts available/completed events and names ingredients only once earned", () => {
    const progress = { completedEventIds: ["PRO001"], visitedRegions: { "region.aoko": { firstVisitedGameDay: 1, visitIds: ["v1"] } } };
    const vm = buildFiveRegionMapViewModel(regions, events, progress, t, "region.aoko");
    expect(vm.visitedCount).toBe(1);
    const aoko = vm.selected!;
    expect(aoko.node).toMatchObject({ visited: true, firstVisitedDay: 1 });
    expect(aoko.node.completedEvents).toBe(1);
    expect(aoko.events.find((e) => e.id === "PRO001")?.status).toBe("complete");
    expect(aoko.ingredients.find((i) => i.id === "ingredient.chicken_bones")).toMatchObject({ unlocked: true, name: "T:story.item.ingredient.chicken_bones" });
  });

  it("exposes an ingredient visual asset id only after the ingredient is earned", () => {
    const visuals = { "ingredient.chicken_bones": "ING006" };
    const before = buildFiveRegionMapViewModel(regions, events, none, t, "region.aoko", "???", visuals).selected!;
    expect(before.ingredients.every((i) => i.visualAssetId === undefined)).toBe(true);
    const after = buildFiveRegionMapViewModel(regions, events, { ...none, completedEventIds: ["PRO001"] }, t, "region.aoko", "???", visuals).selected!;
    expect(after.ingredients.find((i) => i.id === "ingredient.chicken_bones")?.visualAssetId).toBe("ING006");
  });

  it("rejects an unknown selection", () => {
    expect(() => buildFiveRegionMapViewModel(regions, events, none, t, "region.nope")).toThrow("unknown_region_id");
  });
});
