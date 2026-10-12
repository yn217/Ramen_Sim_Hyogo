import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import type { GameCommand } from "../../src/core/state/commands.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import {
  buildShopBootstrap,
  createShopSimulation,
  type ShopBootstrapSource,
} from "../../src/systems/economy/shop-bootstrap.js";
import { ShopSimulation, dishCost } from "../../src/systems/economy/shop-simulation.js";
import { createShopState } from "../../src/systems/economy/customer-service.js";

const read = (path: string): unknown => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));

const realSource = (): ShopBootstrapSource => ({
  ingredients: read("data/ingredients/catalog.prototype.json"),
  techniques: read("data/techniques/catalog.prototype.json"),
  recipes: read("data/recipes/examples.prototype.json"),
  rules: read("data/balance/cooking-prototype-rules.json"),
  simulationConfig: read("data/balance/simulation-config.json"),
});

/** Deep clone so each mutation test works on its own copy of the real data. */
const clone = <T>(value: T): T => structuredClone(value);

const expectCode = (fn: () => unknown, code: string) => {
  expect(fn).toThrow(code);
};

const ALL_INGREDIENTS = [
  "ingredient.chicken_bones",
  "ingredient.noodles",
  "ingredient.scallion",
  "ingredient.onion",
  "ingredient.octopus",
  "ingredient.salt",
];

describe("buildShopBootstrap with real data", () => {
  it("builds a sorted menu from every fixture recipe, labelled draft", () => {
    const bootstrap = buildShopBootstrap(realSource());
    expect(bootstrap.provenance).toBe("draft");
    expect(bootstrap.rulesVersion).toBe("cooking-prototype-0.2.0");
    expect(bootstrap.menu.map((item) => item.recipeId)).toEqual([
      "recipe.prototype.clear_chicken",
      "recipe.prototype.roasted_onion",
      "recipe.prototype.sea_breeze",
    ]);
    expect(bootstrap.sources).toMatchObject({ menuScores: "computed", menuPrices: "draft", archetypes: "draft" });
    expect(bootstrap.archetypes.map((archetype) => archetype.id)).toEqual(["local", "tourist", "connoisseur", "western", "novelty"]);
  });

  it("gives every menu requirement a unit cost, and every price is a safe integer within the rules", () => {
    const bootstrap = buildShopBootstrap(realSource());
    for (const item of bootstrap.menu) {
      for (const [ingredientId, amount] of Object.entries(item.requirements)) {
        expect(bootstrap.ingredientUnitCosts[ingredientId], `${item.recipeId} ${ingredientId}`).toBeTypeOf("number");
        expect(Number.isSafeInteger(amount) && amount > 0).toBe(true);
      }
      expect(Number.isSafeInteger(item.price)).toBe(true);
      expect(item.price).toBeLessThanOrEqual(bootstrap.pricing.maxPrice);
    }
    expect(Object.keys(bootstrap.ingredientUnitCosts).sort()).toEqual([...ALL_INGREDIENTS].sort());
  });

  it("rounds fractional fixture portions up to whole portions and reports each rounding", () => {
    const bootstrap = buildShopBootstrap(realSource());
    const clear = bootstrap.menu.find((item) => item.recipeId === "recipe.prototype.clear_chicken")!;
    // 100 g bones = 1 portion, 120 g noodles = 1 portion, 8 g scallion = 0.4 portion -> 1.
    expect(clear.requirements).toEqual({ "ingredient.chicken_bones": 1, "ingredient.noodles": 1, "ingredient.scallion": 1 });
    expect(bootstrap.portionRoundings).toContainEqual({
      recipeId: "recipe.prototype.clear_chicken",
      ingredientId: "ingredient.scallion",
      exactPortions: 0.4,
      requiredPortions: 1,
    });
  });

  it("prices by fair_price_top_menu and pins that dish cost (48) differs from the evaluator's coin cost (45)", () => {
    const bootstrap = buildShopBootstrap(realSource());
    const clear = bootstrap.menu.find((item) => item.recipeId === "recipe.prototype.clear_chicken")!;
    const cost = dishCost(clear, bootstrap.ingredientUnitCosts);
    // 1*12 (bones) + 1*30 (noodles) + 1*6 (scallion, rounded up from 0.4 portion)
    expect(cost).toBe(48);
    // Evaluator totalIngredientCostCoins for this recipe is 45 (per-line coin ceil). Intentionally not equal.
    expect(cost).not.toBe(45);
    expect(clear.price).toBe(Math.max(cost + 1, Math.round(clear.score.total)));
    expect(clear.price).toBe(68);
  });

  it("scores come from the evaluator via toTasteScore: total is taste, axes are flavor/10", () => {
    const bootstrap = buildShopBootstrap(realSource());
    const clear = bootstrap.menu.find((item) => item.recipeId === "recipe.prototype.clear_chicken")!;
    expect(clear.score.total).toBe(68);
    expect(clear.score.umami).toBeCloseTo(4.7, 6);
    expect(clear.score.texture).toBeCloseTo(7.7, 6);
  });

  it("is deterministic: building twice gives deep-equal output and the same service plan", () => {
    const first = createShopSimulation(realSource());
    const second = createShopSimulation(realSource());
    expect(second.bootstrap).toEqual(first.bootstrap);
    const start = createShopState(1000);
    const planA = first.simulation.planDay({ gameDay: 3, menuRevision: 0, seed: "det", state: start });
    const planB = second.simulation.planDay({ gameDay: 3, menuRevision: 0, seed: "det", state: start });
    expect(planB).toEqual(planA);
  });

  it("restricts the menu to recipeIds when given, in the given set", () => {
    const bootstrap = buildShopBootstrap({ ...realSource(), recipeIds: ["recipe.prototype.sea_breeze"] });
    expect(bootstrap.menu.map((item) => item.recipeId)).toEqual(["recipe.prototype.sea_breeze"]);
  });
});

