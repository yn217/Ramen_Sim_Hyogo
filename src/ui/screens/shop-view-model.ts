/**
 * SCREEN01 shop (pre-service) view model. Pure and framework-independent.
 *
 * - Input: GameState (money and stock are read ONLY from inventory), the menu
 *   rows from ShopSimulation.menuLines(), the MenuItem requirements, and an
 *   optional customer forecast (ShopSimulation.planDay result) for the same day.
 * - Output: read-only display data. Strings are NOT formatted here; the UI maps
 *   localization keys and numbers. Nothing in the output changes the domain result.
 * - The forecast is always labelled as a prediction (`shop.forecast.predicted`).
 */
import type { GameState } from "../../core/state/types.js";
import type { MenuItem, ServiceDayPlan } from "../../systems/economy/customer-service.js";
import type { MenuLine } from "../../systems/economy/shop-simulation.js";

/** Static localization keys emitted by this view model (checked by tests). */
export const SHOP_VIEW_MODEL_KEYS = [
  "shop.title",
  "shop.money.label",
  "shop.fame.label",
  "shop.reputation.label",
  "shop.menu.empty",
  "shop.menu.warning.belowCost",
  "shop.menu.warning.soldOut",
  "shop.menu.ingredient.short",
  "shop.forecast.predicted",
  "shop.forecast.unavailable",
  "shop.forecast.dayMismatch",
  "shop.start.disabled.noMenu",
  "shop.start.disabled.noForecast",
] as const;

/**
 * Dynamic key patterns emitted by this view model. Ids come from data; the
 * name keys follow these shapes and must exist in the dictionaries.
 */
export const SHOP_VIEW_MODEL_KEY_PATTERNS = [
  /^recipe\..+\.name$/,
  /^ingredient\..+\.name$/,
  /^customer\.archetype\..+\.name$/,
] as const;

export type ShopViewModelStaticKey = (typeof SHOP_VIEW_MODEL_KEYS)[number];

export interface ShopIngredientNeedView {
  ingredientId: string;
  nameKey: string;
  required: number;
  owned: number;
  sufficient: boolean;
}

export interface ShopMenuRowView {
  recipeId: string;
  nameKey: string;
  price: number;
  cost: number;
  margin: number;
  belowCost: boolean;
  ingredients: ShopIngredientNeedView[];
  /** Whole dishes the current stock can cover; null when the recipe needs no stock. */
  servable: number | null;
  soldOut: boolean;
  warningKeys: string[];
}

export type ShopForecastView =
  | {
      labelKey: "shop.forecast.predicted";
      isPredicted: true;
      status: "planned";
      totalCustomers: number;
      byArchetype: Array<{ archetypeId: string; nameKey: string; count: number }>;
      byRecipe: Array<{ recipeId: string; nameKey: string; count: number }>;
    }
  | {
      labelKey: "shop.forecast.predicted";
      isPredicted: true;
      status: "unavailable";
      reasonKey: "shop.forecast.unavailable" | "shop.forecast.dayMismatch";
      totalCustomers: 0;
      byArchetype: [];
      byRecipe: [];
    };

export interface ShopViewModel {
  titleKey: "shop.title";
  gameDay: number;
  /** Money as held by inventory (the only money source). */
  money: number;
  fame: number;
  reputation: number;
  menu: ShopMenuRowView[];
  emptyMenuKey: "shop.menu.empty" | null;
  forecast: ShopForecastView;
  canStartService: boolean;
  disabledReasonKey: "shop.start.disabled.noMenu" | "shop.start.disabled.noForecast" | null;
}

export interface ShopViewModelInput {
  state: GameState;
  /** Requirements source: MenuItem.requirements per recipeId. */
  menu: readonly MenuItem[];
  /** ShopSimulation.menuLines() output, in menu order. */
  menuLines: readonly MenuLine[];
  /** ShopSimulation.planDay() output for state.gameDay; null/undefined when not computed. */
  forecast?: ServiceDayPlan | null;
}

