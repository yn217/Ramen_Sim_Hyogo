import { describe, expect, it } from "vitest";
import type { GameState } from "../../src/core/state/types.js";
import { DEFAULT_CUSTOMER_RULES, type CustomerArchetype, type MenuItem } from "../../src/systems/economy/customer-service.js";
import { ShopSimulation, type MenuLine } from "../../src/systems/economy/shop-simulation.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import {
  SHOP_VIEW_MODEL_KEYS,
  SHOP_VIEW_MODEL_KEY_PATTERNS,
  buildShopViewModel,
} from "../../src/ui/screens/shop-view-model.js";

const score = (total: number): TasteScore => ({ total, umami: 7, salt: 4, aroma: 6, texture: 6, diagnostics: [] });
const archetypes: CustomerArchetype[] = [
  { id: "local", nameKey: "customer.local", weights: { umami: 1 }, priceSensitivity: 0.5, regionPreferences: [] },
  { id: "tourist", nameKey: "customer.tourist", weights: { salt: 1 }, priceSensitivity: 0.2, regionPreferences: [] },
];
const menu: MenuItem[] = [
  { recipeId: "shoyu", price: 800, score: score(80), requirements: { noodle: 1, broth: 1 } },
  { recipeId: "miso", price: 50, score: score(60), requirements: { noodle: 2 } },
];
const unitCosts: Record<string, number> = { noodle: 100, broth: 150 };

const simulation = new ShopSimulation({
  menu,
  archetypes,
  ingredientUnitCosts: unitCosts,
  customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 4 },
});

const baseState = (overrides: { noodle?: number; broth?: number; money?: number } = {}): GameState => {
  const game = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, overrides.money ?? 1000);
  return {
    ...game,
    gameDay: 3,
    inventory: { ...game.inventory, quantities: { noodle: overrides.noodle ?? 5, broth: overrides.broth ?? 1 } },
  };
};

const lines = (): MenuLine[] => simulation.menuLines();

/** Collects every localization key field (name ends with "Key") in a view model. */
function collectKeys(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, out);
  } else if (value && typeof value === "object") {
    for (const [name, child] of Object.entries(value)) {
      if (/Key$/.test(name) && typeof child === "string") out.push(child);
      else collectKeys(child, out);
    }
  }
  return out;
}

const isKnownKey = (key: string): boolean =>
  (SHOP_VIEW_MODEL_KEYS as readonly string[]).includes(key) || SHOP_VIEW_MODEL_KEY_PATTERNS.some((pattern) => pattern.test(key));

