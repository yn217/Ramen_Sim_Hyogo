import { evaluateRecipe } from "../../systems/cooking/domain.js";
import { consumeRecipe } from "../../systems/ingredients/inventory.js";
import { CatalogProcurementService } from "../../systems/trade/procurement-service.js";
import type { BasicStockRestockService } from "../../systems/trade/basic-stock-restock.js";
import type { GameState, CommandResult, DomainEvent } from "./types.js";

export type GameCommand =
  | { type: "BUY_INGREDIENTS"; transactionId: string; offerId: string; quantity: number }
  | { type: "BASIC_STOCK_RESTOCK"; transactionId: string }
  | { type: "CONFIRM_TASTING"; transactionId: string; recipeId: string; recipeRevision: number; improvementReasonKey?: string };

const clone = (state: GameState): GameState => structuredClone(state);
const failure = (code: string): CommandResult => ({ ok: false, code, events: [] });
const procurement = new CatalogProcurementService();

export function dispatch(state: GameState, command: GameCommand, restock?: BasicStockRestockService): { state: GameState; result: CommandResult } {
  const key = command.transactionId;
  if (!key.trim()) return { state, result: failure("invalid_transaction_id") };
  const previous = state.appliedCommands[key];
  const fingerprint = JSON.stringify(command);
  if (previous) {
    if (state.commandInputs?.[key] !== fingerprint) return { state, result: failure("transaction_mismatch") };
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
      const offer = state.catalog.offers[command.offerId];
      if (!offer) return { state, result: failure("offer_not_found") };
      const purchase = procurement.purchase(next, command);
      if (!purchase.result.ok) return { state, result: failure(purchase.result.reason) };
      Object.assign(next, purchase.state);
      const event: DomainEvent = { type: "IngredientPurchased", transactionId: key, ingredientId: offer.ingredientId, quantity: command.quantity };
      result = { ok: true, code: "applied", transactionId: key, events: [event], receipt: purchase.result.receipt };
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
    } else {
      if (command.recipeRevision !== state.recipeRevision) return { state, result: failure("recipe_revision_mismatch") };
      next.inventory = consumeRecipe(state.inventory, key, state.recipe);
      const score = evaluateRecipe(state.recipe, state.catalog.ingredients, state.catalog.techniques);
      const event: DomainEvent = { type: "RecipeTasted", transactionId: key, recipeId: command.recipeId, scoreId: `${key}:score` };
      next.tasting = { lastScore: score, lastRecipeRevision: state.recipeRevision };
      result = { ok: true, code: "applied", transactionId: key, events: [event], score };
    }
    next.appliedCommands[key] = result;
    next.commandInputs = { ...state.commandInputs, [key]: fingerprint };
    return { state: next, result };
  } catch (error) {
    return { state, result: failure(error instanceof Error ? error.message : "command_failed") };
  }
}
