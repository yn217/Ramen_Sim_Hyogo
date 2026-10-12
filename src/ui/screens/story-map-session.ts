import { EventEngine, type EventResult, type EventState, type GameEvent } from "../../systems/events/event-engine.js";
import { ExplorationService, type RegionDefinition, type RegionVisitResult } from "../../systems/map/exploration-service.js";

/** Storage for the story-mode progress only (kept apart from the ramen-making mode save). */
export interface StoryProgressStore {
  load(): unknown;
  save(state: EventState): void;
}

export const STORY_MAP_SAVE_KEY = "ramen-sim.story-map.v1";
const SCHEMA_VERSION = 1;

export function createLocalStorageStoryStore(storage: Pick<Storage, "getItem" | "setItem">, key: string = STORY_MAP_SAVE_KEY): StoryProgressStore {
  return {
    load: () => {
      try {
        const raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    save: (state) => {
      try {
        storage.setItem(key, JSON.stringify({ schemaVersion: SCHEMA_VERSION, state }));
      } catch {
        /* storage unavailable: progress stays in memory */
      }
    },
  };
}

const emptyState = (): EventState => ({
  completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0,
  occurrenceHistory: [], ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
});

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");

/** Validate a stored blob; any structural problem means "start fresh" rather than a crash (a corrupt save must not soft-lock the map). */
export function parseStoredStoryState(raw: unknown): EventState | null {
  const blob = raw as { schemaVersion?: unknown; state?: Partial<EventState> } | null;
  const s = blob?.state;
  if (!blob || blob.schemaVersion !== SCHEMA_VERSION || !s || typeof s !== "object") return null;
  if (!isStringArray(s.completedEventIds) || !isStringArray(s.unlockedIngredientIds) || !isStringArray(s.unlockedTechniqueIds) || !isStringArray(s.flags)) return null;
  if (typeof s.money !== "number" || !Number.isFinite(s.money)) return null;
  const visits = s.visitedRegions ?? {};
  for (const record of Object.values(visits)) {
    if (!record || !Number.isSafeInteger(record.firstVisitedGameDay) || !isStringArray(record.visitIds)) return null;
  }
  return { ...emptyState(), ...s, visitedRegions: visits } as EventState;
}

export type StoryMapSessionEvent = GameEvent & { dialogueId?: string };

/**
 * Story-map progress: visits go through ExplorationService, event completion through EventEngine (idempotent by occurrence id),
 * and every applied command is persisted. "Playing" an event means its dialogue was run to the end (the caller runs the
 * dialogue; this session only records the committed result), so the engine's dialogue_complete objective is satisfied by the
 * event's own dialogueId.
 */
export class StoryMapSession {
  private engine: EventEngine;
  private readonly exploration: ExplorationService;

  constructor(
    private readonly events: readonly StoryMapSessionEvent[],
    regions: readonly RegionDefinition[],
    private readonly store: StoryProgressStore,
    private gameDay: number = 1,
  ) {
    this.exploration = new ExplorationService(regions);
    this.engine = new EventEngine(parseStoredStoryState(store.load()) ?? emptyState());
  }

  state(): EventState {
    return this.engine.getState();
  }

  setGameDay(day: number): void {
    this.gameDay = day;
  }

  visit(regionId: string): RegionVisitResult {
    const before = this.engine.getState();
    const result = this.exploration.visit(before, regionId, `visit:${regionId}`, this.gameDay);
    if (result.applied) {
      this.engine = new EventEngine({ ...result.state, money: before.money });
      this.persist();
    }
    return result;
  }

  playEvent(eventId: string): EventResult {
    const event = this.events.find((candidate) => candidate.id === eventId);
    if (!event) return { applied: false, reason: "requirements_not_met", state: this.engine.getState() };
    const result = this.engine.complete(event, "once", { gameDay: this.gameDay, completedDialogues: event.dialogueId ? [event.dialogueId] : [] });
    if (result.applied) this.persist();
    return result;
  }

  private persist(): void {
    this.store.save(this.engine.getState());
  }
}
