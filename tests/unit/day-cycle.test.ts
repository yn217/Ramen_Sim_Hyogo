import { describe, expect, it } from "vitest";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import {
  DEFAULT_CUSTOMER_RULES,
  createShopState,
  type CustomerArchetype,
  type MenuItem,
  type ShopState,
} from "../../src/systems/economy/customer-service.js";
import { ShopSimulation } from "../../src/systems/economy/shop-simulation.js";
import { runNightService } from "../../src/systems/day/day-cycle.js";
import {
  acquireWorkLock,
  advancePhase,
  closeDay,
  createCalendar,
  type CalendarState,
} from "../../src/systems/day/game-calendar.js";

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

const simulation = (baseCustomers = 6, items: MenuItem[] = menu) =>
  new ShopSimulation({
    menu: items,
    archetypes,
    ingredientUnitCosts: { noodle: 100, broth: 150 },
    customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers },
  });

/** No menu means CUSTOMER01 forecasts zero orders (no jitter applies). */
const emptyMenuSimulation = () => new ShopSimulation({ menu: [], archetypes, ingredientUnitCosts: {} });

const stocked = (noodle: number, broth: number, money = 1000): ShopState => ({
  ...createShopState(money),
  quantities: { noodle, broth },
});

/** Calendar in the service phase for the given day. */
const atService = (day = 1): CalendarState => {
  const start = createCalendar(day);
  const toResearch = advancePhase(start, { requestId: `${day}-a`, gameDay: day, expected: "explore" });
  if (!toResearch.ok) throw new Error("setup");
  const toService = advancePhase(toResearch.state, { requestId: `${day}-b`, gameDay: day, expected: "research" });
  if (!toService.ok) throw new Error("setup");
  return toService.state;
};

