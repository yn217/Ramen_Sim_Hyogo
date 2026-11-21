import type { Ingredient, Recipe, Technique, TasteScore } from "../../systems/cooking/domain.js";
import type { IngredientOffer, InventoryState } from "../../systems/ingredients/inventory.js";
import type { RecipeEditorState } from "../../systems/cooking/recipes/recipe-editor.js";
import type { RecipeHistoryEntry } from "../../systems/cooking/history/recipe-history.js";
import type { EventState } from "../../systems/events/event-engine.js";
import type { TutorialProgress } from "../../systems/tutorial/tutorial-service.js";
import type { DayPhase } from "../../systems/day/game-calendar.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import type { ShopOperationsState } from "./shop-operations.js";
import type { RewardLedger } from "../../systems/minigames/domain.js";

export interface GameState {
  schemaVersion: number;
  contentVersion: string;
  gameDay: number;
  inventory: InventoryState;
  recipe: Recipe;
  recipeRevision: number;
  catalog: { offers: Record<string, IngredientOffer>; ingredients: Record<string, Ingredient>; techniques: Record<string, Technique> };
  /** Mutable finite shop stock, separate from immutable offer definitions; omitted means legacy save. */
  shopStocks?: Record<string, number | null>;
  tasting: { lastScore?: TasteScore; lastRecipeRevision?: number };
  appliedCommands: Record<string, CommandResult>;
  commandInputs?: Record<string, string>;
  /** Persisted cooking journal; optional for saves created before history was added. */
  recipeHistory?: readonly RecipeHistoryEntry[];
  /** Persisted editor stacks; view-only state is intentionally excluded. */
  recipeEditorState?: RecipeEditorState;
  storyProgress?: Omit<EventState, "money">;
  /** Story kitchen (draft recipe + tasting history). Lives in the same save record as the stock it consumes. */
  storyCooking?: PrototypeCookingSnapshot;
  /** Story kitchen transaction id -> packs consumed, so a repeated commit never consumes twice. */
  storyKitchenApplied?: Record<string, Record<string, number>>;
  /** Verified Story ingredient-acquisition mini-game rewards, committed with unlock and stock. */
  storyAcquisitionRewards?: RewardLedger;
  /** Completed Story events whose optional ingredient bonus has not yet been claimed. */
  storyPendingAcquisitionEventIds?: string[];
  tutorialProgress?: TutorialProgress;
  /** Single optional QUEST01 tracking target. Quest views remain derived from persisted game facts. */
  trackedQuestId?: string | null;
  /** Fame, reputation and served-day ledger; money and stock stay in inventory. Omitted in legacy saves. */
  shopOperations?: ShopOperationsState;
}

export type CommandResult =
  | { ok: true; code: "applied" | "already_applied"; transactionId?: string; events: DomainEvent[]; score?: TasteScore; receipt?: { transactionId: string; cost: number; items: { id: string; quantity: number }[] } }
  | { ok: false; code: string; events: [] };

export type DomainEvent =
  | { type: "IngredientPurchased"; transactionId: string; ingredientId: string; quantity: number }
  | { type: "BasicStockRestocked"; transactionId: string; gameDay: number; items: { ingredientId: string; quantity: number }[] }
  | { type: "RecipeTasted"; transactionId: string; recipeId: string; scoreId: string }
  | { type: "RecipeRetryStarted"; transactionId: string; recipeId: string; revision: number }
  | { type: "ServiceDayCommitted"; transactionId: string; gameDay: number; revenue: number; servedCount: number; unservedCount: number }
  | { type: "DayClosed"; transactionId: string; gameDay: number; serviceStatus: "committed" | "none" }
  | { type: "PhaseAdvanced"; transactionId: string; gameDay: number; from: DayPhase; to: DayPhase };
