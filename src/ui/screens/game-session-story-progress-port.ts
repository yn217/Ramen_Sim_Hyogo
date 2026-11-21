import { GameSession } from "../../core/application/game-session.js";
import { createStoryHarvestAcquisition } from "../../core/application/story-harvest-acquisition.js";
import type { GameEvent, EventCompletionProof, EventContext } from "../../systems/events/event-engine.js";
import type { EventState } from "../../systems/events/event-engine.js";
import { LocalStorageGameSavePort } from "../../systems/save/local-storage-game-save.js";
import type { SavePort } from "../../systems/save/save.js";
import { createNewGame } from "../../systems/shell/title-menu.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import type { PrototypeCatalogue } from "../../systems/cooking/prototype/index.js";
import { buyStoryPacks, rescueStoryPacks, type PantryResult } from "./story-pantry.js";
import { closeStoryDay } from "./story-day.js";
import { commitStoryServiceDay, createStoryShopSimulation, storyMenuRecipe } from "./story-service-day.js";
import type { ServiceDayResult } from "../../systems/economy/customer-service.js";
import type { GameCommand } from "../../core/state/commands.js";
import type { RecipeCommand } from "../../systems/cooking/recipes/recipe-editor.js";
import { TutorialService, type TutorialStep } from "../../systems/tutorial/tutorial-service.js";
import tutorialCatalog from "../../../data/tutorial/tutorial-steps.prototype.json" with { type: "json" };
import { checkStoredStoryState, STORY_MAP_SAVE_KEY, STORY_PROGRESS_SCHEMA_VERSION, type StoryProgress, type StoryProgressPort } from "./story-map-session.js";

export const STORY_GAME_SAVE_SLOT = "story-slot-1";
export const STORY_INITIAL_MONEY = 100;

const EMPTY_CATALOG: GameSessionCatalog = { offers: {}, ingredients: {}, techniques: {} };
type GameSessionCatalog = Parameters<typeof createNewGame>[0];
type LegacyStorage = Pick<Storage, "getItem" | "setItem">;
const TUTORIAL_STEPS = (tutorialCatalog as { steps: TutorialStep[] }).steps;

const emptyProgress = (money: number): EventState => ({
  completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money,
  occurrenceHistory: [], ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
});

export interface GameSessionStoryProgressPortOptions {
  savePortFactory?: () => SavePort;
  slotId?: string;
  legacyStorageFactory?: () => LegacyStorage;
  legacyKey?: string;
  initialMoney?: number;
}

/**
 * Adapts story-map progress to the app's one GameSession/SavePort boundary. The old standalone story key is read only for a
 * one-time copy migration; it is never used as a continuing save source and is left intact after migration.
 */
export class GameSessionStoryProgressPort implements StoryProgressPort {
  private savePort: SavePort | undefined;
  private session: GameSession | undefined;
  private corruptSource: "game" | "legacy" | undefined;
  private legacyRaw: string | undefined;
  private tutorialScene = "story";
  private loadGeneration = 0;

  get saveIdentity(): string { return `${this.slotId}:${this.loadGeneration}`; }
  constructor(private readonly options: GameSessionStoryProgressPortOptions = {}) {}

  get money(): number { return this.session?.snapshot.inventory.money ?? this.options.initialMoney ?? STORY_INITIAL_MONEY; }
  get completedEventIds(): string[] { return [...(this.session?.snapshot.storyProgress?.completedEventIds ?? [])]; }
  get gameDay(): number { return this.session?.snapshot.gameDay ?? 1; }
  pendingAcquisitionEventIds(): string[] { return [...(this.session?.snapshot.storyPendingAcquisitionEventIds ?? [])]; }

  createAcquisition(event: GameEvent, context: EventContext) {
    if (this.corruptSource || !this.session) return undefined;
    return createStoryHarvestAcquisition(this.session, event, this.slotId, context);
  }

  setTutorialScene(scene: "story" | "cooking" | "map"): void { this.tutorialScene = scene; }
  nextTutorialStep(): TutorialStep | null { return this.session?.nextTutorialStep() ?? null; }
  completeTutorialStep(stepId: string): { ok: true } | { ok: false; reason: string } {
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    const result = this.session.completeTutorialStepAndSave(stepId, this.slotId);
    return result.ok ? { ok: true } : { ok: false, reason: result.reason };
  }
  skipTutorialStep(stepId: string): { ok: true } | { ok: false; reason: string } {
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    const result = this.session.skipTutorialStepAndSave(stepId, this.slotId);
    return result.ok ? { ok: true } : { ok: false, reason: result.reason };
  }

