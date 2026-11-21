import { dispatch, type GameCommand } from "../state/commands.js";
import type { GameState, CommandResult } from "../state/types.js";
import { RecipeEditor, type RecipeCommand, type RecipeEditorState } from "../../systems/cooking/recipes/recipe-editor.js";
import { RecipeHistory } from "../../systems/cooking/history/recipe-history.js";
import { loadGame, saveGame, type SavePort, type SaveRecord } from "../../systems/save/save.js";
import { EventEngine, type EventState, type GameEvent, type EventContext, type EventCompletionProof, type EventResult } from "../../systems/events/event-engine.js";
import { ExplorationService, type RegionVisitResult } from "../../systems/map/exploration-service.js";
import type { BasicStockRestockService } from "../../systems/trade/basic-stock-restock.js";
import { TutorialService, type TutorialStep, type TutorialServiceOptions } from "../../systems/tutorial/tutorial-service.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import type { ShopSimulation } from "../../systems/economy/shop-simulation.js";
import { QuestService, type QuestFacts, type QuestView } from "../../systems/quests/quest-service.js";
import { commitAcquisitionReward, emptyRewardLedger, type MiniGameContext, type MiniGameDefinition, type MiniGameResult, type MiniGameSession, type RewardPolicy } from "../../systems/minigames/domain.js";
import { findStoryAcquisition, getStoryEvent } from "./story-acquisition-catalog.js";

export class GameSession {
  private editor: RecipeEditor;
  private persistedFingerprint: string;

  constructor(private state: GameState, private readonly savePort: SavePort, private readonly exploration?: ExplorationService, private readonly restock?: BasicStockRestockService, private readonly tutorial?: TutorialService, private readonly shopSimulation?: ShopSimulation, private readonly quests?: QuestService) {
    this.editor = state.recipeEditorState ? GameSession.restoreEditor(state.recipeEditorState) : new RecipeEditor(state.recipe);
    this.state = { ...state, recipe: this.editor.state.recipe, recipeEditorState: this.editor.state };
    if (tutorial) this.syncTutorialProgress(tutorial.restoreProgress(state.tutorialProgress ?? tutorial.serialize()));
    if (quests && this.state.trackedQuestId !== undefined) this.state = { ...this.state, trackedQuestId: quests.track(this.state.trackedQuestId) };
    this.persistedFingerprint = JSON.stringify(this.state);
  }

  get snapshot(): GameState { return structuredClone(this.state); }
  get recipeEditor(): RecipeEditor { return this.editor; }
  get hasUnsavedChanges(): boolean { return JSON.stringify(this.state) !== this.persistedFingerprint; }

  /** Create an isolated transaction session while retaining injected gameplay services (notably tutorial observation). */
  fork(state: GameState, savePort: SavePort, restock: BasicStockRestockService | undefined = this.restock): GameSession {
    return new GameSession(state, savePort, this.exploration, restock, this.tutorial, this.shopSimulation, this.quests);
  }

