import { GameSession } from "../../src/core/application/game-session.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import { ExplorationService } from "../../src/systems/map/exploration-service.js";
import { EventEngine, type EventCompletionProof } from "../../src/systems/events/event-engine.js";
import { getStoryEvent } from "../../src/core/application/story-acquisition-catalog.js";
import { JournalService } from "../../src/systems/journal/journal-service.js";

const onion = { id: "onion", price: 2, flavor: { umami: 2, salt: 0, aroma: 3, texture: 2 }, compatibleTechniques: ["roast"] };
const catalog = { offers: { onion: { id: "onion", ingredientId: "onion", unitPrice: 2 } }, ingredients: { onion }, techniques: {} };

it("keeps tasting history and Undo/Redo through save and reload", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.dispatch({ type: "BUY_INGREDIENTS", transactionId: "buy", offerId: "onion", quantity: 1 });
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  const command = { type: "CONFIRM_TASTING" as const, transactionId: "taste", recipeId: "draft", recipeRevision: session.snapshot.recipeRevision };
  expect(session.dispatch(command).ok).toBe(true);
  session.dispatch(command);
  expect(session.snapshot.recipeHistory).toHaveLength(1);
  session.editRecipe({ type: "UNDO" });
  session.save();
  const loaded = GameSession.load(port);
  loaded.editRecipe({ type: "REDO" });
  expect(loaded.snapshot.recipe.toppings[0]).toBe("onion");
  expect(loaded.snapshot.recipeHistory).toHaveLength(1);
  expect(loaded.dispatch(command).code).toBe("already_applied");
  expect(loaded.snapshot.inventory.quantities.onion).toBe(0);
});

it("persists event rewards atomically with the wallet and prevents duplicate rewards after load", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  const event = { id: "AW001", dialogueId: "dialogue.AW001", objective: { type: "dialogue_complete" as const }, rewards: [{ kind: "money" as const, amount: 5 }] };
  expect(session.completeEvent(event, "once").reason).toBe("objective_not_met");
  expect(session.snapshot.inventory.money).toBe(10);
  expect(session.completeEvent(event, "once", { completedDialogues: ["dialogue.AW001"] }).applied).toBe(true);
  session.save();
  const loaded = GameSession.load(port);
  expect(loaded.completeEvent(event, "once").reason).toBe("already_applied");
  expect(loaded.snapshot.inventory.money).toBe(15);
});

it("unlocks story ingredients from their event without requiring the optional acquisition game", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  const before = session.snapshot;
  const event = { id: "AW001", dialogueId: "dialogue.AW001", objective: { type: "dialogue_complete" as const }, rewards: [{ kind: "unlockIngredient" as const, id: "ingredient.onion" }] };

  expect(session.completeEvent(event, "once", { completedDialogues: ["dialogue.AW001"] })).toMatchObject({ applied: true });
  expect(session.snapshot.storyProgress?.completedEventIds).toContain("AW001");
  expect(session.snapshot.storyProgress?.unlockedIngredientIds).toContain("ingredient.onion");
  expect(session.snapshot).not.toEqual(before);
});

it("keeps legacy events playable when their ingredient reward is already unlocked", () => {
  const port = new MemorySavePort();
  const state = createNewGame(catalog, 10);
  state.storyProgress = { completedEventIds: [], unlockedIngredientIds: ["ingredient.onion"], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
  const session = new GameSession(state, port);
  const event = { id: "AW001", rewards: [{ kind: "unlockIngredient" as const, id: "ingredient.onion" }, { kind: "money" as const, amount: 5 }] };

  expect(session.completeEvent(event, "once").applied).toBe(true);
  expect(session.snapshot.inventory.money).toBe(15);
});

it("validates canonical story rewards at the atomic story-progress save boundary", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  const event = getStoryEvent("PRO001")!;
  const context = { completedDialogues: ["dialogue.PRO001"], gameDay: 1 };
  const progress = new EventEngine({ completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [], money: 10 })
    .complete(event, "once", context).state;
  const proof: EventCompletionProof = { eventId: event.id, occurrenceId: "once", context };

  // The canonical prologue event grants its ingredients without creating or requiring a mini-game session.
  expect(session.commitStoryProgress(progress, "story-slot", proof)).toEqual({ ok: true });
  expect(session.snapshot.storyProgress?.completedEventIds).toContain("PRO001");
  expect(session.snapshot.storyProgress?.unlockedIngredientIds).toEqual(["ingredient.chicken_bones", "ingredient.noodles"]);
  expect(port.read("story-slot")?.state.storyProgress?.unlockedIngredientIds).toEqual(["ingredient.chicken_bones", "ingredient.noodles"]);

  const legacyState = createNewGame(catalog, 10);
  legacyState.storyProgress = {
    completedEventIds: [], unlockedIngredientIds: ["ingredient.chicken_bones", "ingredient.noodles"],
    unlockedTechniqueIds: [], flags: [], occurrenceHistory: [],
  };
  const legacySession = new GameSession(legacyState, new MemorySavePort());
  const legacyProgress = new EventEngine({ ...legacyState.storyProgress, money: 10 }).complete(event, "once", context).state;
  expect(legacySession.commitStoryProgress(legacyProgress, "legacy-slot", proof)).toEqual({ ok: true });
  expect(legacySession.snapshot.storyProgress?.completedEventIds).toContain("PRO001");

  const forgedPort = new MemorySavePort();
  const forged = new GameSession(createNewGame(catalog, 10), forgedPort);
  const before = forged.snapshot;
  expect(forged.commitStoryProgress(progress, "forged-slot"))
    .toEqual({ ok: false, reason: "story_event_completion_required" });
  expect(forged.commitStoryProgress(progress, "unverified-proof-slot", { ...proof, context: { gameDay: 1 } }))
    .toEqual({ ok: false, reason: "story_event_objective_not_met" });
  expect(forged.commitStoryProgress({ ...progress, unlockedIngredientIds: ["ingredient.fake"] }, "mismatched-proof-slot", proof))
    .toEqual({ ok: false, reason: "story_event_transition_mismatch" });
  expect(forged.snapshot).toEqual(before);
  expect(forgedPort.read("forged-slot")).toBeUndefined();
});

