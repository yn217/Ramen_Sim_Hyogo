import { describe, expect, it } from "vitest";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import {
  DEFAULT_CUSTOMER_RULES,
  createShopState,
  type CustomerArchetype,
  type MenuItem,
  type ShopState,
} from "../../src/systems/economy/customer-service.js";
import {
  ShopSimulation,
  setMenuPrice,
  validateShopState,
  DEFAULT_PRICING_RULES,
} from "../../src/systems/economy/shop-simulation.js";

const score = (total: number, umami = total / 10, salt = 5, aroma = 5, texture = 5): TasteScore => ({
  total,
  umami,
  salt,
  aroma,
  texture,
  diagnostics: [],
});

const archetypes: CustomerArchetype[] = [
  { id: "local", nameKey: "customer.local", weights: { umami: 1 }, priceSensitivity: 1, regionPreferences: [] },
  { id: "tourist", nameKey: "customer.tourist", weights: { texture: 1 }, priceSensitivity: 0.5, regionPreferences: [] },
];

const menu: MenuItem[] = [
  { recipeId: "shoyu", price: 800, score: score(80, 8, 5, 5, 6), requirements: { noodle: 1, broth: 1 } },
  { recipeId: "miso", price: 900, score: score(60, 6, 4, 6, 5), requirements: { noodle: 1, broth: 2 } },
];

const unitCosts = { noodle: 100, broth: 150 };

const stocked = (noodle: number, broth: number, money = 1000): ShopState => ({
  ...createShopState(money),
  quantities: { noodle, broth },
});

const build = (items: MenuItem[] = menu) =>
  new ShopSimulation({
    menu: items,
    archetypes,
    ingredientUnitCosts: unitCosts,
    customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 6 },
  });

describe("setMenuPrice", () => {
  it.each([Number.NaN, -1, 1.5, Number.POSITIVE_INFINITY, DEFAULT_PRICING_RULES.maxPrice + 1])(
    "rejects invalid price %s",
    (price) => {
      expect(() => setMenuPrice(menu, "shoyu", price)).toThrow();
    },
  );

  it("rejects an unknown recipe and does not mutate the input menu", () => {
    const before = JSON.stringify(menu);
    expect(() => setMenuPrice(menu, "unknown", 500)).toThrow("unknown_menu_recipe");
    expect(JSON.stringify(menu)).toBe(before);
  });

  it("returns a new menu with only the target price changed", () => {
    const next = setMenuPrice(menu, "shoyu", 1000);
    expect(next.find((item) => item.recipeId === "shoyu")?.price).toBe(1000);
    expect(next.find((item) => item.recipeId === "miso")?.price).toBe(900);
    expect(menu.find((item) => item.recipeId === "shoyu")?.price).toBe(800);
  });
});

describe("ShopSimulation construction and menu lines", () => {
  it("rejects a menu requirement that has no unit cost", () => {
    expect(
      () => new ShopSimulation({ menu, archetypes, ingredientUnitCosts: { noodle: 100 } }),
    ).toThrow("missing_unit_cost:broth");
  });

  it("reports cost, margin and below-cost flags per menu line", () => {
    const lines = build([{ ...menu[0]!, price: 200 }, menu[1]!]).menuLines();
    const shoyu = lines.find((line) => line.recipeId === "shoyu")!;
    expect(shoyu.cost).toBe(250);
    expect(shoyu.margin).toBe(-50);
    expect(shoyu.belowCost).toBe(true);
    const miso = lines.find((line) => line.recipeId === "miso")!;
    expect(miso.cost).toBe(400);
    expect(miso.belowCost).toBe(false);
  });
});