describe("buildShopViewModel", () => {
  it("returns the same output for the same input", () => {
    const state = baseState();
    const plan = simulation.planDay({ gameDay: 3, menuRevision: 0, seed: "s", state: { money: 0, quantities: {}, fame: 0, reputation: 0, serviceDays: {} } });
    const input = { state, menu, menuLines: lines(), forecast: plan };
    expect(buildShopViewModel(input)).toEqual(buildShopViewModel(input));
  });

  it("does not mutate the input state, menu or forecast", () => {
    const state = baseState();
    const snapshot = structuredClone(state);
    const menuSnapshot = structuredClone(menu);
    const plan = { gameDay: 3, menuRevision: 0, seed: "s", orders: [{ orderId: "3-0", customerTypeId: "local", recipeId: "shoyu", quantity: 1 }] };
    const planSnapshot = structuredClone(plan);
    buildShopViewModel({ state, menu, menuLines: lines(), forecast: plan });
    expect(state).toEqual(snapshot);
    expect(menu).toEqual(menuSnapshot);
    expect(plan).toEqual(planSnapshot);
  });

  it("takes money only from inventory and ignores any copy elsewhere", () => {
    const state = baseState({ money: 777 });
    const withOps: GameState = { ...state, shopOperations: { fame: 2, reputation: 5, serviceDays: {} } };
    const vm = buildShopViewModel({ state: withOps, menu, menuLines: lines(), forecast: null });
    expect(vm.money).toBe(777);
    expect(vm.fame).toBe(2);
    expect(vm.reputation).toBe(5);
  });

  it("always labels the customer forecast as a prediction", () => {
    const state = baseState();
    const plan = simulation.planDay({ gameDay: 3, menuRevision: 0, seed: "s", state: { money: 0, quantities: {}, fame: 0, reputation: 0, serviceDays: {} } });
    const planned = buildShopViewModel({ state, menu, menuLines: lines(), forecast: plan });
    expect(planned.forecast.isPredicted).toBe(true);
    expect(planned.forecast.labelKey).toBe("shop.forecast.predicted");
    expect(planned.forecast.status).toBe("planned");
    expect(planned.forecast.totalCustomers).toBe(plan.orders.reduce((sum, order) => sum + order.quantity, 0));
    expect(planned.canStartService).toBe(true);
  });

  it("keeps the prediction label when no forecast is available, and blocks start", () => {
    const vm = buildShopViewModel({ state: baseState(), menu, menuLines: lines() });
    expect(vm.forecast).toMatchObject({ labelKey: "shop.forecast.predicted", isPredicted: true, status: "unavailable", reasonKey: "shop.forecast.unavailable" });
    expect(vm.canStartService).toBe(false);
    expect(vm.disabledReasonKey).toBe("shop.start.disabled.noForecast");
  });

  it("flags a forecast computed for a different day as unavailable", () => {
    const plan = { gameDay: 2, menuRevision: 0, seed: "s", orders: [] };
    const vm = buildShopViewModel({ state: baseState(), menu, menuLines: lines(), forecast: plan });
    expect(vm.forecast).toMatchObject({ status: "unavailable", reasonKey: "shop.forecast.dayMismatch" });
  });

  it("reports a customer count of zero as a planned forecast with no customers", () => {
    const plan = { gameDay: 3, menuRevision: 0, seed: "s", orders: [] };
    const vm = buildShopViewModel({ state: baseState(), menu, menuLines: lines(), forecast: plan });
    expect(vm.forecast).toMatchObject({ status: "planned", totalCustomers: 0, byArchetype: [], byRecipe: [] });
  });

  it("computes servable dishes and sold-out state from inventory", () => {
    const vm = buildShopViewModel({ state: baseState({ noodle: 5, broth: 0 }), menu, menuLines: lines() });
    const shoyu = vm.menu.find((row) => row.recipeId === "shoyu")!;
    const miso = vm.menu.find((row) => row.recipeId === "miso")!;
    expect(shoyu.servable).toBe(0);
    expect(shoyu.soldOut).toBe(true);
    expect(shoyu.warningKeys).toContain("shop.menu.warning.soldOut");
    expect(shoyu.warningKeys).toContain("shop.menu.ingredient.short");
    expect(miso.servable).toBe(2);
    expect(miso.soldOut).toBe(false);
  });

  it("marks rows below cost and shows cost and margin from the simulation", () => {
    const vm = buildShopViewModel({ state: baseState(), menu, menuLines: lines() });
    const miso = vm.menu.find((row) => row.recipeId === "miso")!;
    expect(miso.belowCost).toBe(true);
    expect(miso.cost).toBe(200);
    expect(miso.margin).toBe(-150);
    expect(miso.warningKeys).toContain("shop.menu.warning.belowCost");
  });

  it("reports an empty menu with the empty key and a disabled start", () => {
    const vm = buildShopViewModel({ state: baseState(), menu: [], menuLines: [], forecast: { gameDay: 3, menuRevision: 0, seed: "s", orders: [] } });
    expect(vm.menu).toEqual([]);
    expect(vm.emptyMenuKey).toBe("shop.menu.empty");
    expect(vm.disabledReasonKey).toBe("shop.start.disabled.noMenu");
  });

  it("emits only localization keys from the declared list or patterns", () => {
    const plan = { gameDay: 3, menuRevision: 0, seed: "s", orders: [{ orderId: "3-0", customerTypeId: "local", recipeId: "shoyu", quantity: 1 }] };
    const vmPlanned = buildShopViewModel({ state: baseState({ noodle: 0 }), menu, menuLines: lines(), forecast: plan });
    const vmUnavailable = buildShopViewModel({ state: baseState(), menu, menuLines: lines() });
    for (const vm of [vmPlanned, vmUnavailable]) {
      const keys = collectKeys(vm);
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) expect(isKnownKey(key), key).toBe(true);
    }
  });
});