it("preserves already unlocked ingredients when a stale progress snapshot is saved", () => {
  const port = new MemorySavePort();
  const state = createNewGame(catalog, 10);
  state.storyProgress = { completedEventIds: ["PRO001"], unlockedIngredientIds: ["ingredient.onion"], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
  const session = new GameSession(state, port);
  const stale = { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 10, occurrenceHistory: [] };

  expect(session.commitStoryProgress(stale, "story-slot")).toEqual({ ok: true });
  expect(session.snapshot.storyProgress?.unlockedIngredientIds).toContain("ingredient.onion");
});

it("rejects malformed region visits without corrupting the existing story save", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.save("story-slot");
  const savedBefore = port.read("story-slot");
  const stateBefore = session.snapshot;
  const malformed = {
    completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 10,
    visitedRegions: { "region.aoko": { firstVisitedGameDay: Number.NaN, visitIds: ["visit-aoko"] } },
  };

  expect(session.commitStoryProgress(malformed, "story-slot")).toEqual({ ok: false, reason: "invalid_save_record" });
  expect(port.read("story-slot")).toEqual(savedBefore);
  expect(session.snapshot).toEqual(stateBefore);
  const loaded = GameSession.load(port, "story-slot").snapshot;
  expect(loaded.storyProgress).toEqual(stateBefore.storyProgress);
  expect(loaded.inventory).toEqual(stateBefore.inventory);
});

it("connects edit, purchase, save and load without losing the draft", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.dispatch({ type: "BUY_INGREDIENTS", transactionId: "buy-1", offerId: "onion", quantity: 1 });
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  session.save("slot-1", new Date("2026-10-12T00:00:00.000Z"));
  const loaded = GameSession.load(port);
  expect(loaded.snapshot.recipe.toppings[0]).toBe("onion");
  expect(loaded.snapshot.inventory.quantities.onion).toBe(1);
});

it("records an improved retasting as a comparable recipe revision and restores it after load", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.dispatch({ type: "BUY_INGREDIENTS", transactionId: "buy-two", offerId: "onion", quantity: 3 });
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  expect(session.dispatch({ type: "CONFIRM_TASTING", transactionId: "taste-before", recipeId: "ramen-1", recipeRevision: session.snapshot.recipeRevision }).ok).toBe(true);

  session.editRecipe({ type: "ADD_TOPPING", slot: 1, ingredientId: "onion" });
  expect(session.dispatch({
    type: "CONFIRM_TASTING",
    transactionId: "taste-after",
    recipeId: "ramen-1",
    recipeRevision: session.snapshot.recipeRevision,
    improvementReasonKey: "proto.cooking.improvement.add_aroma",
  }).ok).toBe(true);

  const history = session.snapshot.recipeHistory ?? [];
  const comparison = history.length === 2
    ? history[1]!
    : undefined;
  expect(comparison?.changes).toEqual(["topping:1"]);
  expect(comparison?.improvementReason).toBe("proto.cooking.improvement.add_aroma");
  expect(comparison?.score).toBeDefined();
  expect(comparison?.score?.total).toBeGreaterThan(history[0]!.score!.total);

  session.save("history-slot");
  const loaded = GameSession.load(port, "history-slot");
  expect(loaded.snapshot.recipeHistory).toHaveLength(2);
  expect(loaded.snapshot.recipeHistory?.[1]?.changes).toEqual(["topping:1"]);
  expect(loaded.snapshot.recipeHistory?.[1]?.improvementReason).toBe("proto.cooking.improvement.add_aroma");
});