function buildMenuRow(line: MenuLine, item: MenuItem | undefined, owned: Readonly<Record<string, number>>): ShopMenuRowView {
  const requirements = item?.requirements ?? {};
  const ingredients: ShopIngredientNeedView[] = Object.entries(requirements)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([ingredientId, required]) => {
      const have = owned[ingredientId] ?? 0;
      return { ingredientId, nameKey: `ingredient.${ingredientId}.name`, required, owned: have, sufficient: have >= required };
    });
  const limits = ingredients.filter((ingredient) => ingredient.required > 0).map((ingredient) => Math.floor(ingredient.owned / ingredient.required));
  const servable = limits.length > 0 ? Math.min(...limits) : null;
  const soldOut = servable === 0;
  const warningKeys: string[] = [];
  if (line.belowCost) warningKeys.push("shop.menu.warning.belowCost");
  if (soldOut) warningKeys.push("shop.menu.warning.soldOut");
  if (ingredients.some((ingredient) => !ingredient.sufficient)) warningKeys.push("shop.menu.ingredient.short");
  return {
    recipeId: line.recipeId,
    nameKey: `recipe.${line.recipeId}.name`,
    price: line.price,
    cost: line.cost,
    margin: line.margin,
    belowCost: line.belowCost,
    ingredients,
    servable,
    soldOut,
    warningKeys,
  };
}

function buildForecast(forecast: ServiceDayPlan | null | undefined, gameDay: number): ShopForecastView {
  if (!forecast) {
    return { labelKey: "shop.forecast.predicted", isPredicted: true, status: "unavailable", reasonKey: "shop.forecast.unavailable", totalCustomers: 0, byArchetype: [], byRecipe: [] };
  }
  if (forecast.gameDay !== gameDay) {
    return { labelKey: "shop.forecast.predicted", isPredicted: true, status: "unavailable", reasonKey: "shop.forecast.dayMismatch", totalCustomers: 0, byArchetype: [], byRecipe: [] };
  }
  let totalCustomers = 0;
  const archetypeCounts = new Map<string, number>();
  const recipeCounts = new Map<string, number>();
  for (const order of forecast.orders) {
    const quantity = Number.isFinite(order.quantity) ? Math.max(0, Math.floor(order.quantity)) : 0;
    totalCustomers += quantity;
    archetypeCounts.set(order.customerTypeId, (archetypeCounts.get(order.customerTypeId) ?? 0) + quantity);
    recipeCounts.set(order.recipeId, (recipeCounts.get(order.recipeId) ?? 0) + quantity);
  }
  const byArchetype = [...archetypeCounts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([archetypeId, count]) => ({ archetypeId, nameKey: `customer.archetype.${archetypeId}.name`, count }));
  const byRecipe = [...recipeCounts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([recipeId, count]) => ({ recipeId, nameKey: `recipe.${recipeId}.name`, count }));
  return { labelKey: "shop.forecast.predicted", isPredicted: true, status: "planned", totalCustomers, byArchetype, byRecipe };
}

/** Builds the pre-service screen data. Pure: does not read or mutate anything but its input. */
export function buildShopViewModel(input: ShopViewModelInput): ShopViewModel {
  const { state } = input;
  const owned = state.inventory.quantities;
  const itemById = new Map(input.menu.map((item) => [item.recipeId, item] as const));
  const menu = input.menuLines.map((line) => buildMenuRow(line, itemById.get(line.recipeId), owned));
  const forecast = buildForecast(input.forecast, state.gameDay);
  const emptyMenu = menu.length === 0;
  const disabledReasonKey = emptyMenu ? "shop.start.disabled.noMenu" : forecast.status === "unavailable" ? "shop.start.disabled.noForecast" : null;
  return {
    titleKey: "shop.title",
    gameDay: state.gameDay,
    money: state.inventory.money,
    fame: state.shopOperations?.fame ?? 0,
    reputation: state.shopOperations?.reputation ?? 0,
    menu,
    emptyMenuKey: emptyMenu ? "shop.menu.empty" : null,
    forecast,
    canStartService: disabledReasonKey === null,
    disabledReasonKey,
  };
}
