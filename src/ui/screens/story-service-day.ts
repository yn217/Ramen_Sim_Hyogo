import { GameSession } from "../../core/application/game-session.js";
import { dayPhaseOf, nextDayPhase } from "../../core/state/shop-operations.js";
import type { ServiceDayResult } from "../../systems/economy/customer-service.js";
import { createShopSimulation } from "../../systems/economy/shop-bootstrap.js";
import type { ShopSimulation } from "../../systems/economy/shop-simulation.js";
import type { PrototypeCookingSnapshot, } from "../../systems/cooking/prototype/session-state.js";
import type { SavePort } from "../../systems/save/save.js";
import ingredientsJson from "../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniquesJson from "../../../data/techniques/catalog.prototype.json" with { type: "json" };
import recipesJson from "../../../data/recipes/examples.prototype.json" with { type: "json" };
import rulesJson from "../../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import simulationConfigJson from "../../../data/balance/simulation-config.json" with { type: "json" };

/**
 * Story shop day (#10): the story kitchen's tasted recipe is the menu (user decision 2026-10-17: "メニューは保存済みレシピ"),
 * and the existing COMMIT_SERVICE_DAY command runs it once per day. Nothing here computes sales, prices, stock or reputation;
 * the shop simulation and the domain command own all of that.
 */

/** Menu revision passed to COMMIT_SERVICE_DAY; the story menu is always a single recipe built for that day. */
export const STORY_SERVICE_MENU_REVISION = 1;
export const storyServiceTransactionId = (gameDay: number): string => `story-shop:commit:${gameDay}`;
export const storyServiceSeed = (gameDay: number): string => `story-shop-${gameDay}`;

/**
 * The recipe the story shop serves: the recipe of the latest confirmed tasting (its saved snapshot), never an untasted draft.
 * Editing the kitchen after tasting does not change the menu until the new version is tasted.
 */
export function storyMenuRecipe(cooking: PrototypeCookingSnapshot | undefined): PrototypeCookingSnapshot["recipe"] | undefined {
  return cooking?.tastingHistory.at(-1)?.recipe;
}

/**
 * Shop simulation for the story session. With a recipe it serves that one dish; without one it still carries the unit costs
 * that CLOSE_DAY needs to close a day whose service was committed earlier (costs depend on the catalogue, not on the menu).
 */
export function createStoryShopSimulation(recipe?: PrototypeCookingSnapshot["recipe"]): ShopSimulation {
  const recipes = recipe ? { schemaVersion: 1, rulesVersion: recipesJson.rulesVersion, recipes: [recipe] } : recipesJson;
  return createShopSimulation({ ingredients: ingredientsJson, techniques: techniquesJson, recipes, rules: rulesJson, simulationConfig: simulationConfigJson }).simulation;
}

export type CommitStoryServiceResult =
  | { ok: true; session: GameSession; code: "applied" | "already_applied"; sales: ServiceDayResult }
  | { ok: false; reason: string };

/**
 * Run today's service once, on a trial copy of the session (the same pattern as closeStoryDay): advance to the "service"
 * phase, dispatch COMMIT_SERVICE_DAY with a day-derived transaction id, then save. The live session is replaced only after
 * the save succeeded, so a failed write or a rejected command changes nothing. A second press the same day is already_applied.
 */
export function commitStoryServiceDay(session: GameSession, savePort: SavePort, slotId: string, expectedDay: number, simulation: ShopSimulation): CommitStoryServiceResult {
  const before = session.snapshot;
  if (before.gameDay !== expectedDay) return { ok: false, reason: "wrong_day" };
  const day = before.gameDay;
  const existing = before.shopOperations?.serviceDays[day];
  if (existing) return { ok: true, session, code: "already_applied", sales: existing };
  const trial = new GameSession(before, savePort, undefined, undefined, undefined, simulation);
  for (let phase = dayPhaseOf(trial.snapshot); phase !== "service"; phase = dayPhaseOf(trial.snapshot)) {
    if (phase === "result") return { ok: false, reason: "service_closed" };
    const to = nextDayPhase(phase);
    if (!to) return { ok: false, reason: "invalid_phase_transition" };
    const advanced = trial.dispatch({ type: "ADVANCE_PHASE", transactionId: `story-day-${day}:advance:${phase}`, from: phase, to });
    if (!advanced.ok) return { ok: false, reason: advanced.code };
  }
  // The shop simulation validates its inputs strictly and may throw (e.g. an odd stock value in an old save): report it as a
  // failure on the discarded trial instead of letting the exception reach the button handler.
  let committed: ReturnType<GameSession["dispatch"]>;
  try {
    committed = trial.dispatch({ type: "COMMIT_SERVICE_DAY", transactionId: storyServiceTransactionId(day), menuRevision: STORY_SERVICE_MENU_REVISION, seed: storyServiceSeed(day) });
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "service_commit_failed" };
  }
  if (!committed.ok) return { ok: false, reason: committed.code };
  const sales = trial.snapshot.shopOperations?.serviceDays[day];
  if (!sales) return { ok: false, reason: "service_not_recorded" };
  try {
    trial.save(slotId);
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "save_write_failed" };
  }
  return { ok: true, session: trial, code: "applied", sales };
}
