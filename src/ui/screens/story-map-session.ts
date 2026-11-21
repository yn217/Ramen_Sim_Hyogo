import { EventEngine, type EventResult, type EventState, type GameEvent } from "../../systems/events/event-engine.js";
import type { EventCompletionProof, EventContext } from "../../systems/events/event-engine.js";
import type { StoryAcquisitionSession } from "../../core/application/story-acquisition-session.js";
import type { HarvestTimingState } from "../../systems/minigames/harvest-timing.js";
import { seasonalOccurrence, type RegionalSeasonData } from "../../systems/map/regional-seasons.js";
import { ExplorationService, type RegionDefinition, type RegionVisitResult } from "../../systems/map/exploration-service.js";

/**
 * Story progress is exactly the EventState slice: completed events, unlocks, flags, region visits. It deliberately contains no
 * map geometry, selection, scroll or screen state, and no ramen-making (free cooking) data: those saves stay separate.
 */
export type StoryProgress = EventState;

export type StoryLoadResult =
  | { status: "empty" }
  | { status: "ok"; state: StoryProgress }
  | { status: "corrupt"; reason: string };
export type StorySaveResult = { ok: true } | { ok: false; reason: string };

/**
 * The single seam to the game-wide save. The game (GameSession / SavePort) implements this over its own story slot; the map
 * never keeps a second source of truth. A command is applied only if `save` succeeds, otherwise it is rolled back.
 */
export interface StoryProgressPort {
  /** Stable save identity used by display-only UI effects to distinguish a slot reload from gameplay progress. */
  readonly saveIdentity?: string;
  /** Event IDs with a persisted optional acquisition bonus that has not been claimed. */
  pendingAcquisitionEventIds?(): string[];
  createAcquisition?(event: GameEvent, context: EventContext): StoryAcquisitionSession<HarvestTimingState> | undefined;
  load(): StoryLoadResult;
  save(state: StoryProgress, completion?: EventCompletionProof): StorySaveResult;
  /** Atomically replace the complete owning Story save with a fresh campaign. */
  reset?(state: StoryProgress): StorySaveResult;
  /** Keep a copy of unreadable data before it can be replaced. Called only after the player agreed to start fresh. */
  quarantine?(): void;
}

export type StoryMapCommandReason = EventResult["reason"] | RegionVisitResult["reason"] | "save_failed" | "save_corrupt" | "unknown_event" | "not_in_season";
export interface StoryMapCommandResult { applied: boolean; reason: StoryMapCommandReason; state: StoryProgress }

/** Facts the game (cooking / contest systems) holds; the map never invents them. */
export interface StoryObjectiveFacts {
  /** technique ids (or event ids) for which a recipe experiment was committed */
  completedRecipeExperiments: readonly string[];
  completedContestEntries: readonly string[];
}

export interface StoryMapSessionOptions {
  /** Provisional season calendar. With it, seasonal events run only in their season and are recorded per occurrence (year). */
  calendar?: RegionalSeasonData["calendar"];
  /** Supplies the current objective facts when an event needs more than its dialogue (recipe_experiment / contest_entry). */
  objectiveFacts?: () => StoryObjectiveFacts;
  gameDay?: number;
  /** Wallet supplied by the owning story GameSession when this is a new slot or an explicitly recovered save. */
  initialMoney?: number;
  /** Fired after every applied-and-saved change with the new state (so the owner can mirror it). */
  onChange?: (state: StoryProgress) => void;
  /** Fired whenever persisting fails; the change that caused it has been rolled back. */
  onSaveError?: (reason: string) => void;
}

export const STORY_PROGRESS_SCHEMA_VERSION = 1;
export const STORY_MAP_SAVE_KEY = "ramen-sim.story-map.v1";

const emptyState = (money = 0): StoryProgress => ({
  completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money,
  occurrenceHistory: [], ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
});

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");

/** Strict check of a stored blob. Returns a reason string on any structural problem. */
export function checkStoredStoryState(raw: unknown): { state: StoryProgress } | { reason: string } {
  const blob = raw as { schemaVersion?: unknown; state?: Partial<StoryProgress> } | null;
  if (!blob || typeof blob !== "object") return { reason: "not_an_object" };
  if (blob.schemaVersion !== STORY_PROGRESS_SCHEMA_VERSION) return { reason: "unsupported_schema_version" };
  const s = blob.state;
  if (!s || typeof s !== "object") return { reason: "missing_state" };
  if (!isStringArray(s.completedEventIds) || !isStringArray(s.unlockedIngredientIds) || !isStringArray(s.unlockedTechniqueIds) || !isStringArray(s.flags)) return { reason: "invalid_lists" };
  if (typeof s.money !== "number" || !Number.isSafeInteger(s.money) || s.money < 0) return { reason: "invalid_money" };
  const visits = s.visitedRegions ?? {};
  for (const record of Object.values(visits)) {
    if (!record || !Number.isSafeInteger(record.firstVisitedGameDay) || !isStringArray(record.visitIds)) return { reason: "invalid_visits" };
  }
  return { state: { ...emptyState(), ...s, visitedRegions: visits } as StoryProgress };
}