  completeEvent(event: GameEvent, occurrenceId: string, context: EventContext = {}): EventResult {
    const progress = this.state.storyProgress ?? { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
    const engine = new EventEngine({ ...structuredClone(progress), money: this.state.inventory.money });
    // Story progression and ingredient unlocks are independent of optional mini-games.
    const result = engine.complete(event, occurrenceId, { ...context, gameDay: this.state.gameDay });
    if (result.applied) {
      const { money, ...storyProgress } = result.state;
      this.state = { ...this.state, storyProgress: structuredClone(storyProgress), inventory: { ...this.state.inventory, money } };
      this.tutorial?.onEventCompleted(event.id);
      this.persistTutorialProgress();
    }
    return result;
  }

  /** Persist map-owned EventState and its wallet in one SavePort write; memory changes only after the write succeeds. */
  commitStoryProgress(progress: EventState, slotId: string, completion?: EventCompletionProof): { ok: true } | { ok: false; reason: string } {
    if (!slotId.trim()) return { ok: false, reason: "save_slot_required" };
    if (!Number.isSafeInteger(progress.money) || progress.money < 0) return { ok: false, reason: "invalid_story_money" };
    const current = this.state.storyProgress ?? { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
    const currentAsEventState = { ...structuredClone(current), money: this.state.inventory.money };
    if (completion) {
      if (!completion.eventId || !completion.occurrenceId.trim()) return { ok: false, reason: "invalid_story_event_completion" };
      const event = getStoryEvent(completion.eventId);
      if (!event) return { ok: false, reason: "unknown_story_event" };
      const result = new EventEngine(currentAsEventState).complete(event, completion.occurrenceId, {
        ...completion.context,
        gameDay: this.state.gameDay,
      });
      if (!result.applied) return { ok: false, reason: `story_event_${result.reason}` };
      if (JSON.stringify(result.state) !== JSON.stringify(progress)) return { ok: false, reason: "story_event_transition_mismatch" };
    } else {
      const monotonicLists: Array<keyof Pick<EventState, "completedEventIds" | "unlockedIngredientIds" | "unlockedTechniqueIds" | "flags" | "occurrenceHistory">> = [
        "completedEventIds", "unlockedIngredientIds", "unlockedTechniqueIds", "flags", "occurrenceHistory",
      ];
      const addsUnverifiedFacts = monotonicLists.some((field) =>
        (progress[field] ?? []).some((value) => !(currentAsEventState[field] ?? []).includes(value)),
      );
      const addsOrChangesUnlockDays = ([
        [progress.ingredientUnlockGameDays ?? {}, currentAsEventState.ingredientUnlockGameDays ?? {}],
        [progress.techniqueUnlockGameDays ?? {}, currentAsEventState.techniqueUnlockGameDays ?? {}],
      ] as const).some(([incoming, existing]) => Object.entries(incoming).some(([id, day]) => existing[id] !== day));
      if (progress.money !== currentAsEventState.money || addsUnverifiedFacts || addsOrChangesUnlockDays) {
        return { ok: false, reason: "story_event_completion_required" };
      }
    }
    const { money, ...storyProgress } = structuredClone(progress);
    // Map-only writes (e.g. region visits) may carry an old snapshot, but can never roll back event facts.
    for (const field of ["completedEventIds", "unlockedIngredientIds", "unlockedTechniqueIds", "flags", "occurrenceHistory"] as const) {
      storyProgress[field] = [...new Set([...(current[field] ?? []), ...(storyProgress[field] ?? [])])];
    }
    storyProgress.ingredientUnlockGameDays = { ...current.ingredientUnlockGameDays, ...storyProgress.ingredientUnlockGameDays };
    storyProgress.techniqueUnlockGameDays = { ...current.techniqueUnlockGameDays, ...storyProgress.techniqueUnlockGameDays };
    storyProgress.visitedRegions = { ...current.visitedRegions };
    for (const [regionId, visit] of Object.entries(progress.visitedRegions ?? {})) {
      const previous = storyProgress.visitedRegions[regionId];
      storyProgress.visitedRegions[regionId] = previous ? {
        firstVisitedGameDay: Math.min(previous.firstVisitedGameDay, visit.firstVisitedGameDay),
        visitIds: [...new Set([...previous.visitIds, ...visit.visitIds])],
      } : structuredClone(visit);
    }
    const tutorialBefore = this.tutorial?.serialize();
    if (this.tutorial) {
      const previousEvents = new Set(this.state.storyProgress?.completedEventIds ?? []);
      for (const eventId of storyProgress.completedEventIds) if (!previousEvents.has(eventId)) {
        this.tutorial.onEventCompleted(eventId);
        this.tutorial.completeTriggeredEventStep(eventId);
      }
      const previousVisits = this.state.storyProgress?.visitedRegions ?? {};
      const hasNewVisit = Object.entries(storyProgress.visitedRegions ?? {}).some(([regionId, record]) =>
        record.visitIds.some((visitId) => !(previousVisits[regionId]?.visitIds ?? []).includes(visitId)),
      );
      if (hasNewVisit) {
        this.tutorial.onEventCompleted("MAP_REGION_VISITED");
        this.tutorial.completeTriggeredEventStep("MAP_REGION_VISITED");
      }
    }
    const pendingAcquisitionEventIds = new Set(this.state.storyPendingAcquisitionEventIds ?? []);
    if (completion && findStoryAcquisition(completion.eventId)) {
      const bonusAlreadyClaimed = Object.values(this.state.storyAcquisitionRewards?.records ?? {})
        .some((record) => record.result.context?.eventId === completion.eventId);
      if (bonusAlreadyClaimed) pendingAcquisitionEventIds.delete(completion.eventId);
      else pendingAcquisitionEventIds.add(completion.eventId);
    }
    const next: GameState = {
      ...this.state,
      inventory: { ...this.state.inventory, money },
      storyProgress,
      storyPendingAcquisitionEventIds: [...pendingAcquisitionEventIds],
      ...(this.tutorial ? { tutorialProgress: this.tutorial.serialize() } : {}),
    };
    try {
      saveGame(this.savePort, slotId, next);
    } catch (error) {
      if (tutorialBefore && this.tutorial) this.tutorial.restoreProgress(tutorialBefore);
      return { ok: false, reason: error instanceof Error ? error.message : "save_write_failed" };
    }
    this.state = next;
    this.persistedFingerprint = JSON.stringify(next);
    return { ok: true };
  }

  /**
   * Story kitchen commit: the cooking snapshot, the consumed packs and the transaction id go into ONE SavePort write.
   * Memory changes only after that write succeeded. A transaction id that was already applied consumes nothing again.
   */
  commitStoryKitchen(input: { cooking: PrototypeCookingSnapshot; consume: Record<string, number>; transactionId: string | null; tutorialCommand?: RecipeCommand | GameCommand }, slotId: string): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    if (!slotId.trim()) return { ok: false, reason: "save_slot_required" };
    const { cooking, consume, transactionId, tutorialCommand } = input;
    if (transactionId !== null && (typeof transactionId !== "string" || !transactionId.trim())) {
      return { ok: false, reason: "transaction_id_required" };
    }
    if (transactionId === null && Object.keys(consume).length > 0) {
      return { ok: false, reason: "transaction_id_required" };
    }
    const applied = this.state.storyKitchenApplied ?? {};
    const repeated = transactionId !== null && Object.hasOwn(applied, transactionId);
    // A replay must be a true no-op. In particular, do not let a stale retry overwrite
    // a newer kitchen draft merely because its transaction has already been applied.
    if (repeated) return { ok: true, code: "already_applied" };
    const needs = consume;
    for (const [ingredientId, packs] of Object.entries(needs)) {
      if (!Number.isSafeInteger(packs) || packs <= 0) return { ok: false, reason: "invalid_pack_count" };
      const owned = this.state.inventory.quantities[ingredientId] ?? 0;
      if (!Number.isSafeInteger(owned) || owned < packs) return { ok: false, reason: `insufficient_inventory:${ingredientId}` };
    }
    const quantities = { ...this.state.inventory.quantities };
    const nonTradeable = this.state.inventory.nonTradeableQuantities ? { ...this.state.inventory.nonTradeableQuantities } : undefined;
    for (const [ingredientId, packs] of Object.entries(needs)) {
      quantities[ingredientId] = (quantities[ingredientId] ?? 0) - packs;
      if (nonTradeable && nonTradeable[ingredientId] !== undefined) nonTradeable[ingredientId] = Math.max(0, nonTradeable[ingredientId]! - packs);
    }
    const tutorialBefore = this.tutorial?.serialize();
    if (tutorialCommand) this.tutorial?.onCommandCommitted(tutorialCommand);
    const next: GameState = {
      ...this.state,
      inventory: { ...this.state.inventory, quantities, ...(nonTradeable ? { nonTradeableQuantities: nonTradeable } : {}) },
      storyCooking: structuredClone(cooking),
      ...(transactionId !== null ? { storyKitchenApplied: { ...applied, [transactionId]: { ...consume } } } : {}),
      ...(this.tutorial ? { tutorialProgress: this.tutorial.serialize() } : {}),
    };
    try {
      saveGame(this.savePort, slotId, next);
    } catch (error) {
      if (tutorialBefore && this.tutorial) this.tutorial.restoreProgress(tutorialBefore);
      return { ok: false, reason: error instanceof Error ? error.message : "save_write_failed" };
    }
    this.state = next;
    this.persistedFingerprint = JSON.stringify(next);
    return { ok: true, code: "applied" };
  }

  /**
   * Atomically commits an already completed acquisition mini-game with its event unlock and initial stock.
   * The game rules and stock amount remain injected data; this method only validates and persists the contract.
   */
  commitStoryAcquisition<S>(input: {
    transactionId: string;
    slotId: string;
    definition: MiniGameDefinition<S>;
    session: MiniGameSession<S>;
    result: MiniGameResult;
    expected: MiniGameContext & { gameId: string };
    event: GameEvent;
    occurrenceId: string;
    eventContext?: EventContext;
    rewardPolicy: RewardPolicy;
  }): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    const { transactionId, slotId, definition, session, result, expected, event, occurrenceId, eventContext, rewardPolicy } = input;
    if (!slotId.trim()) return { ok: false, reason: "save_slot_required" };
    if (event.id !== expected.eventId || !(event.rewards ?? []).some((reward) => reward.kind === "unlockIngredient" && reward.id === expected.ingredientId)) {
      return { ok: false, reason: "acquisition_event_missing_unlock_reward" };
    }
    // Every mapped ingredient remains eligible for its optional starting-stock bonus, even when the
    // story event already unlocked it. The reward ledger, not the unlock flag, makes the bonus one-shot.
    const unlockIds = [...new Set((event.rewards ?? []).flatMap((reward) => reward.kind === "unlockIngredient" ? [reward.id] : []))];

    const committed = commitAcquisitionReward(
      this.state.storyAcquisitionRewards ?? emptyRewardLedger(),
      transactionId,
      definition,
      session,
      result,
      expected,
      rewardPolicy,
    );
    if (!committed.ok) return { ok: false, reason: committed.code };
    if (committed.value.status === "already_applied") return { ok: true, code: "already_applied" };

    const grants = committed.value.record.grants;
    // Every ingredient in the event bundle needs exactly one optional bonus grant.
    // In particular PRO001 must not award chicken bones while omitting noodles.
    if (grants.length !== unlockIds.length || unlockIds.some((id) => {
      const matching = grants.filter((grant) => grant.kind === `ingredient:${id}`);
      return matching.length !== 1 || !Number.isSafeInteger(matching[0]?.amount) || matching[0]!.amount <= 0;
    })) {
      return { ok: false, reason: "invalid_initial_ingredient_stock_grant" };
    }
    const progress = this.state.storyProgress ?? { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
    const engine = new EventEngine({ ...structuredClone(progress), money: this.state.inventory.money });
    const eventAlreadyCompleted = progress.completedEventIds.includes(event.id);
    let storyProgress = structuredClone(progress);
    let money = this.state.inventory.money;
    if (!eventAlreadyCompleted) {
      const storyEvent = { ...event, rewards: (event.rewards ?? []).filter((reward) => reward.kind !== "unlockIngredient") };
      const eventResult = engine.complete(storyEvent, occurrenceId, { ...eventContext, gameDay: this.state.gameDay });
      if (!eventResult.applied) return { ok: false, reason: `acquisition_event_${eventResult.reason}` };
      ({ money, ...storyProgress } = eventResult.state);
    }
    storyProgress.unlockedIngredientIds = [...new Set([...storyProgress.unlockedIngredientIds, ...unlockIds])];
    storyProgress.ingredientUnlockGameDays = { ...(storyProgress.ingredientUnlockGameDays ?? {}) };
    if (this.state.gameDay !== undefined) for (const id of unlockIds) storyProgress.ingredientUnlockGameDays[id] ??= this.state.gameDay;
    const quantities = { ...this.state.inventory.quantities };
    const nonTradeableQuantities = { ...(this.state.inventory.nonTradeableQuantities ?? {}) };
    for (const id of unlockIds) {
      const amount = grants.find((grant) => grant.kind === `ingredient:${id}`)!.amount;
      quantities[id] = (quantities[id] ?? 0) + amount;
      nonTradeableQuantities[id] = (nonTradeableQuantities[id] ?? 0) + amount;
      if (!Number.isSafeInteger(quantities[id]) || !Number.isSafeInteger(nonTradeableQuantities[id])) {
        return { ok: false, reason: "invalid_initial_ingredient_stock_grant" };
      }
    }
    const currentTutorialProgress = this.tutorial?.serialize();
    const tutorialProgress = currentTutorialProgress && this.tutorial && !eventAlreadyCompleted
      ? this.tutorial.withEventCompleted(currentTutorialProgress, event.id)
      : undefined;
    const next: GameState = {
      ...this.state,
      inventory: { ...this.state.inventory, money, quantities, nonTradeableQuantities },
      storyProgress,
      storyAcquisitionRewards: committed.value.ledger,
      storyPendingAcquisitionEventIds: (this.state.storyPendingAcquisitionEventIds ?? []).filter((eventId) => eventId !== event.id),
      ...(tutorialProgress ? { tutorialProgress } : {}),
    };
    try {
      saveGame(this.savePort, slotId, next);
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "save_write_failed" };
    }
    this.state = next;
    if (this.tutorial && tutorialProgress) this.tutorial.restoreProgress(tutorialProgress);
    this.persistedFingerprint = JSON.stringify(next);
    return { ok: true, code: "applied" };
  }