describe("buildShopBootstrap rejects missing IDs and invalid data", () => {
  it("rejects a requested recipe that does not exist", () => {
    expectCode(() => buildShopBootstrap({ ...realSource(), recipeIds: ["recipe.missing"] }), "unknown_recipe:recipe.missing");
  });

  it("rejects duplicate recipe ids in the recipe data", () => {
    const source = realSource();
    const recipes = clone(source.recipes) as { recipes: Array<{ id: string }> };
    recipes.recipes[1]!.id = recipes.recipes[0]!.id;
    expectCode(() => buildShopBootstrap({ ...source, recipes }), "duplicate_recipe:recipe.prototype.clear_chicken");
  });

  it("rejects a recipe that references an ingredient missing from the catalog", () => {
    const source = realSource();
    const recipes = clone(source.recipes) as { recipes: Array<{ noodles: { ingredientId: string } }> };
    recipes.recipes[0]!.noodles.ingredientId = "ingredient.missing";
    expect(() => buildShopBootstrap({ ...source, recipes })).toThrow();
  });

  it("rejects recipe and rules versions that do not match", () => {
    const source = realSource();
    const recipes = clone(source.recipes) as { rulesVersion: string };
    recipes.rulesVersion = "cooking-prototype-9.9.9";
    expectCode(() => buildShopBootstrap({ ...source, recipes }), "rules_version_mismatch");
  });

  it("rejects an archetype without an id", () => {
    const config = clone(realSource().simulationConfig) as { archetypes: Array<{ id?: string }> };
    delete config.archetypes[0]!.id;
    expectCode(() => buildShopBootstrap({ ...realSource(), simulationConfig: config }), "invalid_archetype");
  });

  it("rejects duplicate archetype ids", () => {
    const config = clone(realSource().simulationConfig) as { archetypes: Array<{ id: string }> };
    config.archetypes[1]!.id = config.archetypes[0]!.id;
    expectCode(() => buildShopBootstrap({ ...realSource(), simulationConfig: config }), "duplicate_archetype:local");
  });

  it("rejects a negative price sensitivity", () => {
    const config = clone(realSource().simulationConfig) as { archetypes: Array<{ priceSensitivity: number }> };
    config.archetypes[0]!.priceSensitivity = -1;
    expectCode(() => buildShopBootstrap({ ...realSource(), simulationConfig: config }), "invalid_price_sensitivity:local");
  });

  it("rejects a non-finite or unknown-axis archetype weight", () => {
    const badWeight = clone(realSource().simulationConfig) as { archetypes: Array<{ weights: Record<string, number> }> };
    badWeight.archetypes[0]!.weights.umami = Number.POSITIVE_INFINITY;
    expectCode(() => buildShopBootstrap({ ...realSource(), simulationConfig: badWeight }), "invalid_archetype_weight:local:umami");

    const badAxis = clone(realSource().simulationConfig) as { archetypes: Array<{ weights: Record<string, number> }> };
    badAxis.archetypes[0]!.weights.sweet = 1;
    expectCode(() => buildShopBootstrap({ ...realSource(), simulationConfig: badAxis }), "unknown_archetype_axis:local:sweet");
  });

  it("rejects a missing archetype list", () => {
    expectCode(() => buildShopBootstrap({ ...realSource(), simulationConfig: { status: "draft" } }), "invalid_archetype");
  });
});