/**
 * localStorage adapter (demo / standalone). The real game replaces it with a port over its own save. Unreadable data is
 * reported as `corrupt` (never treated as empty) and is only replaced after `quarantine()` kept a copy.
 */
export function createLocalStoragePort(storage: Pick<Storage, "getItem" | "setItem">, key: string = STORY_MAP_SAVE_KEY): StoryProgressPort {
  const write = (state: StoryProgress): StorySaveResult => {
    try {
      const payload = JSON.stringify({ schemaVersion: STORY_PROGRESS_SCHEMA_VERSION, state });
      storage.setItem(key, payload);
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "storage_write_failed" };
    }
  };
  return {
    saveIdentity: key,
    load: () => {
      let raw: string | null;
      try {
        raw = storage.getItem(key);
      } catch {
        return { status: "corrupt", reason: "storage_unreadable" };
      }
      if (raw === null || raw === "") return { status: "empty" };
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return { status: "corrupt", reason: "invalid_json" };
      }
      const checked = checkStoredStoryState(parsed);
      return "state" in checked ? { status: "ok", state: checked.state } : { status: "corrupt", reason: checked.reason };
    },
    save: write,
    reset: write,
    quarantine: () => {
      try {
        const raw = storage.getItem(key);
        if (raw !== null) storage.setItem(`${key}.corrupt`, raw);
      } catch {
        /* nothing more we can do; the caller is told via the save result */
      }
    },
  };
}

export type StoryMapSessionEvent = GameEvent & { dialogueId?: string };

/**
 * Story-map commands: visits go through ExplorationService, event completion through EventEngine (idempotent by occurrence id).
 * "Playing" an event means its dialogue ran to the end (the caller runs the dialogue); only then is it committed.
 *
 * Persistence: every applied command is saved through the port; if saving fails the command is rolled back, `onSaveError` fires
 * and `lastSaveError` is set, so memory and storage never disagree. A corrupt save blocks all commands (`status === "corrupt"`)
 * until the player explicitly calls `startFresh()`; it is never silently overwritten.
 */
export class StoryMapSession {
  private engine: EventEngine;
  private readonly exploration: ExplorationService;
  private loadStatus: "ready" | "corrupt";
  private corruptReason: string | undefined;
  private saveError: string | undefined;
  private gameDay: number;

  constructor(
    private readonly events: readonly StoryMapSessionEvent[],
    regions: readonly RegionDefinition[],
    private readonly port: StoryProgressPort,
    private readonly options: StoryMapSessionOptions = {},
  ) {
    this.gameDay = options.gameDay ?? 1;
    this.exploration = new ExplorationService(regions);
    const loaded = port.load();
    if (loaded.status === "corrupt") {
      this.loadStatus = "corrupt";
      this.corruptReason = loaded.reason;
      this.engine = new EventEngine(emptyState(options.initialMoney));
    } else {
      this.loadStatus = "ready";
      this.engine = new EventEngine(loaded.status === "ok" ? loaded.state : emptyState(options.initialMoney));
    }
  }

  get status(): "ready" | "corrupt" { return this.loadStatus; }
  get corruptionReason(): string | undefined { return this.corruptReason; }
  get lastSaveError(): string | undefined { return this.saveError; }
  state(): StoryProgress { return this.engine.getState(); }
  setGameDay(day: number): void { this.gameDay = day; }
  clearSaveError(): void { this.saveError = undefined; }

  /** The owner changed the state elsewhere (e.g. the game loaded another slot): adopt it without writing. */
  adopt(state: StoryProgress): void {
    this.engine = new EventEngine(state);
    this.loadStatus = "ready";
    this.corruptReason = undefined;
  }

  /** Explicit player choice after a corrupt load: keep a copy of the bad data, then begin an empty story. */
  startFresh(): StorySaveResult {
    if (this.loadStatus !== "corrupt") return { ok: true };
    try { this.port.quarantine?.(); } catch (error) { return this.fail(error instanceof Error ? error.message : "save_quarantine_failed"); }
    return this.startNewGame();
  }

  /** Explicitly starts over a valid campaign. The port replaces the whole Story-owned save atomically. */
  startNewGame(): StorySaveResult {
    const fresh = emptyState(this.options.initialMoney);
    const saved = this.port.reset?.(fresh) ?? this.port.save(fresh);
    if (!saved.ok) return this.fail(saved.reason);
    this.engine = new EventEngine(fresh);
    this.loadStatus = "ready";
    this.corruptReason = undefined;
    this.saveError = undefined;
    this.options.onChange?.(this.engine.getState());
    return saved;
  }

  visit(regionId: string): StoryMapCommandResult {
    if (this.loadStatus === "corrupt") return { applied: false, reason: "save_corrupt", state: this.engine.getState() };
    const before = this.engine.getState();
    const result = this.exploration.visit(before, regionId, `visit:${regionId}`, this.gameDay);
    if (!result.applied) return { applied: false, reason: result.reason, state: before };
    return this.commit(before, { ...result.state, money: before.money }, "applied");
  }