  visitRegion(regionId: string, visitId: string): RegionVisitResult {
    if (!this.exploration) throw new Error("exploration_service_unavailable");
    const progress = this.state.storyProgress ?? { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
    const result = this.exploration.visit(progress, regionId, visitId, this.state.gameDay);
    if (result.applied) {
      this.state = { ...this.state, storyProgress: structuredClone(result.state) };
      this.tutorial?.onEventCompleted("MAP_REGION_VISITED");
      this.persistTutorialProgress();
    }
    return result;
  }

  private static restoreEditor(state: RecipeEditorState): RecipeEditor {
    const editor = Object.create(RecipeEditor.prototype) as RecipeEditor;
    Object.defineProperty(editor, "state", { value: structuredClone(state), enumerable: true });
    return editor;
  }

  editRecipe(command: RecipeCommand): GameState {
    this.editor = this.editor.execute(command);
    this.state = { ...this.state, recipe: this.editor.state.recipe, recipeRevision: this.state.recipeRevision + 1, recipeEditorState: this.editor.state };
    this.tutorial?.onCommandCommitted(command);
    this.persistTutorialProgress();
    return this.snapshot;
  }

  dispatch(command: GameCommand): CommandResult {
    const dispatched = dispatch(this.state, command, this.restock, this.shopSimulation);
    if (dispatched.result.ok) {
      if (command.type === "RETRY_RECIPE" && dispatched.result.code === "applied" && dispatched.state.recipeEditorState) {
        this.editor = GameSession.restoreEditor(dispatched.state.recipeEditorState);
      }
      this.state = dispatched.state;
      this.state = { ...this.state, recipeEditorState: this.editor.state };
      if (dispatched.result.code === "applied") this.tutorial?.onCommandCommitted(command);
      this.persistTutorialProgress();
      if (dispatched.result.code === "applied" && dispatched.result.score) {
        const history = new RecipeHistory(this.state.recipeHistory);
        const entry = history.record({
          recipeId: command.type === "CONFIRM_TASTING" ? command.recipeId : "draft",
          name: command.type === "CONFIRM_TASTING" ? command.recipeId : "draft",
          gameDay: this.state.gameDay,
          recipe: this.state.recipe,
          score: dispatched.result.score,
          ...(command.type === "CONFIRM_TASTING" && command.improvementReasonKey ? { improvementReason: command.improvementReasonKey } : {}),
        });
        this.state = { ...this.state, recipeHistory: entry.list() };
      }
    }
    return dispatched.result;
  }

  nextTutorialStep(): TutorialStep | null {
    return this.tutorial?.next(this.state, this.state.tutorialProgress) ?? null;
  }

  completeTutorialStep(stepId: string): GameState {
    if (!this.tutorial) throw new Error("tutorial_service_unavailable");
    this.syncTutorialProgress(this.tutorial.complete(stepId, this.state, this.state.tutorialProgress));
    for (const eventId of this.state.storyProgress?.completedEventIds ?? []) this.tutorial.completeTriggeredEventStep(eventId);
    if (Object.values(this.state.storyProgress?.visitedRegions ?? {}).some((record) => record.visitIds.length > 0)) this.tutorial.completeTriggeredEventStep("MAP_REGION_VISITED");
    this.syncTutorialProgress(this.tutorial.serialize());
    return this.snapshot;
  }

  skipTutorialStep(stepId: string): GameState {
    if (!this.tutorial) throw new Error("tutorial_service_unavailable");
    this.syncTutorialProgress(this.tutorial.skip(stepId, this.state.tutorialProgress));
    for (const eventId of this.state.storyProgress?.completedEventIds ?? []) this.tutorial.completeTriggeredEventStep(eventId);
    if (Object.values(this.state.storyProgress?.visitedRegions ?? {}).some((record) => record.visitIds.length > 0)) this.tutorial.completeTriggeredEventStep("MAP_REGION_VISITED");
    this.syncTutorialProgress(this.tutorial.serialize());
    return this.snapshot;
  }

  /** Complete a tutorial step and persist it to SAVE01 as one operation. */
  completeTutorialStepAndSave(stepId: string, slotId: string): { ok: true; state: GameState } | { ok: false; reason: string } {
    return this.commitTutorialStepAndSave(stepId, slotId, () => this.completeTutorialStep(stepId));
  }

  /** Skip an eligible tutorial step and persist it to SAVE01 as one operation. */
  skipTutorialStepAndSave(stepId: string, slotId: string): { ok: true; state: GameState } | { ok: false; reason: string } {
    return this.commitTutorialStepAndSave(stepId, slotId, () => this.skipTutorialStep(stepId));
  }

  confirmTutorialUi(key: string): GameState {
    if (!this.tutorial) throw new Error("tutorial_service_unavailable");
    this.tutorial.onUiConfirmed(key);
    this.persistTutorialProgress();
    return this.snapshot;
  }

  /** Quest completion is derived from committed event/map state, never caller-provided UI facts. */
  listQuests(): QuestView[] {
    if (!this.quests) throw new Error("quest_service_unavailable");
    const facts = questFactsFromGameState(this.state);
    return this.quests.list(facts, this.state.trackedQuestId ?? null);
  }

  trackQuest(questId: string | null): GameState {
    if (!this.quests) throw new Error("quest_service_unavailable");
    this.state = { ...this.state, trackedQuestId: this.quests.track(questId) };
    return this.snapshot;
  }

  private persistTutorialProgress(): void {
    if (this.tutorial) this.syncTutorialProgress(this.tutorial.serialize());
  }

  private syncTutorialProgress(progress: NonNullable<GameState["tutorialProgress"]>): void {
    this.state = { ...this.state, tutorialProgress: structuredClone(progress) };
  }

  private commitTutorialStepAndSave(stepId: string, slotId: string, update: () => GameState): { ok: true; state: GameState } | { ok: false; reason: string } {
    if (!slotId.trim()) return { ok: false, reason: "save_slot_required" };
    const before = this.snapshot;
    const tutorialBefore = this.tutorial?.serialize();
    try {
      const next = update();
      saveGame(this.savePort, slotId, next);
      this.persistedFingerprint = JSON.stringify(this.state);
      return { ok: true, state: this.snapshot };
    } catch (error) {
      this.state = before;
      if (tutorialBefore && this.tutorial) this.tutorial.restoreProgress(tutorialBefore);
      return { ok: false, reason: error instanceof Error ? error.message : `tutorial_step_save_failed:${stepId}` };
    }
  }

  save(slotId = "slot-1", now?: Date): SaveRecord {
    const record = saveGame(this.savePort, slotId, this.state, now);
    this.persistedFingerprint = JSON.stringify(this.state);
    return record;
  }

  static load(savePort: SavePort, slotId = "slot-1", exploration?: ExplorationService, restock?: BasicStockRestockService, tutorial?: TutorialService, shopSimulation?: ShopSimulation, quests?: QuestService): GameSession {
    const state = loadGame(savePort, slotId, 1);
    if (!state) throw new Error("save_not_found");
    return new GameSession(state, savePort, exploration, restock, tutorial, shopSimulation, quests);
  }
}

/** Convert durable facts owned by their gameplay systems into QUEST01 inputs. */
export function questFactsFromGameState(state: GameState): QuestFacts {
  const history = state.storyCooking?.tastingHistory ?? [];
  const recipeActions = history.flatMap((entry) => {
    const targets = [
      ...entry.recipe.broth.sourceItems.map((line, index) => ({ target: `broth:${index}`, techniqueId: line.techniqueId })),
      ...entry.recipe.seasonings.map((line, index) => ({ target: `seasoning:${index}`, techniqueId: line.techniqueId })),
      ...entry.recipe.slots.flatMap((slot, index) => slot?.techniqueId ? [{ target: `topping:${index}`, techniqueId: slot.techniqueId }] : []),
    ];
    return targets.filter((target) => target.techniqueId).map((target) => ({
      id: `${entry.transactionId}:${target.target}`,
      techniqueId: target.techniqueId!,
    }));
  });
  const submittedContestIds = [...new Set(history.flatMap((entry) => {
    if (!entry.transactionId.startsWith("contest:")) return [];
    const contestId = entry.transactionId.slice("contest:".length).split(":", 1)[0];
    return contestId ? [contestId] : [];
  }))];
  return {
    completedEventIds: state.storyProgress?.completedEventIds ?? [],
    visitedRegionIds: Object.keys(state.storyProgress?.visitedRegions ?? {}),
    submittedContestIds,
    recipeActions,
  };
}