  load(): ReturnType<StoryProgressPort["load"]> {
    this.loadGeneration += 1;
    this.corruptSource = undefined;
    this.legacyRaw = undefined;
    try {
      const port = this.getSavePort();
      const record = port.read(this.slotId);
      if (record) {
        const session = GameSession.load(port, this.slotId, undefined, undefined, this.createTutorialService());
        const snapshot = session.snapshot;
        const state = this.checkedProgress(snapshot.storyProgress, snapshot.inventory.money);
        if (!state.ok) {
          this.corruptSource = "game";
          return { status: "corrupt", reason: state.reason };
        }
        this.session = session;
        return { status: "ok", state: state.progress };
      }
    } catch (error) {
      this.corruptSource = "game";
      return { status: "corrupt", reason: error instanceof Error ? error.message : "save_load_failed" };
    }

    try {
      const raw = this.legacyStorage().getItem(this.legacyKey);
      if (raw !== null) {
        this.legacyRaw = raw;
        let parsed: unknown;
        try { parsed = JSON.parse(raw); } catch { this.corruptSource = "legacy"; return { status: "corrupt", reason: "invalid_json" }; }
        const checked = checkStoredStoryState(parsed);
        if (!("state" in checked)) {
          this.corruptSource = "legacy";
          return { status: "corrupt", reason: checked.reason };
        }
        const port = this.getSavePort();
        // Legacy progress may already contain legitimate ingredient unlocks from before acquisition minigames existed.
        // Seed those as the session's starting facts so migration preserves them without granting new unlocks or stock.
        const legacyGame = createNewGame(EMPTY_CATALOG, checked.state.money);
        legacyGame.storyProgress = structuredClone(checked.state);
        const session = new GameSession(legacyGame, port, undefined, undefined, this.createTutorialService());
        const committed = session.commitStoryProgress(checked.state, this.slotId);
        if (!committed.ok) {
          this.corruptSource = "legacy";
          return { status: "corrupt", reason: `legacy_migration_${committed.reason}` };
        }
        this.session = session;
        return { status: "ok", state: checked.state };
      }
    } catch (error) {
      // Mark it so "start fresh" can recover instead of failing with save_not_corrupt.
      this.corruptSource = "legacy";
      return { status: "corrupt", reason: error instanceof Error ? error.message : "legacy_storage_read_failed" };
    }

    this.session = new GameSession(createNewGame(EMPTY_CATALOG, this.options.initialMoney ?? STORY_INITIAL_MONEY), this.getSavePort(), undefined, undefined, this.createTutorialService());
    return { status: "empty" };
  }

  save(progress: StoryProgress, completion?: EventCompletionProof): { ok: true } | { ok: false; reason: string } {
    if (this.corruptSource) return { ok: false, reason: "save_corrupt_requires_recovery" };
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    return this.session.commitStoryProgress(progress, this.slotId, completion);
  }