describe("ShopSimulation.commit", () => {
  it("keeps ledger feedback intact when the returned sales record is changed", () => {
    const sim = build();
    const start = stocked(20, 20);
    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "isolated-feedback", state: start });
    const first = sim.commit(start, plan);
    const committed = structuredClone(first.state);
    const record = structuredClone(first.record);
    expect(first.record.feedback.length).toBeGreaterThan(0);
    first.record.feedback[0]!.textKey = "caller.changed";
    first.record.feedback.length = 0;

    expect(first.state).toEqual(committed);
    const replay = sim.commit(first.state, plan);
    expect(replay.code).toBe("already_applied");
    expect(replay.record).toEqual(record);
    replay.record.feedback.length = 0;
    expect(first.state).toEqual(committed);
  });

  it("is deterministic: same plan and state give the same outcome", () => {
    const sim = build();
    const plan = sim.planDay({ gameDay: 2, menuRevision: 1, seed: "s", state: stocked(20, 20) });
    const first = sim.commit(stocked(20, 20), plan);
    const second = build().commit(stocked(20, 20), build().planDay({ gameDay: 2, menuRevision: 1, seed: "s", state: stocked(20, 20) }));
    expect(second).toEqual(first);
  });

  it("is idempotent: committing the same plan twice applies money and stock once", () => {
    const sim = build();
    const start = stocked(20, 20);
    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "a", state: start });
    const once = sim.commit(start, plan);
    expect(once.code).toBe("applied");
    const twice = sim.commit(once.state, plan);
    expect(twice.code).toBe("already_applied");
    expect(twice.state).toEqual(once.state);
    expect(twice.record).toEqual(once.record);
  });

  it("never drives stock or money negative and serves only what stock allows", () => {
    const sim = build();
    const start = stocked(1, 0, 0);
    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "b", state: start });
    const outcome = sim.commit(start, plan);
    expect(outcome.state.quantities.noodle).toBeGreaterThanOrEqual(0);
    expect(outcome.state.quantities.broth).toBeGreaterThanOrEqual(0);
    expect(outcome.state.money).toBeGreaterThanOrEqual(0);
    expect(outcome.record.servedCount + outcome.record.unservedCount).toBe(plan.orders.length);
    expect(outcome.record.servedCount).toBeLessThanOrEqual(1);
  });

  it("computes cost of goods and profit from consumed ingredients", () => {
    const sim = build();
    const start = stocked(50, 50);
    const plan = sim.planDay({ gameDay: 3, menuRevision: 1, seed: "c", state: start });
    const { state, record } = sim.commit(start, plan);
    expect(record.revenue).toBe(state.money - start.money);
    expect(record.profit).toBe(record.revenue - record.costOfGoods);
    const expectedCost = Object.entries(record.stockDelta).reduce(
      (sum, [id, delta]) => sum + -delta * unitCosts[id as keyof typeof unitCosts],
      0,
    );
    expect(record.costOfGoods).toBe(expectedCost);
    expect(record.stockDelta.noodle).toBe(-(start.quantities.noodle! - state.quantities.noodle!));
  });

  it("does not mutate the input state on success or rejection", () => {
    const sim = build();
    const start = stocked(20, 20, 500);
    const snapshot = JSON.stringify(start);
    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "d", state: start });
    sim.commit(start, plan);
    expect(JSON.stringify(start)).toBe(snapshot);
  });

  it("succeeds with zero customers and an empty menu", () => {
    const sim = new ShopSimulation({
      menu: [],
      archetypes: [],
      ingredientUnitCosts: {},
    });
    const start = stocked(0, 0, 0);
    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "e", state: start });
    expect(plan.orders).toEqual([]);
    const outcome = sim.commit(start, plan);
    expect(outcome.record).toMatchObject({ revenue: 0, costOfGoods: 0, profit: 0, servedCount: 0, unservedCount: 0 });
    expect(outcome.state.money).toBe(0);
  });

  it("rejects a money overflow without changing the caller's state", () => {
    const sim = build();
    const start = stocked(50, 50, Number.MAX_SAFE_INTEGER - 10);
    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "f", state: start });
    const snapshot = JSON.stringify(start);
    expect(() => sim.commit(start, plan)).toThrow();
    expect(JSON.stringify(start)).toBe(snapshot);
  });
});

describe("validateShopState", () => {
  it.each([
    [{ money: -1 }],
    [{ money: 1.5 }],
    [{ quantities: { noodle: -1 } }],
    [{ quantities: { noodle: 0.5 } }],
    [{ fame: Number.NaN }],
    [{ reputation: -1 }],
  ])("rejects %j", (patch) => {
    expect(() => validateShopState({ ...stocked(1, 1), ...patch } as ShopState)).toThrow();
  });
});
