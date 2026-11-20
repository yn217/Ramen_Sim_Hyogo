import { evaluateRecipe } from "../../systems/cooking/domain.js";
import { consumeRecipe } from "../../systems/ingredients/inventory.js";
import { RecipeEditor } from "../../systems/cooking/recipes/recipe-editor.js";
import { RecipeHistory } from "../../systems/cooking/history/recipe-history.js";
import { CatalogProcurementService } from "../../systems/trade/procurement-service.js";
import type { BasicStockRestockService } from "../../systems/trade/basic-stock-restock.js";
import type { ShopSimulation } from "../../systems/economy/shop-simulation.js";
import type { DayPhase } from "../../systems/day/game-calendar.js";
import { closeServiceDay, dayPhaseOf, emptyShopOperations, fromShopView, nextDayPhase, toShopView } from "./shop-operations.js";
import { isDayPhase } from "../../systems/day/game-calendar.js";
import type { GameState, CommandResult, DomainEvent } from "./types.js";

export type GameCommand =
  | { type: "BUY_INGREDIENTS"; transactionId: string; offerId: string; quantity: number }
  | { type: "BASIC_STOCK_RESTOCK"; transactionId: string }
  | { type: "CONFIRM_TASTING"; transactionId: string; recipeId: string; recipeRevision: number; improvementReasonKey?: string }
  | { type: "RETRY_RECIPE"; transactionId: string; recipeId: string; revision: number }
  | { type: "COMMIT_SERVICE_DAY"; transactionId: string; menuRevision: number; seed: string }
  | { type: "CLOSE_DAY"; transactionId: string; gameDay: number }
  /** transactionId is the commandId; a resend returns already_applied. */
  | { type: "ADVANCE_PHASE"; transactionId: string; from: DayPhase; to: DayPhase };

const clone = (state: GameState): GameState => structuredClone(state);
const failure = (code: string): CommandResult => ({ ok: false, code, events: [] });
const procurement = new CatalogProcurementService();

