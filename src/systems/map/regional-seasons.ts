export type Season = "spring" | "summer" | "autumn" | "winter";
export const SEASONS: readonly Season[] = ["spring", "summer", "autumn", "winter"];

export interface SeasonalEntry { ingredientId: string; seasons: "all" | readonly Season[] }
export interface RegionalSeasonData {
  schemaVersion: number;
  status: string;
  calendar: { provisional: boolean; order: readonly Season[]; seasonLengthDays: number; firstDaySeason: Season };
  regions: Readonly<Record<string, readonly SeasonalEntry[]>>;
}

/**
 * Validate provisional MAP02 data against the catalogs. Throws a stable error code on structural problems
 * (unknown region/ingredient, duplicates, empty season list). Seasons are display data only.
 */
export function validateRegionalSeasons(data: RegionalSeasonData, regionIds: readonly string[], ingredientIds: readonly string[]): RegionalSeasonData {
  if (data.schemaVersion !== 1) throw new Error("unsupported_season_schema");
  const calendar = data.calendar;
  if (!calendar || !Number.isSafeInteger(calendar.seasonLengthDays) || calendar.seasonLengthDays < 1) throw new Error("invalid_season_calendar");
  if (calendar.order.length !== 4 || new Set(calendar.order).size !== 4 || calendar.order.some((season) => !SEASONS.includes(season))) throw new Error("invalid_season_calendar");
  if (!calendar.order.includes(calendar.firstDaySeason)) throw new Error("invalid_season_calendar");
  const regions = new Set(regionIds);
  const ingredients = new Set(ingredientIds);
  const seen = new Set<string>();
  for (const [regionId, entries] of Object.entries(data.regions)) {
    if (!regions.has(regionId)) throw new Error("unknown_season_region");
    for (const entry of entries) {
      if (!ingredients.has(entry.ingredientId)) throw new Error("unknown_season_ingredient");
      if (seen.has(entry.ingredientId)) throw new Error("duplicate_season_ingredient");
      seen.add(entry.ingredientId);
      if (entry.seasons !== "all" && (!Array.isArray(entry.seasons) || entry.seasons.length === 0 || entry.seasons.some((season) => !SEASONS.includes(season)))) throw new Error("invalid_season_list");
    }
  }
  return data;
}

/** Season of a 1-based game day under the provisional calendar (no leap/real-date logic). */
export function seasonForGameDay(calendar: RegionalSeasonData["calendar"], gameDay: number): Season {
  if (!Number.isSafeInteger(gameDay) || gameDay < 1) throw new Error("invalid_game_day");
  const start = calendar.order.indexOf(calendar.firstDaySeason);
  const step = Math.floor((gameDay - 1) / calendar.seasonLengthDays);
  return calendar.order[(start + step) % calendar.order.length]!;
}

export const isInSeason = (entry: SeasonalEntry, season: Season): boolean => entry.seasons === "all" || entry.seasons.includes(season);

/** 1-based year on the provisional calendar (a year = 4 seasons). */
export function yearForGameDay(calendar: RegionalSeasonData["calendar"], gameDay: number): number {
  if (!Number.isSafeInteger(gameDay) || gameDay < 1) throw new Error("invalid_game_day");
  return Math.floor((gameDay - 1) / (calendar.seasonLengthDays * calendar.order.length)) + 1;
}

export interface SeasonalRepeatLike { mode?: string; season?: string; occurrenceKey?: string }
export interface SeasonalOccurrence {
  /** Is the event running in the current season? ("any" is always running.) */
  active: boolean;
  /** `occurrenceKey` with {year} resolved; this is the EventEngine occurrence id, so next year's run is a new occurrence. */
  occurrenceId: string;
}

/**
 * Resolve a seasonal event's current occurrence. Returns null for ordinary (once) events.
 * Participation in an earlier year never blocks a later one: only the same resolved key counts as already done.
 */
export function seasonalOccurrence(repeat: SeasonalRepeatLike | undefined, calendar: RegionalSeasonData["calendar"], gameDay: number): SeasonalOccurrence | null {
  if (!repeat || repeat.mode !== "seasonal") return null;
  const current = seasonForGameDay(calendar, gameDay);
  const year = yearForGameDay(calendar, gameDay);
  const season = repeat.season ?? "any";
  const template = repeat.occurrenceKey ?? `${season}:{year}`;
  return { active: season === "any" || season === current, occurrenceId: template.replace("{year}", String(year)) };
}
