import { expect, it } from "vitest";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import {
  CustomerService,
  createShopState,
  type CustomerArchetype,
  type MenuItem,
  type ShopState,
} from "../../src/systems/economy/customer-service.js";

const score = (total: number, umami = total / 10, salt = 5, aroma = 5, texture = 5): TasteScore => ({
  total,
  umami,
  salt,
  aroma,
  texture,
  diagnostics: [],
});

const archetypes: CustomerArchetype[] = [
  { id: "local", nameKey: "customer.local", weights: { umami: 1 }, priceSensitivity: 1, regionPreferences: ["shionagi"] },
  { id: "tourist", nameKey: "customer.tourist", weights: { texture: 1 }, priceSensitivity: 0.5, regionPreferences: [] },
  { id: "gourmet", nameKey: "customer.gourmet", weights: {}, priceSensitivity: 0.2, regionPreferences: ["aoko"] },
];

const menu: MenuItem[] = [
  { recipeId: "shoyu", price: 800, score: score(80, 8, 5, 5, 6), requirements: { noodle: 1, broth: 1 } },
  { recipeId: "miso", price: 900, score: score(60, 6, 4, 6, 5), requirements: { noodle: 1, broth: 2 } },
];

const seeds = ["alpha", "beta", "gamma", "delta", "epsilon"];

const plan = (service: CustomerService, overrides: Partial<{ gameDay: number; menuRevision: number; seed: string; reputation: number }> = {}) =>
  service.planDay({ gameDay: 1, menuRevision: 1, seed: "seed-a", ...overrides });

const stocked = (noodle: number, broth: number): ShopState => ({
  ...createShopState(1000),
  quantities: { noodle, broth },
});

it("plans the same orders for the same inputs and orders are deterministic", () => {
  const service = new CustomerService(archetypes, menu);
  const first = plan(service, { reputation: 25 });
  const second = plan(new CustomerService(archetypes, menu), { reputation: 25 });
  expect(second).toEqual(first);
  expect(first.orders.length).toBeGreaterThan(0);
  first.orders.forEach((order, index) => {
    expect(order.orderId).toBe(`1-${index}`);
    expect(order.quantity).toBe(1);
    expect(menu.map((item) => item.recipeId)).toContain(order.recipeId);
  });
});

it("keeps each customer's menu choice stable when menu data is reordered", () => {
  const forward = plan(new CustomerService(archetypes, menu), { reputation: 25 });
  const reversed = plan(new CustomerService(archetypes, [...menu].reverse()), { reputation: 25 });
  expect(reversed).toEqual(forward);
});

it("applies explicitly configured region and season preference without inventing defaults", () => {
  const taggedMenu: MenuItem[] = [
    { ...menu[1]!, recipeId: "regional", regionId: "shionagi", seasons: ["spring"] },
    { ...menu[0]!, recipeId: "other" },
  ];
  const rules = {
    version: "context-test-v1",
    baseCustomers: 3,
    maxCustomers: 3,
    reputationPerExtraCustomer: 10,
    fairPricePerScorePoint: 1,
    regionPreferenceBonus: 30,
    seasonalPreferenceBonus: 30,
  };
  const service = new CustomerService([archetypes[0]!], taggedMenu, rules);
  const neutral = service.planDay({ gameDay: 2, menuRevision: 1, seed: "context" });
  const contextual = service.planDay({ gameDay: 2, menuRevision: 1, seed: "context", context: { regionId: "shionagi", seasonId: "spring" } });
  expect(contextual.orders.every((order) => order.recipeId === "regional")).toBe(true);
  expect(neutral.orders.every((order) => order.recipeId === "regional")).toBe(false);
});

it("never serves more than stock allows and keeps quantities non-negative", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = plan(service, { reputation: 100 });
  const committed = service.commitDay(planned, stocked(3, 4));
  const servedQty = committed.result.served.reduce((sum, order) => sum + order.quantity, 0);
  expect(servedQty).toBeLessThanOrEqual(planned.orders.length);
  expect(committed.state.quantities.noodle).toBeGreaterThanOrEqual(0);
  expect(committed.state.quantities.broth).toBeGreaterThanOrEqual(0);
  expect(committed.result.ingredientConsumed.noodle ?? 0).toBeLessThanOrEqual(3);
  expect(committed.result.ingredientConsumed.broth ?? 0).toBeLessThanOrEqual(4);
  expect(committed.state.quantities.noodle).toBe(3 - (committed.result.ingredientConsumed.noodle ?? 0));
  expect(committed.state.quantities.broth).toBe(4 - (committed.result.ingredientConsumed.broth ?? 0));
  const orderedQty = planned.orders.length;
  const unservedQty = committed.result.unserved.reduce((sum, order) => sum + order.quantity, 0);
  expect(servedQty + unservedQty).toBe(orderedQty);
});