  playEvent(eventId: string): StoryMapCommandResult {
    if (this.loadStatus === "corrupt") return { applied: false, reason: "save_corrupt", state: this.engine.getState() };
    const before = this.engine.getState();
    const event = this.events.find((candidate) => candidate.id === eventId);
    if (!event) return { applied: false, reason: "unknown_event", state: before };
    // Dry-run on a copy so nothing changes unless the save succeeds.
    const trial = new EventEngine(before);
    const facts = this.options.objectiveFacts?.();
    // Seasonal events: only while running, and each year/season is its own occurrence (an earlier year never blocks this one).
    const occurrence = this.options.calendar ? seasonalOccurrence((event as { repeat?: { mode?: string; season?: string; occurrenceKey?: string } }).repeat, this.options.calendar, this.gameDay) : null;
    if (occurrence && !occurrence.active) return { applied: false, reason: "not_in_season", state: before };
    // Story events and their ingredient unlocks always progress without requiring the optional mini-game.
    const occurrenceId = occurrence?.occurrenceId ?? "once";
    const context: EventContext = {
      gameDay: this.gameDay,
      completedDialogues: event.dialogueId ? [event.dialogueId] : [],
      ...(facts ? { completedRecipeExperiments: facts.completedRecipeExperiments, completedContestEntries: facts.completedContestEntries } : {}),
    };
    const result = trial.complete(event, occurrenceId, context);
    if (!result.applied) return { applied: false, reason: result.reason, state: before };
    return this.commit(before, trial.getState(), "applied", { eventId: event.id, occurrenceId, context });
  }

  private commit(before: StoryProgress, next: StoryProgress, reason: "applied", completion?: EventCompletionProof): StoryMapCommandResult {
    const saved = this.port.save(next, completion);
    if (!saved.ok) {
      this.fail(saved.reason);
      return { applied: false, reason: "save_failed", state: before };
    }
    this.engine = new EventEngine(next);
    this.saveError = undefined;
    this.options.onChange?.(this.engine.getState());
    return { applied: true, reason, state: this.engine.getState() };
  }

  private fail(reason: string): StorySaveResult {
    this.saveError = reason;
    this.options.onSaveError?.(reason);
    return { ok: false, reason };
  }
}

export interface StoryRewardSummary {
  ingredientIds: string[];
  techniqueIds: string[];
  /** Change in the story state's money (the shell owns real money and must credit it, idempotently, from onChange). */
  moneyDelta: number;
}

/** What a committed command newly granted, computed from the before/after states (never from the event definition). */
export function describeStoryRewards(before: StoryProgress, after: StoryProgress): StoryRewardSummary {
  const had = (list: readonly string[]) => new Set(list);
  const ingredients = had(before.unlockedIngredientIds);
  const techniques = had(before.unlockedTechniqueIds);
  return {
    ingredientIds: after.unlockedIngredientIds.filter((id) => !ingredients.has(id)),
    techniqueIds: after.unlockedTechniqueIds.filter((id) => !techniques.has(id)),
    moneyDelta: after.money - before.money,
  };
}

/**
 * Immutable, idempotent way for the shell to record a finished cooking experiment or contest entry
 * (call it from the real cooking/contest result, never from the map). Re-recording returns the same object.
 */
export function recordObjectiveFact(facts: StoryObjectiveFacts, kind: "recipe_experiment" | "contest_entry", id: string): StoryObjectiveFacts {
  const key = kind === "recipe_experiment" ? "completedRecipeExperiments" : "completedContestEntries";
  return facts[key].includes(id) ? facts : { ...facts, [key]: [...facts[key], id] };
}

/** What the game-wide save must offer for the story slot. The slot holds the raw story object; the game owns where it lives. */
export interface StoryHostSlot {
  /** The stored story slot value, or undefined when none exists. Throwing means the slot is unreadable. */
  read(): unknown;
  /** Persist the story slot value. Throwing means the write failed (the map then rolls the command back). */
  write(value: unknown): void;
  /** Keep a copy of the unreadable value before it can be replaced. */
  quarantine?(raw: unknown): void;
}

/** Adapter for the game's own save: no storage of its own, validation identical to the localStorage port. */
export function createHostSlotPort(slot: StoryHostSlot): StoryProgressPort {
  return {
    load: () => {
      let raw: unknown;
      try {
        raw = slot.read();
      } catch {
        return { status: "corrupt", reason: "slot_unreadable" };
      }
      if (raw === undefined || raw === null) return { status: "empty" };
      const checked = checkStoredStoryState(raw);
      return "state" in checked ? { status: "ok", state: checked.state } : { status: "corrupt", reason: checked.reason };
    },
    save: (state) => {
      try {
        slot.write({ schemaVersion: STORY_PROGRESS_SCHEMA_VERSION, state });
        return { ok: true };
      } catch (error) {
        return { ok: false, reason: error instanceof Error ? error.message : "slot_write_failed" };
      }
    },
    ...(slot.quarantine ? { quarantine: () => { try { slot.quarantine!(slot.read()); } catch { /* nothing readable to keep */ } } } : {}),
  };
}