it("retries a saved recipe revision as a fresh draft without changing tasting history or inventory", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.dispatch({ type: "BUY_INGREDIENTS", transactionId: "retry-buy", offerId: "onion", quantity: 2 });
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  expect(session.dispatch({ type: "CONFIRM_TASTING", transactionId: "retry-taste", recipeId: "ramen-retry", recipeRevision: session.snapshot.recipeRevision }).ok).toBe(true);
  session.editRecipe({ type: "ADD_TOPPING", slot: 1, ingredientId: "onion" });

  const before = session.snapshot;
  const journal = new JournalService({ ingredients: [], techniques: [] });
  const command = journal.retryRecipe("retry-recipe-1", "ramen-retry", 1);
  expect(session.dispatch({ ...command, transactionId: " retry-recipe-1 " }))
    .toMatchObject({ ok: false, code: "invalid_transaction_id" });
  expect(session.snapshot).toEqual(before);
  expect(session.dispatch(command)).toMatchObject({ ok: true, code: "applied" });
  const draft = session.snapshot;
  expect(draft.recipe.toppings[0]).toBe("onion");
  expect(draft.recipe.toppings[1]).toBeNull();
  expect(draft.recipeRevision).toBe(before.recipeRevision + 1);
  expect(draft.tasting).toEqual({});
  expect(draft.recipeEditorState?.undoStack).toEqual([]);
  expect(draft.recipeHistory).toEqual(before.recipeHistory);
  expect(draft.inventory).toEqual(before.inventory);

  expect(session.dispatch(command)).toMatchObject({ ok: true, code: "already_applied" });
  expect(session.snapshot).toEqual(draft);

  session.save("retry-slot");
  const loaded = GameSession.load(port, "retry-slot");
  expect(loaded.snapshot.recipe.toppings[0]).toBe("onion");
  expect(loaded.snapshot.recipe.toppings[1]).toBeNull();
  expect(loaded.snapshot.recipeHistory).toEqual(before.recipeHistory);
  expect(loaded.snapshot.inventory).toEqual(before.inventory);
  const loadedDraft = loaded.snapshot;
  expect(loaded.dispatch(command)).toMatchObject({ ok: true, code: "already_applied" });
  expect(loaded.snapshot).toEqual(loadedDraft);
});

it("rejects retrying a recipe revision that is not in saved history", () => {
  const session = new GameSession(createNewGame(catalog, 10), new MemorySavePort());
  const before = session.snapshot;
  const command = new JournalService({ ingredients: [], techniques: [] }).retryRecipe("missing-retry", "missing", 1);
  expect(session.dispatch(command)).toMatchObject({ ok: false, code: "recipe_revision_not_found" });
  expect(session.snapshot).toEqual(before);
});

it("rejects an empty improvement localization key without consuming ingredients", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.dispatch({ type: "BUY_INGREDIENTS", transactionId: "buy-reason", offerId: "onion", quantity: 1 });
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  const before = session.snapshot;
  const result = session.dispatch({ type: "CONFIRM_TASTING", transactionId: "taste-invalid-reason", recipeId: "ramen", recipeRevision: session.snapshot.recipeRevision, improvementReasonKey: " " });
  expect(result).toEqual({ ok: false, code: "invalid_improvement_reason_key", events: [] });
  expect(session.snapshot.inventory).toEqual(before.inventory);
});

it("does not change state when tasting fails", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  const before = session.snapshot;
  const result = session.dispatch({ type: "CONFIRM_TASTING", transactionId: "taste-1", recipeId: "draft", recipeRevision: session.snapshot.recipeRevision });
  expect(result).toEqual({ ok: false, code: "insufficient_inventory:onion", events: [] });
  expect(session.snapshot.inventory).toEqual(before.inventory);
});

it("persists freely ordered region visits and first technique-unlock days through save/load", () => {
  const port = new MemorySavePort();
  const exploration = new ExplorationService(["region.aoko", "region.shionagi", "region.shirashio", "region.setsurei", "region.suishin"].map((id) => ({ id })));
  const session = new GameSession(createNewGame(catalog, 10), port, exploration);
  expect(session.visitRegion("region.suishin", "visit-sui").applied).toBe(true);
  const visit = session.visitRegion("region.aoko", "visit-ao");
  expect(visit.applied).toBe(true);
  visit.state.visitedRegions!["region.aoko"]!.visitIds.push("external-mutation");
  const reward = { id: "AWARD", rewards: [{ kind: "unlockTechnique" as const, id: "tech.roast_onion" }] };
  expect(session.completeEvent(reward, "award-once").applied).toBe(true);
  expect(session.snapshot.storyProgress?.techniqueUnlockGameDays?.["tech.roast_onion"]).toBe(1);
  session.save("world-slot");
  const loaded = GameSession.load(port, "world-slot", exploration);
  expect(loaded.snapshot.storyProgress?.visitedRegions?.["region.suishin"]?.firstVisitedGameDay).toBe(1);
  expect(loaded.snapshot.storyProgress?.visitedRegions?.["region.aoko"]?.firstVisitedGameDay).toBe(1);
  expect(loaded.snapshot.storyProgress?.visitedRegions?.["region.aoko"]?.visitIds).toEqual(["visit-ao"]);
  expect(loaded.snapshot.storyProgress?.techniqueUnlockGameDays?.["tech.roast_onion"]).toBe(1);
  expect(loaded.visitRegion("region.suishin", "visit-sui").reason).toBe("already_applied");
});