it("records revenue as price times served quantity and moves money accordingly", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = plan(service, { reputation: 30 });
  const state = stocked(100, 100);
  const { state: next, result } = service.commitDay(planned, state);
  const expected = result.served.reduce((sum, order) => {
    const item = menu.find((candidate) => candidate.recipeId === order.recipeId)!;
    return sum + item.price * order.quantity;
  }, 0);
  expect(result.revenue).toBe(expected);
  expect(next.money).toBe(state.money + expected);
  expect(result.fameDelta).toBe(result.served.reduce((sum, order) => sum + order.quantity, 0));
});

it("does not mutate the input state", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = plan(service, { reputation: 10 });
  const state = stocked(5, 5);
  const snapshot = structuredClone(state);
  const { state: next } = service.commitDay(planned, state);
  expect(state).toEqual(snapshot);
  expect(next).not.toBe(state);
  expect(next.quantities).not.toBe(state.quantities);
});

it("isolates returned service results from the committed ledger on first commit and replay", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = plan(service);
  const first = service.commitDay(planned, stocked(1, 2));
  const committed = structuredClone(first.state);
  expect(first.result.served.length).toBeGreaterThan(0);
  expect(first.result.unserved.length).toBeGreaterThan(0);
  first.result.served[0]!.quantity = 99;
  first.result.unserved[0]!.quantity = 99;
  first.result.ingredientConsumed.noodle = 99;
  first.result.feedback[0]!.textKey = "caller.changed";
  first.result.revenue = 0;
  expect(first.state).toEqual(committed);

  const replay = service.commitDay(planned, first.state);
  expect(replay.code).toBe("already_applied");
  expect(replay.state).toBe(first.state);
  expect(replay.result).toEqual(committed.serviceDays[planned.gameDay]);
  replay.result.feedback.length = 0;
  replay.result.served.length = 0;
  expect(first.state).toEqual(committed);
  expect(service.commitDay(planned, first.state).result).toEqual(committed.serviceDays[planned.gameDay]);
});

it("returns the existing result for the same transaction and rejects a different plan on the same day", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = plan(service, { reputation: 10 });
  const first = service.commitDay(planned, stocked(50, 50));
  expect(first.code).toBe("applied");

  const repeat = service.commitDay(planned, first.state);
  expect(repeat.code).toBe("already_applied");
  expect(repeat.state).toBe(first.state);
  expect(repeat.result).toEqual(first.result);

  const other = plan(service, { seed: "seed-b", reputation: 10 });
  expect(() => service.commitDay(other, first.state)).toThrow("day_already_committed");
});

it("rejects malformed plans instead of silently rounding or applying duplicate order IDs", () => {
  const service = new CustomerService(archetypes, menu);
  const state = stocked(10, 10);
  const fractional = { gameDay: 1, menuRevision: 1, seed: "fractional", orders: [{ orderId: "o1", customerTypeId: "local", recipeId: "shoyu", quantity: 1.5 }] };
  expect(() => service.commitDay(fractional, state)).toThrow("invalid_service_order");
  const duplicate = { gameDay: 1, menuRevision: 1, seed: "duplicate", orders: [
    { orderId: "o1", customerTypeId: "local", recipeId: "shoyu", quantity: 1 },
    { orderId: "o1", customerTypeId: "tourist", recipeId: "miso", quantity: 1 },
  ] };
  expect(() => service.commitDay(duplicate, state)).toThrow("duplicate_service_order_id");
  expect(state).toEqual(stocked(10, 10));
});

it("rejects invalid saved inventory and currency overflow atomically", () => {
  const service = new CustomerService(archetypes, menu);
  const plan = { gameDay: 5, menuRevision: 1, seed: "overflow", orders: [{ orderId: "5-0", customerTypeId: "local", recipeId: "shoyu", quantity: 1 }] };
  expect(() => service.commitDay(plan, stocked(-1, 10))).toThrow("invalid_stock_quantity");
  const state = { ...stocked(10, 10), money: Number.MAX_SAFE_INTEGER };
  expect(() => service.commitDay(plan, state)).toThrow("service_result_overflow");
  expect(state.money).toBe(Number.MAX_SAFE_INTEGER);
  expect(state.quantities).toEqual({ noodle: 10, broth: 10 });
});

it("commits a zero-customer day with no sales and no stock change", () => {
  const service = new CustomerService(archetypes, menu, {
    version: "zero",
    baseCustomers: 0,
    maxCustomers: 0,
    reputationPerExtraCustomer: 10,
    fairPricePerScorePoint: 1,
  });
  const planned = plan(service);
  expect(planned.orders).toEqual([]);
  const state = stocked(10, 10);
  const { state: next, result, code } = service.commitDay(planned, state);
  expect(code).toBe("applied");
  expect(result).toMatchObject({ served: [], unserved: [], revenue: 0, fameDelta: 0, reputationDelta: 0 });
  expect(next.quantities).toEqual(state.quantities);
  expect(next.serviceDays[1]).toEqual(result);
  expect(next.serviceDays[1]).not.toBe(result);
});

