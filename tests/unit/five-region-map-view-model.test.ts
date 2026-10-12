import { describe, expect, it } from "vitest";
import { buildFiveRegionMapViewModel, type MapEventLike, type MapProgress, type RegionLike } from "../../src/ui/screens/five-region-map-view-model.js";
import seasonFile from "../../data/map/region-seasonal-ingredients.json" with { type: "json" };
import catalogFile from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import type { RegionalSeasonData } from "../../src/systems/map/regional-seasons.js";
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import eventFile from "../../data/events/story-events.json" with { type: "json" };

const regions = (regionFile as { regions: RegionLike[] }).regions;
const events = (eventFile as { events: MapEventLike[] }).events;
const t = (k: string): string => `T:${k}`;
const seasons = seasonFile as unknown as RegionalSeasonData;
const cookable = (catalogFile as { ingredients: { id: string }[] }).ingredients.map((i) => i.id);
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
    const before = buildFiveRegionMapViewModel(regions, events, none, t, "region.aoko", { ingredientVisuals: visuals }).selected!;
    expect(before.ingredients.every((i) => i.visualAssetId === undefined)).toBe(true);
    const after = buildFiveRegionMapViewModel(regions, events, { ...none, completedEventIds: ["PRO001"] }, t, "region.aoko", { ingredientVisuals: visuals }).selected!;
    expect(after.ingredients.find((i) => i.id === "ingredient.chicken_bones")?.visualAssetId).toBe("ING006");
  });

  it("rejects an unknown selection", () => {
    expect(() => buildFiveRegionMapViewModel(regions, events, none, t, "region.nope")).toThrow("unknown_region_id");
  });

  describe("provisional seasonal ingredients (MAP02)", () => {
    const opts = (gameDay: number) => ({ seasons, cookableIngredientIds: cookable, gameDay });
    const detail = (region: string, progress: MapProgress = none, gameDay = 1) => buildFiveRegionMapViewModel(regions, events, progress, t, region, opts(gameDay)).selected!;

    it("lists each region's seasonal ingredients with season info even before they are unlocked", () => {
      const shionagi = detail("region.shionagi");
      expect(shionagi.ingredients.map((i) => i.id)).toEqual(["ingredient.onion", "ingredient.octopus"]);
      expect(shionagi.ingredients[0]).toMatchObject({ seasons: ["spring", "summer"], unlocked: false, name: "???" });
      expect(detail("region.setsurei").ingredients.map((i) => i.id)).toEqual(["ingredient.crab", "ingredient.leek"]);
    });

    it("season never grants use: in-season but locked stays locked; out-of-season but unlocked stays unlocked", () => {
      const spring = detail("region.shionagi", none, 1);
      expect(spring.currentSeason).toBe("spring");
      const onion = spring.ingredients.find((i) => i.id === "ingredient.onion")!;
      expect(onion.inSeasonNow).toBe(true);
      expect(onion.unlocked).toBe(false);
      const winterOwned = detail("region.shionagi", { ...none, unlockedIngredientIds: ["ingredient.onion"] }, 100);
      const owned = winterOwned.ingredients.find((i) => i.id === "ingredient.onion")!;
      expect(winterOwned.currentSeason).toBe("winter");
      expect(owned.inSeasonNow).toBe(false);
      expect(owned.unlocked).toBe(true);
      expect(owned.name).toBe("T:story.item.ingredient.onion");
    });

    it("marks cookability from the numeric catalog only; catalog-less ingredients are display-only", () => {
      const aoko = detail("region.aoko");
      expect(aoko.ingredients.find((i) => i.id === "ingredient.chicken_bones")?.cookable).toBe(true);
      const setsurei = detail("region.setsurei");
      expect(setsurei.ingredients.every((i) => i.cookable === false)).toBe(true);
      expect(buildFiveRegionMapViewModel(regions, events, none, t, "region.aoko").selected!.ingredients.every((i) => i.cookable === undefined)).toBe(true);
    });

    it("uses the real unlocked list over event rewards when provided", () => {
      const progress = { completedEventIds: ["PRO001"], visitedRegions: {}, unlockedIngredientIds: [] as string[] };
      expect(detail("region.aoko", progress).ingredients.every((i) => !i.unlocked)).toBe(true);
    });
  });
});

describe("events with a cooking / contest objective", () => {
  const afterPrologue: MapProgress = { completedEventIds: ["PRO001", "PRO002", "PRO003"], visitedRegions: {} };
  const row = (id: string, facts?: { completedRecipeExperiments: string[]; completedContestEntries: string[] }) =>
    buildFiveRegionMapViewModel(regions, events, afterPrologue, (k) => k, "region.aoko", facts ? { objectiveFacts: facts } : {}).selected!.events.find((e) => e.id === id)!;

  it("marks them as available but not playable until the fact exists", () => {
    const before = row("COOK005");
    expect(before).toMatchObject({ status: "available", objective: "recipe_experiment", objectiveMet: false, techniqueId: "tech.clear_stock" });
    expect(row("COOK005", { completedRecipeExperiments: ["tech.clear_stock"], completedContestEntries: [] }).objectiveMet).toBe(true);
    expect(row("PRO001").objective).toBe("dialogue");
    expect(row("PRO001").objectiveMet).toBe(true);
  });

  it("a locked objective event still hides its text", () => {
    const locked = row("FIN002");
    expect(locked.status).toBe("locked");
    expect(locked.title).toBe("???");
  });
});

describe("seasonal events in the region list", () => {
  const seasonal = seasons;
  const base: MapProgress = { completedEventIds: ["PRO001", "PRO002", "PRO003", "AW001"], visitedRegions: {} };
  const list = (day: number, progress: MapProgress = base) =>
    buildFiveRegionMapViewModel(regions, events, progress, (k) => k, "region.aoko", { seasons: seasonal, gameDay: day }).selected!.events.map((e) => e.id);
  const row = (day: number, id: string, progress: MapProgress = base) =>
    buildFiveRegionMapViewModel(regions, events, progress, (k) => k, "region.aoko", { seasons: seasonal, gameDay: day }).selected!.events.find((e) => e.id === id);

  it("lists a seasonal event only while it is running", () => {
    const sea001 = events.find((e) => e.id === "SEA001")!;
    const region = sea001.regionId!;
    const inRegion = (day: number) => buildFiveRegionMapViewModel(regions, events, base, (k) => k, region, { seasons: seasonal, gameDay: day }).selected!.events.map((e) => e.id);
    expect(inRegion(1)).toContain("SEA001"); // spring
    expect(inRegion(31)).not.toContain("SEA001"); // summer
    expect(list(1)).not.toContain("SEA999");
  });

  it("is complete for this occurrence only: done in year 1, available again in year 2", () => {
    const sea001 = events.find((e) => e.id === "SEA001")!;
    const region = sea001.regionId!;
    const doneY1: MapProgress = { ...base, completedEventIds: [...base.completedEventIds, "SEA001"], occurrenceHistory: ["SEA001:SEA001:1:spring"] };
    const status = (day: number) => buildFiveRegionMapViewModel(regions, events, doneY1, (k) => k, region, { seasons: seasonal, gameDay: day }).selected!.events.find((e) => e.id === "SEA001")?.status;
    expect(status(1)).toBe("complete");
    expect(status(121)).toBe("available");
    expect(row(1, "PRO001")?.status).toBe("complete");
  });
});