describe("runNightService", () => {
  it("is deterministic for the same inputs", () => {
    const sim = simulation();
    const a = runNightService(atService(), stocked(30, 30), sim, { seed: "x", menuRevision: 1 });
    const b = runNightService(atService(), stocked(30, 30), simulation(), { seed: "x", menuRevision: 1 });
    expect(b).toEqual(a);
    expect(a.record?.serviceStatus).toBe("committed");
  });

  it("moves to result and records the day; the record is consistent with the shop change", () => {
    const start = stocked(30, 30);
    const outcome = runNightService(atService(), start, simulation(), { seed: "x", menuRevision: 1 });
    expect(outcome.calendar.phase).toBe("result");
    expect(outcome.record).toBeDefined();
    expect(outcome.record!.moneyBefore).toBe(start.money);
    expect(outcome.record!.moneyAfter).toBe(outcome.shop.money);
    expect(outcome.record!.revenue).toBe(outcome.shop.money - start.money);
    expect(outcome.calendar.dayRecords[1]).toBe(outcome.record);
  });

  it("is idempotent: a second run returns the stored record and does not change money or stock again", () => {
    const first = runNightService(atService(), stocked(30, 30), simulation(), { seed: "x", menuRevision: 1 });
    const second = runNightService(first.calendar, first.shop, simulation(), { seed: "x", menuRevision: 1 });
    expect(second.code).toBe("already_applied");
    expect(second.shop).toEqual(first.shop);
    expect(second.record).toEqual(first.record);
  });

  it("completes a zero-customer day and the day can still be closed", () => {
    const sim = emptyMenuSimulation();
    const start = stocked(10, 10, 0);
    expect(sim.planDay({ gameDay: 1, menuRevision: 1, seed: "quiet", state: start }).orders).toEqual([]);
    const outcome = runNightService(atService(), start, sim, { seed: "quiet", menuRevision: 1 });
    expect(outcome.record).toMatchObject({ serviceStatus: "committed", servedCount: 0, revenue: 0, profit: 0 });
    expect(outcome.shop).toMatchObject({ money: start.money, quantities: start.quantities, fame: 0, reputation: 0 });
    const closed = closeDay(outcome.calendar, { transactionId: "end-1", gameDay: 1 });
    expect(closed).toMatchObject({ ok: true, code: "applied", state: { gameDay: 2, phase: "explore" } });
  });

  it("does not run service while work is in progress, leaving states unchanged", () => {
    const locked = acquireWorkLock(atService(), "cooking");
    const start = stocked(30, 30);
    const outcome = runNightService(locked, start, simulation(), { seed: "x", menuRevision: 1 });
    expect(outcome).toMatchObject({ code: "rejected", rejected: "work_in_progress", record: undefined });
    expect(outcome.calendar).toBe(locked);
    expect(outcome.shop).toBe(start);
  });

  it("does not run service outside the service phase", () => {
    const explore = createCalendar(1);
    const outcome = runNightService(explore, stocked(30, 30), simulation(), { seed: "x", menuRevision: 1 });
    expect(outcome).toMatchObject({ code: "rejected", rejected: "wrong_phase" });
    expect(outcome.calendar).toBe(explore);
  });

  it("failure does not block progression: shop is unchanged, a failed record is stored, and the day closes", () => {
    const badShop = { ...stocked(30, 30), money: Number.NaN } as ShopState;
    const outcome = runNightService(atService(), badShop, simulation(), { seed: "x", menuRevision: 1 });
    expect(outcome.shop).toBe(badShop);
    expect(outcome.record).toMatchObject({ serviceStatus: "failed", revenue: 0, stockDelta: {} });
    expect(outcome.record?.reasonCode).toBe("invalid_shop_money");
    expect(outcome.calendar.phase).toBe("result");
    const closed = closeDay(outcome.calendar, { transactionId: "end-1", gameDay: 1 });
    expect(closed.ok).toBe(true);
  });

  it("never drives stock negative when ingredients run out", () => {
    const outcome = runNightService(atService(), stocked(1, 0, 0), simulation(12), { seed: "scarce", menuRevision: 1 });
    expect(outcome.shop.quantities.noodle).toBeGreaterThanOrEqual(0);
    expect(outcome.shop.quantities.broth).toBeGreaterThanOrEqual(0);
    expect(outcome.shop.money).toBeGreaterThanOrEqual(0);
    expect(outcome.record!.servedCount).toBeLessThanOrEqual(1);
    expect(outcome.record!.unservedCount).toBeGreaterThan(0);
  });
});

describe("multi-day cycle", () => {
  it("runs explore -> research -> service -> result -> close for several days without soft-locking", () => {
    let calendar = createCalendar(1);
    let shop = stocked(40, 40, 500);
    const moneyHistory: number[] = [shop.money];

    for (let day = 1; day <= 3; day++) {
      const sim = day === 2 ? emptyMenuSimulation() : simulation();
      const toResearch = advancePhase(calendar, { requestId: `d${day}a`, gameDay: day, expected: "explore" });
      if (!toResearch.ok) throw new Error(`explore failed day ${day}`);
      const toService = advancePhase(toResearch.state, { requestId: `d${day}b`, gameDay: day, expected: "research" });
      if (!toService.ok) throw new Error(`research failed day ${day}`);
      const night = runNightService(toService.state, shop, sim, { seed: `seed-${day}`, menuRevision: 1 });
      expect(night.code).toBe("applied");
      calendar = night.calendar;
      shop = night.shop;
      const closed = closeDay(calendar, { transactionId: `end-${day}`, gameDay: day });
      if (!closed.ok) throw new Error(`close failed day ${day}`);
      calendar = closed.state;
      moneyHistory.push(shop.money);
      expect(shop.quantities.noodle).toBeGreaterThanOrEqual(0);
      expect(shop.quantities.broth).toBeGreaterThanOrEqual(0);
    }

    expect(calendar.gameDay).toBe(4);
    expect(calendar.phase).toBe("explore");
    expect(moneyHistory).toEqual([...moneyHistory].sort((a, b) => a - b));
  });
});