it("leaves unknown recipes and unknown customer types unserved", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = {
    gameDay: 2,
    menuRevision: 1,
    seed: "x",
    orders: [
      { orderId: "2-0", customerTypeId: "local", recipeId: "ghost", quantity: 1 },
      { orderId: "2-1", customerTypeId: "nobody", recipeId: "shoyu", quantity: 1 },
      { orderId: "2-2", customerTypeId: "local", recipeId: "shoyu", quantity: 1 },
    ],
  };
  const { state, result } = service.commitDay(planned, stocked(10, 10));
  expect(result.served.map((order) => order.orderId)).toEqual(["2-2"]);
  expect(result.unserved.map((order) => order.orderId).sort()).toEqual(["2-0", "2-1"]);
  expect(result.revenue).toBe(800);
  expect(state.quantities).toEqual({ noodle: 9, broth: 9 });
});

it("keeps fame and reputation independent and reputation non-negative", () => {
  const harsh: CustomerArchetype[] = [
    { id: "picky", nameKey: "customer.picky", weights: { umami: 1 }, priceSensitivity: 10, regionPreferences: [] },
  ];
  const expensive: MenuItem[] = [{ recipeId: "gold", price: 5000, score: score(10, 1), requirements: {} }];
  const service = new CustomerService(harsh, expensive);
  const planned = { gameDay: 3, menuRevision: 1, seed: "s", orders: [{ orderId: "3-0", customerTypeId: "picky", recipeId: "gold", quantity: 2 }] };
  const state: ShopState = { ...createShopState(0), reputation: 0, fame: 4 };
  const { state: next, result } = service.commitDay(planned, state);
  expect(result.served).toHaveLength(1);
  expect(result.fameDelta).toBe(2);
  expect(result.reputationDelta).toBeLessThan(0);
  expect(next.fame).toBe(6);
  expect(next.reputation).toBe(0);
});

it("reputation and fame change independently of each other", () => {
  const service = new CustomerService(archetypes, menu);
  const planned = { gameDay: 4, menuRevision: 1, seed: "s", orders: [{ orderId: "4-0", customerTypeId: "gourmet", recipeId: "shoyu", quantity: 1 }] };
  const { state, result } = service.commitDay(planned, { ...stocked(5, 5), reputation: 5, fame: 0 });
  expect(result.served).toHaveLength(1);
  expect(state.fame).toBe(result.fameDelta);
  expect(state.reputation).toBe(Math.max(0, 5 + result.reputationDelta));
  expect(result.reputationDelta).not.toBe(result.fameDelta);
});

it("keeps stock and non-negativity rules for every seed", () => {
  const service = new CustomerService(archetypes, menu);
  for (const seed of seeds) {
    const planned = plan(service, { seed, reputation: 60 });
    const state = stocked(4, 3);
    const { state: next, result } = service.commitDay(planned, state);
    for (const value of Object.values(next.quantities)) expect(value).toBeGreaterThanOrEqual(0);
    expect(next.money).toBeGreaterThanOrEqual(state.money);
    expect(result.revenue).toBeGreaterThanOrEqual(0);
    expect(next.reputation).toBeGreaterThanOrEqual(0);
    expect(result.ingredientConsumed.noodle ?? 0).toBeLessThanOrEqual(4);
    expect(result.ingredientConsumed.broth ?? 0).toBeLessThanOrEqual(3);
  }
});

it("rejects invalid archetypes, menu items and duplicate IDs at construction", () => {
  expect(() => new CustomerService([archetypes[0]!, archetypes[0]!], menu)).toThrow("duplicate_archetype_id");
  expect(() => new CustomerService(archetypes, [menu[0]!, menu[0]!])).toThrow("duplicate_menu_recipe_id");
  expect(() => new CustomerService(archetypes, [{ ...menu[0]!, price: -1 }])).toThrow("invalid_menu_price");
  expect(() => new CustomerService(archetypes, [{ ...menu[0]!, requirements: { noodle: -1 } }])).toThrow("invalid_menu_requirements");
});

it("keeps the validated day-planning contract when source catalogue objects are edited later", () => {
  const sourceArchetypes = structuredClone(archetypes);
  const sourceMenu = structuredClone(menu);
  const service = new CustomerService(sourceArchetypes, sourceMenu);
  const expected = plan(service, { reputation: 25 });

  sourceArchetypes[0]!.weights.umami = 10_000;
  sourceArchetypes[0]!.regionPreferences.push("new-region");
  sourceMenu[0]!.price = Number.MAX_SAFE_INTEGER;
  sourceMenu[0]!.score.umami = 0;
  sourceMenu[0]!.requirements.noodle = Number.MAX_SAFE_INTEGER;

  expect(plan(service, { reputation: 25 })).toEqual(expected);
});

it("keeps constructor validation authoritative when source rules change afterward", () => {
  const rules = {
    version: "stable-v1",
    baseCustomers: 3,
    maxCustomers: 3,
    reputationPerExtraCustomer: 10,
    fairPricePerScorePoint: 1,
  };
  const service = new CustomerService(archetypes, menu, rules);
  const expected = plan(service);

  rules.baseCustomers = -1;
  rules.version = "mutated-after-validation";

  expect(plan(service)).toEqual(expected);
});