  /** Story kitchen host (see story-cooking-session.ts): kitchen state, stock and consumption live in this one session/save. */
  readKitchen(): PrototypeCookingSnapshot | undefined { return this.session?.snapshot.storyCooking; }
  stock(): Record<string, number> { return { ...(this.session?.snapshot.inventory.quantities ?? {}) }; }
  commitKitchen(input: { cooking: PrototypeCookingSnapshot; consume: Record<string, number>; transactionId: string | null; tutorialCommand?: RecipeCommand | GameCommand }): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    if (this.corruptSource) return { ok: false, reason: "save_corrupt_requires_recovery" };
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    return this.session.commitStoryKitchen(input, this.slotId);
  }

  /** Buy packs with story money (existing BUY_INGREDIENTS; saved before it counts). */
  buyPacks(catalogue: PrototypeCatalogue, request: { ingredientId: string; quantity: number; transactionId: string }): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    return this.pantry((session) => buyStoryPacks(session, this.getSavePort(), this.slotId, catalogue, request));
  }
  /** Daily rescue packs for the starter recipe when the player cannot cook it (existing BASIC_STOCK_RESTOCK). */
  rescuePacks(catalogue: PrototypeCatalogue, starterPacks: Record<string, number>): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    return this.pantry((session) => rescueStoryPacks(session, this.getSavePort(), this.slotId, catalogue, starterPacks));
  }
  private pantry(run: (session: GameSession) => PantryResult): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    if (this.corruptSource) return { ok: false, reason: "save_corrupt_requires_recovery" };
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    const done = run(this.session);
    if (!done.ok) return done;
    this.session = done.session;
    return { ok: true, code: done.code };
  }

  /** End the story day through the existing day commands; the live session changes only after the save succeeded. */
  advanceDay(expectedDay: number): { ok: true; gameDay: number } | { ok: false; reason: string } {
    if (this.corruptSource) return { ok: false, reason: "save_corrupt_requires_recovery" };
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    const served = this.session.snapshot.shopOperations?.serviceDays[expectedDay] !== undefined;
    let simulation;
    try { simulation = served ? createStoryShopSimulation() : undefined; } catch (error) { return { ok: false, reason: error instanceof Error ? error.message : "service_simulation_unavailable" }; }
    const closed = closeStoryDay(this.session, this.getSavePort(), this.slotId, expectedDay, simulation);
    if (!closed.ok) return closed;
    this.session = closed.session;
    return { ok: true, gameDay: closed.gameDay };
  }

  /** The story menu (the tasted story-kitchen recipe), or undefined when nothing has been tasted yet. */
  menuRecipeId(): string | undefined { return storyMenuRecipe(this.session?.snapshot.storyCooking)?.id; }
  /** Today's committed service, if any. Read-only view of the saved record. */
  todaySales(): ServiceDayResult | undefined { const s = this.session?.snapshot; return s ? s.shopOperations?.serviceDays[s.gameDay] : undefined; }

  /** Open the shop for today with the tasted story recipe (existing COMMIT_SERVICE_DAY; saved before it counts; once per day). */
  serveDay(expectedDay: number): { ok: true; code: "applied" | "already_applied"; sales: ServiceDayResult } | { ok: false; reason: string } {
    if (this.corruptSource) return { ok: false, reason: "save_corrupt_requires_recovery" };
    if (!this.session) return { ok: false, reason: "story_session_not_loaded" };
    const recipe = storyMenuRecipe(this.session.snapshot.storyCooking);
    if (!recipe) return { ok: false, reason: "no_tasted_recipe" };
    let simulation;
    try { simulation = createStoryShopSimulation(recipe); } catch (error) { return { ok: false, reason: error instanceof Error ? error.message : "service_simulation_unavailable" }; }
    const done = commitStoryServiceDay(this.session, this.getSavePort(), this.slotId, expectedDay, simulation);
    if (!done.ok) return done;
    this.session = done.session;
    return { ok: true, code: done.code, sales: done.sales };
  }

  reset(progress: StoryProgress): { ok: true } | { ok: false; reason: string } {
    if (this.corruptSource) return { ok: false, reason: "save_corrupt_requires_recovery" };
    const fresh = new GameSession(createNewGame(EMPTY_CATALOG, progress.money), this.getSavePort(), undefined, undefined, this.createTutorialService());
    const committed = fresh.commitStoryProgress(progress, this.slotId);
    if (committed.ok) {
      this.session = fresh;
      this.legacyRaw = undefined;
    }
    return committed;
  }

  quarantine(): void {
    if (this.corruptSource === "game") {
      const port = this.getSavePort();
      if (!port.quarantine) throw new Error("save_quarantine_unavailable");
      port.quarantine(this.slotId);
    } else if (this.corruptSource === "legacy") {
      // Back up the old story save when it can be read; unreadable legacy storage has nothing to back up, so recovery
      // still proceeds to a fresh game in the main save instead of leaving the player stuck on the corrupt dialog.
      let storage: ReturnType<GameSessionStoryProgressPort["legacyStorage"]> | undefined;
      let raw: string | null | undefined = this.legacyRaw;
      try { storage = this.legacyStorage(); if (raw === undefined) raw = storage.getItem(this.legacyKey); } catch { storage = undefined; }
      if (storage && raw !== null && raw !== undefined) {
        let backupKey = `${this.legacyKey}.corrupt`;
        let suffix = 1;
        while (storage.getItem(backupKey) !== null) backupKey = `${this.legacyKey}.corrupt.${suffix++}`;
        storage.setItem(backupKey, raw);
      }
    } else {
      throw new Error("save_not_corrupt");
    }
    this.session = new GameSession(createNewGame(EMPTY_CATALOG, this.options.initialMoney ?? STORY_INITIAL_MONEY), this.getSavePort(), undefined, undefined, this.createTutorialService());
    this.corruptSource = undefined;
    this.legacyRaw = undefined;
  }

  private get slotId(): string { return this.options.slotId ?? STORY_GAME_SAVE_SLOT; }
  private createTutorialService(): TutorialService {
    return new TutorialService(TUTORIAL_STEPS, undefined, { selectContextScene: () => this.tutorialScene });
  }
  private get legacyKey(): string { return this.options.legacyKey ?? `${STORY_MAP_SAVE_KEY}:slot1`; }
  private getSavePort(): SavePort {
    this.savePort ??= (this.options.savePortFactory ?? (() => new LocalStorageGameSavePort()))();
    return this.savePort;
  }
  private legacyStorage(): LegacyStorage {
    const factory = this.options.legacyStorageFactory ?? (() => globalThis.localStorage);
    const storage = factory();
    if (!storage) throw new Error("save_storage_unavailable");
    return storage;
  }
  private checkedProgress(progress: Omit<EventState, "money"> | undefined, money: number): { ok: true; progress: StoryProgress } | { ok: false; reason: string } {
    const result = checkStoredStoryState({ schemaVersion: STORY_PROGRESS_SCHEMA_VERSION, state: { ...emptyProgress(money), ...(progress ?? {}), money } });
    return "state" in result ? { ok: true, progress: result.state } : { ok: false, reason: result.reason };
  }
}

export function createGameSessionStoryProgressPort(options?: GameSessionStoryProgressPortOptions): GameSessionStoryProgressPort {
  return new GameSessionStoryProgressPort(options);
}

/** Shared SAVE01 owner used by the app shell and display-only tutorial overlay. */
export const storyProgressPort = createGameSessionStoryProgressPort();
