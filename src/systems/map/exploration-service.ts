import type { EventState, RegionVisitRecord } from "../events/event-engine.js";

export interface RegionDefinition {
  id: string;
}

export type ExplorationProgress = Omit<EventState, "money">;
export type RegionVisitResult = {
  applied: boolean;
  reason: "applied" | "already_applied" | "unknown_region" | "invalid_visit";
  state: ExplorationProgress;
};

/** Records freely ordered region visits; region data and visit identity are injected. */
export class ExplorationService {
  private readonly regionIds: ReadonlySet<string>;

  constructor(regions: readonly RegionDefinition[]) {
    const ids = regions.map((region) => region.id);
    if (ids.length !== 5 || ids.some((id) => !id) || new Set(ids).size !== ids.length) throw new Error("invalid_region_catalog");
    this.regionIds = new Set(ids);
  }

  visit(progress: ExplorationProgress, regionId: string, visitId: string, gameDay: number): RegionVisitResult {
    if (!visitId.trim() || visitId.trim() !== visitId || !Number.isSafeInteger(gameDay) || gameDay < 1) return { applied: false, reason: "invalid_visit", state: cloneProgress(progress) };
    if (!this.regionIds.has(regionId)) return { applied: false, reason: "unknown_region", state: cloneProgress(progress) };
    const visitedRegions = cloneVisits(progress.visitedRegions ?? {});
    const previous = visitedRegions[regionId];
    if (Object.values(visitedRegions).some((record) => record.visitIds.includes(visitId))) {
      return { applied: false, reason: "already_applied", state: { ...cloneProgress(progress), visitedRegions } };
    }
    const record: RegionVisitRecord = previous
      ? { firstVisitedGameDay: previous.firstVisitedGameDay, visitIds: [...previous.visitIds, visitId] }
      : { firstVisitedGameDay: gameDay, visitIds: [visitId] };
    visitedRegions[regionId] = record;
    return { applied: true, reason: "applied", state: { ...cloneProgress(progress), visitedRegions } };
  }
}

function cloneVisits(visits: Record<string, RegionVisitRecord>): Record<string, RegionVisitRecord> {
  return Object.fromEntries(Object.entries(visits).map(([id, record]) => [id, { firstVisitedGameDay: record.firstVisitedGameDay, visitIds: [...record.visitIds] }]));
}

function cloneProgress(progress: ExplorationProgress): ExplorationProgress {
  return {
    ...structuredClone(progress),
    completedEventIds: [...progress.completedEventIds],
    unlockedIngredientIds: [...progress.unlockedIngredientIds],
    unlockedTechniqueIds: [...progress.unlockedTechniqueIds],
    flags: [...progress.flags],
    occurrenceHistory: [...(progress.occurrenceHistory ?? [])],
    ingredientUnlockGameDays: { ...(progress.ingredientUnlockGameDays ?? {}) },
    techniqueUnlockGameDays: { ...(progress.techniqueUnlockGameDays ?? {}) },
    visitedRegions: cloneVisits(progress.visitedRegions ?? {}),
  };
}
