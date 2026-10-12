import type { StoryEventLike } from "./quest-log-view-model.js";
import { isInSeason, seasonForGameDay, seasonalOccurrence, type RegionalSeasonData, type Season } from "../../systems/map/regional-seasons.js";

export interface RegionLike { id: string; nameKey: string; mapArea: string; nameJa?: string; nameEn?: string }
export interface MapEventLike extends StoryEventLike {
  chapter?: string;
  dialogueId?: string;
  objective?: { type: string; techniqueId?: string; contestId?: string; retryable?: boolean };
  repeat?: { mode?: string; season?: string; occurrenceKey?: string; oncePerOccurrence?: boolean };
  rewards?: readonly { kind: string; id?: string }[];
}
/** The slice of EventState the map reads. The caller owns the real state; nothing here is persisted. */
export interface MapProgress {
  completedEventIds: readonly string[];
  unlockedIngredientIds?: readonly string[];
  /** EventEngine occurrence history (`<eventId>:<occurrenceId>`); seasonal events are done per occurrence. */
  occurrenceHistory?: readonly string[];
  visitedRegions: Readonly<Record<string, { firstVisitedGameDay: number; visitIds: readonly string[] }>>;
}

export interface MapViewOptions {
  /** Text shown for undiscovered names/titles. */
  lockedLabel?: string;
  /** ingredient id -> visual asset id (data/ingredients/story-unlock-ingredients.json). */
  ingredientVisuals?: Readonly<Record<string, string>>;
  /** Provisional MAP02 display data. When absent the region's ingredients come from its event rewards. */
  seasons?: RegionalSeasonData;
  /** Ingredient ids that have a numeric catalog entry; only these may be used in cooking. */
  cookableIngredientIds?: readonly string[];
  /** Recipe/contest results the game holds; an event with such an objective is playable only once its fact is present. */
  objectiveFacts?: { completedRecipeExperiments: readonly string[]; completedContestEntries: readonly string[] };
  /** Current game day, used only to mark which seasonal ingredients are in season right now. */
  gameDay?: number;
}

export type EventStatus = "complete" | "available" | "locked";
export type EventObjectiveKind = "dialogue" | "recipe_experiment" | "contest_entry" | "other";
export interface RegionEventRow {
  id: string; title: string; summary: string; status: EventStatus;
  objective: EventObjectiveKind;
  /** False while the cooking/contest result this event needs is missing (the dialogue alone cannot complete it). */
  objectiveMet: boolean;
  techniqueId: string | undefined;
  contestId: string | undefined;
}
export interface RegionNodeViewModel {
  id: string;
  mapArea: string;
  name: string;
  visited: boolean;
  firstVisitedDay: number | undefined;
  /** Count of events that can be played now (so the marker can show an event badge). */
  availableEvents: number;
  completedEvents: number;
  totalEvents: number;
}
export interface RegionIngredientViewModel {
  id: string;
  name: string;
  /** Story-unlocked (the only thing that grants use). Independent of season. */
  unlocked: boolean;
  visualAssetId: string | undefined;
  /** Display-only season info; undefined when no seasonal data covers this ingredient. */
  seasons: "all" | readonly Season[] | undefined;
  inSeasonNow: boolean | undefined;
  /** Has a numeric catalog entry (so it can be cooked once unlocked). Unknown when no catalog list was supplied. */
  cookable: boolean | undefined;
}
export interface RegionDetailViewModel {
  node: RegionNodeViewModel;
  events: RegionEventRow[];
  ingredients: RegionIngredientViewModel[];
  currentSeason: Season | undefined;
}
export interface FiveRegionMapViewModel {
  nodes: RegionNodeViewModel[];
  selected: RegionDetailViewModel | null;
  visitedCount: number;
}

interface StatusContext { done: ReadonlySet<string>; history: ReadonlySet<string>; calendar?: RegionalSeasonData["calendar"]; gameDay?: number }

/** Seasonal events are done per occurrence (this year/season), not once forever. Without a calendar they behave like ordinary events. */
const occurrenceOf = (event: MapEventLike, ctx: StatusContext) => (ctx.calendar && ctx.gameDay !== undefined ? seasonalOccurrence(event.repeat, ctx.calendar, ctx.gameDay) : null);

/** Off-season seasonal events are not listed at all ("only while running"). */
const isListed = (event: MapEventLike, ctx: StatusContext): boolean => occurrenceOf(event, ctx)?.active !== false;

const eventStatus = (event: MapEventLike, ctx: StatusContext): EventStatus => {
  const occurrence = occurrenceOf(event, ctx);
  const complete = occurrence ? ctx.history.has(`${event.id}:${occurrence.occurrenceId}`) : ctx.done.has(event.id);
  return complete ? "complete" : event.requiresCompleted.every((id) => ctx.done.has(id)) ? "available" : "locked";
};

