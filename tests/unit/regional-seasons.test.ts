import { describe, expect, it } from "vitest";
import data from "../../data/map/region-seasonal-ingredients.json" with { type: "json" };
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import unlock from "../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import { isInSeason, seasonForGameDay, validateRegionalSeasons, type RegionalSeasonData } from "../../src/systems/map/regional-seasons.js";

const regionIds = (regionFile as { regions: { id: string }[] }).regions.map((r) => r.id);
const ingredientIds = (unlock as { items: { id: string }[] }).items.map((i) => i.id);
const seasonal = data as unknown as RegionalSeasonData;

describe("MAP02 provisional regional seasons", () => {
  it("is valid against the region and story ingredient ids and covers every region", () => {
    expect(() => validateRegionalSeasons(seasonal, regionIds, ingredientIds)).not.toThrow();
    expect(Object.keys(seasonal.regions).sort()).toEqual([...regionIds].sort());
  });

  it("matches the agreed provisional table", () => {
    const find = (id: string) => Object.values(seasonal.regions).flat().find((e) => e.ingredientId === id)!;
    expect(find("ingredient.onion").seasons).toEqual(["spring", "summer"]);
    expect(find("ingredient.octopus").seasons).toEqual(["summer", "autumn"]);
    expect(find("ingredient.crab").seasons).toEqual(["winter"]);
    expect(find("ingredient.leek").seasons).toEqual(["winter", "spring"]);
    expect(find("ingredient.chestnut").seasons).toEqual(["autumn"]);
    expect(find("ingredient.blackbean").seasons).toEqual(["winter"]);
    expect(find("ingredient.salt").seasons).toBe("all");
  });

  it("carries no flavor or price numbers (display data only)", () => {
    expect(JSON.stringify(seasonal.regions)).not.toMatch(/price|cost|flavor|umami|salty|sweet/i);
  });

  it("maps game days to seasons on the provisional calendar and wraps the year", () => {
    expect(seasonForGameDay(seasonal.calendar, 1)).toBe("spring");
    expect(seasonForGameDay(seasonal.calendar, 30)).toBe("spring");
    expect(seasonForGameDay(seasonal.calendar, 31)).toBe("summer");
    expect(seasonForGameDay(seasonal.calendar, 121)).toBe("spring");
    expect(() => seasonForGameDay(seasonal.calendar, 0)).toThrow("invalid_game_day");
    expect(isInSeason({ ingredientId: "x", seasons: ["winter"] }, "spring")).toBe(false);
    expect(isInSeason({ ingredientId: "x", seasons: "all" }, "spring")).toBe(true);
  });

  it("rejects unknown regions, ingredients, duplicates and empty season lists", () => {
    type Mutable = { regions: Record<string, { ingredientId: string; seasons: unknown }[]> };
    const bad = (mutate: (d: Mutable) => void) => {
      const copy = structuredClone(seasonal) as unknown as Mutable;
      mutate(copy);
      return () => validateRegionalSeasons(copy as unknown as RegionalSeasonData, regionIds, ingredientIds);
    };
    expect(bad((d) => { d.regions["region.nope"] = []; })).toThrow("unknown_season_region");
    expect(bad((d) => { d.regions["region.aoko"]!.push({ ingredientId: "ingredient.nope", seasons: "all" }); })).toThrow("unknown_season_ingredient");
    expect(bad((d) => { d.regions["region.aoko"]!.push({ ingredientId: "ingredient.noodles", seasons: "all" }); })).toThrow("duplicate_season_ingredient");
    expect(bad((d) => { d.regions["region.aoko"]![0]!.seasons = []; })).toThrow("invalid_season_list");
  });
});

import { seasonalOccurrence, yearForGameDay } from "../../src/systems/map/regional-seasons.js";
describe("seasonal event occurrences", () => {
  const cal = seasonal.calendar;
  it("derives the year and resolves the occurrence key per year", () => {
    expect(yearForGameDay(cal, 1)).toBe(1);
    expect(yearForGameDay(cal, 120)).toBe(1);
    expect(yearForGameDay(cal, 121)).toBe(2);
    const spring = { mode: "seasonal", season: "spring", occurrenceKey: "SEA001:{year}:spring" };
    expect(seasonalOccurrence(spring, cal, 1)).toEqual({ active: true, occurrenceId: "SEA001:1:spring" });
    expect(seasonalOccurrence(spring, cal, 31)).toEqual({ active: false, occurrenceId: "SEA001:1:spring" });
    expect(seasonalOccurrence(spring, cal, 121)).toEqual({ active: true, occurrenceId: "SEA001:2:spring" });
  });
  it("any-season events are always running; ordinary events have no occurrence", () => {
    expect(seasonalOccurrence({ mode: "seasonal", season: "any", occurrenceKey: "X:{year}:any" }, cal, 75)?.active).toBe(true);
    expect(seasonalOccurrence({ mode: "once" }, cal, 1)).toBeNull();
    expect(seasonalOccurrence(undefined, cal, 1)).toBeNull();
  });
});