describe("createShopSimulation", () => {
  it("builds a ShopSimulation whose menu lines match the bootstrap menu", () => {
    const { simulation, bootstrap } = createShopSimulation(realSource());
    const lines = simulation.menuLines();
    expect(lines.map((line) => line.recipeId)).toEqual(bootstrap.menu.map((item) => item.recipeId));
    for (const line of lines) {
      const item = bootstrap.menu.find((entry) => entry.recipeId === line.recipeId)!;
      expect(line.price).toBe(item.price);
      expect(line.cost).toBe(dishCost(item, bootstrap.ingredientUnitCosts));
    }
  });
});

describe("bootstrapped simulation through COMMIT_SERVICE_DAY", () => {
  const stockedGame = (quantities: Record<string, number>, money: number) => {
    const game = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, money);
    return { ...game, inventory: { ...game.inventory, quantities } };
  };
  const commit = (transactionId: string, seed: string): GameCommand => ({ type: "COMMIT_SERVICE_DAY", transactionId, menuRevision: 0, seed });
  const sessionWith = (quantities: Record<string, number>, money: number, simulation: ShopSimulation) =>
    new GameSession(stockedGame(quantities, money), new MemorySavePort(), undefined, undefined, undefined, simulation);

  it("serves customers from plentiful stock and keeps stock and money non-negative", () => {
    const { simulation, bootstrap } = createShopSimulation(realSource());
    const plenty = Object.fromEntries(ALL_INGREDIENTS.map((id) => [id, 100]));
    const session = sessionWith(plenty, 1000, simulation);

    const result = session.dispatch(commit("service-1", "bootstrap-plenty"));
    expect(result).toMatchObject({ ok: true, code: "applied" });

    const snapshot = session.snapshot;
    const sales = snapshot.shopOperations!.serviceDays[1]!;
    expect(sales.served.reduce((sum, order) => sum + order.quantity, 0)).toBeGreaterThan(0);
    expect(sales.revenue).toBeGreaterThan(0);
    expect(snapshot.inventory.money).toBe(1000 + sales.revenue);
    expect(snapshot.inventory.money).toBeGreaterThanOrEqual(0);
    for (const id of ALL_INGREDIENTS) {
      expect(snapshot.inventory.quantities[id]!).toBeGreaterThanOrEqual(0);
      expect(snapshot.inventory.quantities[id]!).toBe(100 - (sales.ingredientConsumed[id] ?? 0));
    }
    expect(bootstrap.menu.length).toBe(3);
  });

  it("under scarce stock serves no more than the stock allows and never goes negative", () => {
    const { simulation } = createShopSimulation(realSource());
    const scarce = { "ingredient.chicken_bones": 1, "ingredient.noodles": 1, "ingredient.scallion": 1, "ingredient.onion": 0, "ingredient.octopus": 0, "ingredient.salt": 0 };
    const session = sessionWith(scarce, 0, simulation);

    expect(session.dispatch(commit("service-scarce", "bootstrap-scarce"))).toMatchObject({ ok: true, code: "applied" });
    const snapshot = session.snapshot;
    for (const [id, quantity] of Object.entries(snapshot.inventory.quantities)) {
      expect(quantity, id).toBeGreaterThanOrEqual(0);
    }
    expect(snapshot.inventory.money).toBeGreaterThanOrEqual(0);
    const sales = snapshot.shopOperations!.serviceDays[1]!;
    expect(sales.served.reduce((sum, order) => sum + order.quantity, 0)).toBeLessThanOrEqual(1);
    expect(sales.unserved.length + sales.served.length).toBeGreaterThan(0);
  });

  it("is idempotent for the same transaction id: a repeated commit does not change money or stock", () => {
    const { simulation } = createShopSimulation(realSource());
    const session = sessionWith(Object.fromEntries(ALL_INGREDIENTS.map((id) => [id, 100])), 1000, simulation);
    session.dispatch(commit("service-once", "bootstrap-idem"));
    const before = structuredClone(session.snapshot.inventory);
    expect(session.dispatch(commit("service-once", "bootstrap-idem"))).toMatchObject({ ok: true, code: "already_applied" });
    expect(session.snapshot.inventory).toEqual(before);
  });
});