const objectiveKind = (event: MapEventLike): EventObjectiveKind =>
  !event.objective || event.objective.type === "dialogue_complete" ? "dialogue" : event.objective.type === "recipe_experiment" ? "recipe_experiment" : event.objective.type === "contest_entry" ? "contest_entry" : "other";

const rewardIngredientIds = (events: readonly MapEventLike[]): string[] =>
  events.flatMap((event) => (event.rewards ?? []).filter((reward) => reward.kind === "unlockIngredient" && reward.id).map((reward) => reward.id!));

/**
 * Pure projection for the five-province map. Every region is always selectable (free order, no soft-lock);
 * only event text/ingredient names are gated by what the player has actually earned. Locked events show no text.
 * Seasons are display information: they never change `unlocked`, and nothing here removes owned stock.
 */
export function buildFiveRegionMapViewModel(
  regions: readonly RegionLike[],
  events: readonly MapEventLike[],
  progress: MapProgress,
  t: (key: string) => string,
  selectedRegionId: string | null,
  options: MapViewOptions = {},
): FiveRegionMapViewModel {
  const lockedLabel = options.lockedLabel ?? "???";
  const visuals = options.ingredientVisuals ?? {};
  const done = new Set(progress.completedEventIds);
  const ctx: StatusContext = { done, history: new Set(progress.occurrenceHistory ?? []), ...(options.seasons && options.gameDay !== undefined ? { calendar: options.seasons.calendar, gameDay: options.gameDay } : {}) };
  const nodes = regions.map((region): RegionNodeViewModel => {
    const own = events.filter((event) => event.regionId === region.id && isListed(event, ctx));
    const visit = progress.visitedRegions[region.id];
    return {
      id: region.id,
      mapArea: region.mapArea,
      name: t(region.nameKey),
      visited: Boolean(visit),
      firstVisitedDay: visit?.firstVisitedGameDay,
      availableEvents: own.filter((event) => eventStatus(event, ctx) === "available").length,
      completedEvents: own.filter((event) => eventStatus(event, ctx) === "complete").length,
      totalEvents: own.length,
    };
  });
  let selected: RegionDetailViewModel | null = null;
  if (selectedRegionId !== null) {
    const node = nodes.find((candidate) => candidate.id === selectedRegionId);
    if (!node) throw new Error("unknown_region_id");
    const own = events.filter((event) => event.regionId === selectedRegionId && isListed(event, ctx));
    // Real unlock state wins; fall back to "reward of a completed event" only when the caller did not pass the unlocked list.
    const unlockedIds = new Set(progress.unlockedIngredientIds ?? rewardIngredientIds(own.filter((event) => done.has(event.id))));
    const season = options.seasons && options.gameDay !== undefined ? seasonForGameDay(options.seasons.calendar, options.gameDay) : undefined;
    const cookable = options.cookableIngredientIds ? new Set(options.cookableIngredientIds) : undefined;
    const seasonalEntries = options.seasons?.regions[selectedRegionId];
    const rows: { id: string; seasons: "all" | readonly Season[] | undefined; inSeason: boolean | undefined }[] = seasonalEntries
      ? seasonalEntries.map((entry) => ({ id: entry.ingredientId, seasons: entry.seasons, inSeason: season ? isInSeason(entry, season) : undefined }))
      : [...new Set(rewardIngredientIds(own))].map((id) => ({ id, seasons: undefined, inSeason: undefined }));
    selected = {
      node,
      currentSeason: season,
      events: own.map((event): RegionEventRow => {
        const status = eventStatus(event, ctx);
        const kind = objectiveKind(event);
        const facts = options.objectiveFacts;
        const objectiveMet = kind === "recipe_experiment" ? Boolean(facts?.completedRecipeExperiments.includes(event.objective?.techniqueId ?? event.id))
          : kind === "contest_entry" ? Boolean(facts?.completedContestEntries.includes(event.objective?.contestId ?? event.id)) : true;
        return {
          id: event.id, status, title: status === "locked" ? lockedLabel : t(event.titleKey), summary: status === "locked" ? "" : t(event.summaryKey),
          objective: kind, objectiveMet, techniqueId: event.objective?.techniqueId, contestId: event.objective?.contestId,
        };
      }),
      ingredients: rows.map((row): RegionIngredientViewModel => {
        const unlocked = unlockedIds.has(row.id);
        return {
          id: row.id,
          unlocked,
          name: unlocked ? t(`story.item.${row.id}`) : lockedLabel,
          visualAssetId: unlocked ? visuals[row.id] : undefined,
          seasons: row.seasons,
          inSeasonNow: row.inSeason,
          cookable: cookable ? cookable.has(row.id) : undefined,
        };
      }),
    };
  }
  return { nodes, selected, visitedCount: nodes.filter((node) => node.visited).length };
}
