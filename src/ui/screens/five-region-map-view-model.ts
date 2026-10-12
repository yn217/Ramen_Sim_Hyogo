import type { StoryEventLike } from "./quest-log-view-model.js";

export interface RegionLike { id: string; nameKey: string; mapArea: string; nameJa?: string; nameEn?: string }
export interface MapEventLike extends StoryEventLike {
  rewards?: readonly { kind: string; id?: string }[];
}
export interface MapProgress {
  completedEventIds: readonly string[];
  visitedRegions: Readonly<Record<string, { firstVisitedGameDay: number; visitIds: readonly string[] }>>;
}

export type EventStatus = "complete" | "available" | "locked";
export interface RegionEventRow { id: string; title: string; summary: string; status: EventStatus }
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
export interface RegionDetailViewModel {
  node: RegionNodeViewModel;
  events: RegionEventRow[];
  /** Ingredient ids unlocked by this region's events: only those already earned are named. */
  ingredients: { id: string; name: string; unlocked: boolean; visualAssetId: string | undefined }[];
}
export interface FiveRegionMapViewModel {
  nodes: RegionNodeViewModel[];
  selected: RegionDetailViewModel | null;
  visitedCount: number;
}

const eventStatus = (event: MapEventLike, done: ReadonlySet<string>): EventStatus =>
  done.has(event.id) ? "complete" : event.requiresCompleted.every((id) => done.has(id)) ? "available" : "locked";

/**
 * Pure projection for the five-province map. Every region is always selectable (free order, no soft-lock);
 * only event text/ingredient names are gated by what the player has actually earned. Locked events show no text.
 */
export function buildFiveRegionMapViewModel(
  regions: readonly RegionLike[],
  events: readonly MapEventLike[],
  progress: MapProgress,
  t: (key: string) => string,
  selectedRegionId: string | null,
  lockedLabel = "???",
  /** ingredient id -> visual asset id (data/ingredients/story-unlock-ingredients.json). */
  ingredientVisuals: Readonly<Record<string, string>> = {},
): FiveRegionMapViewModel {
  const done = new Set(progress.completedEventIds);
  const nodes = regions.map((region): RegionNodeViewModel => {
    const own = events.filter((event) => event.regionId === region.id);
    const visit = progress.visitedRegions[region.id];
    return {
      id: region.id,
      mapArea: region.mapArea,
      name: t(region.nameKey),
      visited: Boolean(visit),
      firstVisitedDay: visit?.firstVisitedGameDay,
      availableEvents: own.filter((event) => eventStatus(event, done) === "available").length,
      completedEvents: own.filter((event) => done.has(event.id)).length,
      totalEvents: own.length,
    };
  });
  let selected: RegionDetailViewModel | null = null;
  if (selectedRegionId !== null) {
    const node = nodes.find((candidate) => candidate.id === selectedRegionId);
    if (!node) throw new Error("unknown_region_id");
    const own = events.filter((event) => event.regionId === selectedRegionId);
    const ingredientIds = [...new Set(own.flatMap((event) => (event.rewards ?? []).filter((reward) => reward.kind === "unlockIngredient" && reward.id).map((reward) => reward.id!)))];
    selected = {
      node,
      events: own.map((event): EventRowStatus => {
        const status = eventStatus(event, done);
        return { id: event.id, status, title: status === "locked" ? lockedLabel : t(event.titleKey), summary: status === "locked" ? "" : t(event.summaryKey) };
      }),
      ingredients: ingredientIds.map((id) => {
        const earned = own.some((event) => done.has(event.id) && (event.rewards ?? []).some((reward) => reward.kind === "unlockIngredient" && reward.id === id));
        return { id, unlocked: earned, name: earned ? t(`story.item.${id}`) : lockedLabel, visualAssetId: earned ? ingredientVisuals[id] : undefined };
      }),
    };
  }
  return { nodes, selected, visitedCount: nodes.filter((node) => node.visited).length };
}
type EventRowStatus = RegionEventRow;