export function dispatch(state: GameState, command: GameCommand, restock?: BasicStockRestockService, service?: ShopSimulation): { state: GameState; result: CommandResult } {
  const key = command.transactionId;
  if (typeof key !== "string" || key.length === 0 || key.trim() !== key) return { state, result: failure("invalid_transaction_id") };
  const previous = Object.hasOwn(state.appliedCommands, key) ? state.appliedCommands[key] : undefined;
  const fingerprint = JSON.stringify(command);
  if (previous) {
    if (!Object.hasOwn(state.commandInputs ?? {}, key) || state.commandInputs?.[key] !== fingerprint) return { state, result: failure("transaction_mismatch") };
    if (!previous.ok) return { state, result: previous };
    return { state, result: { ...structuredClone(previous), code: "already_applied", events: [] } };
  }
  if (command.type === "CONFIRM_TASTING" && command.improvementReasonKey !== undefined && !command.improvementReasonKey.trim()) {
    return { state, result: failure("invalid_improvement_reason_key") };
  }
  try {
    const next = clone(state);
    next.shopStocks ??= Object.fromEntries(Object.values(state.catalog.offers).map((offer) => [offer.id, offer.stock ?? null]));
    let result: CommandResult;
    if (command.type === "BUY_INGREDIENTS") {
      const offer = Object.hasOwn(state.catalog.offers, command.offerId) ? state.catalog.offers[command.offerId] : undefined;
      const hasPersistedPurchase = Object.hasOwn(next.inventory.appliedTransactions, key);
      if (!offer && !hasPersistedPurchase) return { state, result: failure("offer_not_found") };
      const purchase = procurement.purchase(next, command);
      if (!purchase.result.ok) return { state, result: failure(purchase.result.reason) };
      Object.assign(next, purchase.state);
      const ingredientId = offer?.ingredientId ?? purchase.result.receipt.items[0]?.id;
      if (!ingredientId) return { state, result: failure("conflict") };
      const event: DomainEvent = { type: "IngredientPurchased", transactionId: key, ingredientId, quantity: command.quantity };
      result = hasPersistedPurchase
        ? { ok: true, code: "already_applied", transactionId: key, events: [], receipt: purchase.result.receipt }
        : { ok: true, code: "applied", transactionId: key, events: [event], receipt: purchase.result.receipt };
    } else if (command.type === "RETRY_RECIPE") {
      if (!command.recipeId || command.recipeId.trim() !== command.recipeId) return { state, result: failure("invalid_recipe_id") };
      if (!Number.isSafeInteger(command.revision) || command.revision < 1 || !Number.isSafeInteger(state.recipeRevision) || state.recipeRevision < 0 || state.recipeRevision >= Number.MAX_SAFE_INTEGER) {
        return { state, result: failure("invalid_recipe_revision") };
      }
      const entry = new RecipeHistory(state.recipeHistory).get(command.recipeId, command.revision);
      if (!entry) return { state, result: failure("recipe_revision_not_found") };
      const editor = new RecipeEditor(entry.recipe);
      next.recipe = editor.state.recipe;
      next.recipeRevision = state.recipeRevision + 1;
      next.recipeEditorState = editor.state;
      next.tasting = {};
      const event: DomainEvent = { type: "RecipeRetryStarted", transactionId: key, recipeId: command.recipeId, revision: command.revision };
      result = { ok: true, code: "applied", transactionId: key, events: [event] };
    } else if (command.type === "BASIC_STOCK_RESTOCK") {
      if (!restock) return { state, result: failure("restock_policy_unavailable") };
      const outcome = restock.apply(state, state.gameDay);
      if (!outcome.result.ok) return { state, result: failure(outcome.result.code) };
      if (outcome.result.code === "not_needed") return { state, result: failure("restock_not_needed") };
      Object.assign(next, outcome.state);
      const alreadyApplied = outcome.result.code === "already_restocked";
      const event: DomainEvent | undefined = alreadyApplied ? undefined : {
        type: "BasicStockRestocked",
        transactionId: key,
        gameDay: state.gameDay,
        items: Object.entries(outcome.result.quantities).filter(([, quantity]) => quantity > 0).map(([ingredientId, quantity]) => ({ ingredientId, quantity })),
      };
      result = { ok: true, code: alreadyApplied ? "already_applied" : "applied", transactionId: key, events: event ? [event] : [] };
    } else if (command.type === "COMMIT_SERVICE_DAY") {
      if (!service) return { state, result: failure("service_simulation_unavailable") };
      // Enforced only when a phase was set explicitly; legacy games commit without it.
      if (state.shopOperations?.phase !== undefined && dayPhaseOf(state) !== "service") return { state, result: failure("wrong_phase") };
      if (!command.seed.trim()) return { state, result: failure("invalid_service_seed") };
      if (!Number.isSafeInteger(command.menuRevision) || command.menuRevision < 0) return { state, result: failure("invalid_menu_revision") };
      // Money and stock are read from and written back to inventory only (see shop-operations.ts).
      // Any throw leaves `state` untouched because `next` is discarded on the catch path.
      const view = toShopView(state);
      const plan = service.planDay({ gameDay: state.gameDay, menuRevision: command.menuRevision, seed: command.seed, state: view });
      const outcome = service.commit(view, plan);
      if (outcome.code === "already_applied") {
        result = { ok: true, code: "already_applied", transactionId: key, events: [] };
      } else {
        Object.assign(next, fromShopView(state, outcome.state));
        const event: DomainEvent = {
          type: "ServiceDayCommitted",
          transactionId: key,
          gameDay: state.gameDay,
          revenue: outcome.record.revenue,
          servedCount: outcome.record.servedCount,
          unservedCount: outcome.record.unservedCount,
        };
        result = { ok: true, code: "applied", transactionId: key, events: [event] };
      }
    } else if (command.type === "CLOSE_DAY") {
      // Money and stock are not touched. Only the day summary and the day counter change.
      const closed = closeServiceDay(state, command.gameDay, key, service);
      if (!closed.ok) return { state, result: failure(closed.code) };
      if (closed.code === "already_applied") return { state, result: { ok: true, code: "already_applied", transactionId: key, events: [] } };
      next.shopOperations = closed.shopOperations;
      next.gameDay = closed.gameDay;
      const event: DomainEvent = { type: "DayClosed", transactionId: key, gameDay: command.gameDay, serviceStatus: closed.summary.serviceStatus };
      result = { ok: true, code: "applied", transactionId: key, events: [event] };
    } else if (command.type === "ADVANCE_PHASE") {
      if (!isDayPhase(command.from) || !isDayPhase(command.to)) return { state, result: failure("invalid_phase") };
      if (command.from !== dayPhaseOf(state)) return { state, result: failure("wrong_phase") };
      if (nextDayPhase(command.from) !== command.to) return { state, result: failure("invalid_phase_transition") };
      next.shopOperations = { ...(state.shopOperations ?? emptyShopOperations()), phase: command.to };
      const event: DomainEvent = { type: "PhaseAdvanced", transactionId: key, gameDay: state.gameDay, from: command.from, to: command.to };
      result = { ok: true, code: "applied", transactionId: key, events: [event] };
    } else {
      if (command.recipeRevision !== state.recipeRevision) return { state, result: failure("recipe_revision_mismatch") };
      next.inventory = consumeRecipe(state.inventory, key, state.recipe);
      const score = evaluateRecipe(state.recipe, state.catalog.ingredients, state.catalog.techniques);
      const event: DomainEvent = { type: "RecipeTasted", transactionId: key, recipeId: command.recipeId, scoreId: `${key}:score` };
      next.tasting = { lastScore: score, lastRecipeRevision: state.recipeRevision };
      result = { ok: true, code: "applied", transactionId: key, events: [event], score };
    }
    next.appliedCommands = { ...state.appliedCommands, [key]: result };
    next.commandInputs = { ...state.commandInputs, [key]: fingerprint };
    return { state: next, result };
  } catch (error) {
    return { state, result: failure(error instanceof Error ? error.message : "command_failed") };
  }
}
