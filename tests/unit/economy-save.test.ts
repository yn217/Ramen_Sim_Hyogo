import { describe, expect, it } from "vitest";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import {
  DEFAULT_CUSTOMER_RULES,
  createShopState,
  type CustomerArchetype,
  type MenuItem,
  type ShopState,
} from "../../src/systems/economy/customer-service.js";
import { DEFAULT_PRICING_RULES, ShopSimulation } from "../../src/systems/economy/shop-simulation.js";
import { runNightService } from "../../src/systems/day/day-cycle.js";
import { advancePhase, createCalendar, type CalendarState } from "../../src/systems/day/game-calendar.js";
import { commitReward, emptyRewardLedger, type RewardLedger } from "../../src/systems/minigames/domain.js";
import {
  ECONOMY_SAVE_SCHEMA_VERSION,
  MemoryEconomySavePort,
  decodeEconomySave,
  economyRulesVersion,
  loadEconomyDayState,
  saveEconomyDayState,
  type EconomyDayState,
  type EconomySaveExpectation,
  type EconomySavePort,
  type PersistedShopState,
} from "../../src/systems/save/economy-save.js";

const EXPECT: EconomySaveExpectation = {
  contentVersion: "phase-1",
  rulesVersion: economyRulesVersion(DEFAULT_CUSTOMER_RULES, DEFAULT_PRICING_RULES),
};
const NOW = new Date("2026-10-12T00:00:00.000Z");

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

const simulation = () =>
  new ShopSimulation({
    menu,
    archetypes,
    ingredientUnitCosts: { noodle: 100, broth: 150 },
    customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 6 },
  });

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

/** A real committed service night, produced by the domain path under test. */
function committedNight() {
  const sim = simulation();
  const outcome = runNightService(atService(1), stocked(50, 50), sim, { seed: "s1", menuRevision: 1 });
  expect(outcome.code).toBe("applied");
  expect(outcome.record?.serviceStatus).toBe("committed");
  return { sim, calendar: outcome.calendar, shop: outcome.shop };
}

/** Money-free projection of a shop: the part the economy slot is allowed to own. */
const persistedOf = (shop: ShopState): PersistedShopState => ({
  quantities: shop.quantities,
  fame: shop.fame,
  reputation: shop.reputation,
  serviceDays: shop.serviceDays,
});

const stateOf = (
  shop: ShopState,
  calendar: CalendarState,
  rewards: RewardLedger = emptyRewardLedger(),
  audio = { bgm: 0.5, sfx: 0.25 },
): EconomyDayState => ({ shop: persistedOf(shop), calendar, rewards, audio });

const rewardPolicy = () => [{ kind: "coin", amount: 100 }];

describe("economy save: money is not persisted", () => {
  it("writes schema 2 with no money field in the shop", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const record = JSON.parse(port.read("slot")!);
    expect(record.schemaVersion).toBe(ECONOMY_SAVE_SCHEMA_VERSION);
    expect(ECONOMY_SAVE_SCHEMA_VERSION).toBe(2);
    expect(record.state.shop).not.toHaveProperty("money");
  });

  it("ignores money on the caller's object: changing it does not change the slot", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", { ...stateOf(shop, calendar), shop: { ...shop, money: 1 } } as EconomyDayState, EXPECT, NOW);
    const first = port.read("slot");
    saveEconomyDayState(port, "slot", { ...stateOf(shop, calendar), shop: { ...shop, money: 999999 } } as EconomyDayState, EXPECT, NOW);
    expect(port.read("slot")).toBe(first);
  });

  it("takes money from the caller on load and reports it as the shop money", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const loaded = loadEconomyDayState(port, "slot", EXPECT, 4321)!;
    expect(loaded.shop.money).toBe(4321);
  });
});

describe("economy save: round trip", () => {
  it("restores the same state after JSON round trip of a committed night", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money);
    expect(loaded).toEqual({ ...stateOf(shop, calendar), shop });
  });

  it("restores numeric day keys after they were stringified by JSON", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const text = port.read("slot")!;
    expect(text).toContain('"serviceDays":{"1":');
    expect(text).toContain('"dayRecords":{"1":');
    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money)!;
    expect(loaded.shop.serviceDays[1]?.transactionId).toBe(shop.serviceDays[1]?.transactionId);
    expect(loaded.calendar.dayRecords[1]?.serviceStatus).toBe("committed");
  });

  it("returns undefined for an empty slot", () => {
    expect(loadEconomyDayState(new MemoryEconomySavePort(), "none", EXPECT, 0)).toBeUndefined();
  });

  it("does not persist calendar work locks", () => {
    const { calendar, shop } = committedNight();
    const locked = { ...calendar, workLocks: ["cooking-session"] };
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, locked), EXPECT, NOW);
    expect(loadEconomyDayState(port, "slot", EXPECT, shop.money)!.calendar.workLocks).toEqual([]);
  });
});

describe("economy save: idempotency after load", () => {
  it.each(["", " \t "])("rejects blank phase request IDs before they enter the save", (requestId) => {
    const start = createCalendar();
    const rejected = advancePhase(start, { requestId, gameDay: 1, expected: "explore" });

    expect(rejected).toEqual({ ok: false, state: start, reason: "invalid_request_id" });
    expect(rejected.state).toBe(start);
    const shop = stocked(10, 10);
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, rejected.state), EXPECT, NOW);
    expect(loadEconomyDayState(port, "slot", EXPECT, shop.money)?.calendar).toEqual(start);
  });

  it("preserves earlier phase request IDs so a delayed retry stays idempotent after load", () => {
    const start = createCalendar();
    const first = advancePhase(start, { requestId: "explore-request", gameDay: 1, expected: "explore" });
    if (!first.ok) throw new Error("setup");
    const second = advancePhase(first.state, { requestId: "research-request", gameDay: 1, expected: "research" });
    if (!second.ok) throw new Error("setup");

    const shop = stocked(10, 10);
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, second.state), EXPECT, NOW);
    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money)!;
    const replay = advancePhase(loaded.calendar, { requestId: "explore-request", gameDay: 1, expected: "explore" });

    expect(replay).toEqual({ ok: true, state: loaded.calendar, code: "already_applied" });
  });

  it("returns already_applied for the same service night after load", () => {
    const { sim, calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money)!;

    const again = runNightService(loaded.calendar, loaded.shop, sim, { seed: "s1", menuRevision: 1 });
    expect(again.code).toBe("already_applied");
    expect(again.shop).toEqual(loaded.shop);
    expect(again.shop.money).toBe(shop.money);

    const plan = sim.planDay({ gameDay: 1, menuRevision: 1, seed: "s1", state: loaded.shop });
    const direct = sim.commit(loaded.shop, plan);
    expect(direct.code).toBe("already_applied");
    expect(direct.state).toEqual(loaded.shop);
  });

  it("does not grant a minigame reward twice after load", () => {
    const result = { sessionId: "mg-1", gameId: "fishing", completed: true as const, score: 42 };
    const first = commitReward(emptyRewardLedger(), "reward:mg-1", result, "fishing", rewardPolicy);
    if (!first.ok) throw new Error("setup");
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar, first.value.ledger), EXPECT, NOW);
    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money)!;

    const second = commitReward(loaded.rewards, "reward:mg-1", result, "fishing", rewardPolicy);
    expect(second.ok && second.value.status).toBe("already_applied");
    if (second.ok) expect(second.value.ledger).toEqual(loaded.rewards);
  });

  it("migrates saved minigame results without game/context fields without changing their original game", () => {
    const result = { sessionId: "mg-legacy", gameId: "fishing", completed: true as const, score: 42 };
    const ledger = commitReward(emptyRewardLedger(), "reward:mg-legacy", result, "fishing", rewardPolicy);
    if (!ledger.ok) throw new Error("setup");
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar, ledger.value.ledger), EXPECT, NOW);
    const saved = JSON.parse(port.read("slot")!) as { state: { rewards: { records: Record<string, { result: Record<string, unknown> }> } } };
    delete saved.state.rewards.records["reward:mg-legacy"]!.result.gameId;
    port.write("slot", JSON.stringify(saved));

    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money)!;
    expect(loaded.rewards.records["reward:mg-legacy"]?.result).toEqual({
      sessionId: "mg-legacy",
      gameId: "fishing",
      completed: true,
      score: 42,
    });
  });

  it("persists and restores Story acquisition event/ingredient context with the reward transaction", () => {
    const result = {
      sessionId: "mg-story-1",
      gameId: "gather.test",
      context: { eventId: "PRO001", ingredientId: "ingredient.noodles" },
      completed: true as const,
      score: 10,
    };
    const ledger = commitReward(emptyRewardLedger(), "PRO001:gather:mg-story-1", result, "gather.test", rewardPolicy);
    if (!ledger.ok) throw new Error("setup");
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar, ledger.value.ledger), EXPECT, NOW);

    const loaded = loadEconomyDayState(port, "slot", EXPECT, shop.money)!;
    expect(loaded.rewards.records["PRO001:gather:mg-story-1"]?.result).toEqual(result);
  });
});

describe("economy save: version and schema checks", () => {
  it("rejects unknown schema versions", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    port.write("slot", JSON.stringify({ schemaVersion: 99, contentVersion: "phase-1", rulesVersion: EXPECT.rulesVersion, savedAt: NOW.toISOString(), state: stateOf(shop, calendar) }));
    expect(() => loadEconomyDayState(port, "slot", EXPECT, shop.money)).toThrow("save_schema_version_mismatch");
  });

  it("rejects content and rules version mismatches", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    expect(() => loadEconomyDayState(port, "slot", { ...EXPECT, contentVersion: "phase-2" }, shop.money)).toThrow("save_content_version_mismatch");
    expect(() => loadEconomyDayState(port, "slot", { ...EXPECT, rulesVersion: "customer-rules-v2|pricing-rules-v1" }, shop.money)).toThrow("save_rules_version_mismatch");
  });

  it("rejects corrupt JSON and missing save timestamps", () => {
    const port = new MemoryEconomySavePort();
    port.write("corrupt", "{not json");
    expect(() => loadEconomyDayState(port, "corrupt", EXPECT, 0)).toThrow("invalid_save_record");
    port.write("nostamp", JSON.stringify({ schemaVersion: 2, contentVersion: "phase-1", rulesVersion: EXPECT.rulesVersion, savedAt: "yesterday", state: {} }));
    expect(() => loadEconomyDayState(port, "nostamp", EXPECT, 0)).toThrow("invalid_save_timestamp");
  });

  it("requires a slot id and a complete expectation", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    expect(() => saveEconomyDayState(port, "", stateOf(shop, calendar), EXPECT)).toThrow("save_slot_required");
    expect(() => loadEconomyDayState(port, "", EXPECT, 0)).toThrow("save_slot_required");
    expect(() => saveEconomyDayState(port, "   ", stateOf(shop, calendar), EXPECT)).toThrow("save_slot_required");
    expect(() => loadEconomyDayState(port, "\t", EXPECT, 0)).toThrow("save_slot_required");
    expect(() => saveEconomyDayState(port, "slot", stateOf(shop, calendar), { ...EXPECT, rulesVersion: "" })).toThrow("invalid_save_expectation");
  });
});

describe("economy save: invalid data is rejected", () => {
  it("refuses to save negative stock and leaves the slot untouched", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const before = port.read("slot");

    expect(() => saveEconomyDayState(port, "slot", stateOf({ ...shop, quantities: { noodle: -3 } }, calendar), EXPECT)).toThrow("invalid_stock_quantity");
    expect(port.read("slot")).toBe(before);
  });

  it("rejects a negative, fractional, or unsafe inventory money passed on load", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    expect(() => loadEconomyDayState(port, "slot", EXPECT, -1)).toThrow("invalid_shop_money");
    expect(() => loadEconomyDayState(port, "slot", EXPECT, 1.5)).toThrow("invalid_shop_money");
    expect(() => loadEconomyDayState(port, "slot", EXPECT, Number.MAX_SAFE_INTEGER + 2)).toThrow("invalid_shop_money");
  });

  it("rejects tampered text with negative stock on load", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const record = JSON.parse(port.read("slot")!);

    record.state.shop.quantities = { noodle: -1 };
    expect(() => decodeEconomySave(JSON.stringify(record), EXPECT, shop.money)).toThrow("invalid_stock_quantity");
  });

  it("rejects a schema 2 record that smuggles in a money field", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const record = JSON.parse(port.read("slot")!);

    record.state.shop.money = shop.money;
    expect(() => decodeEconomySave(JSON.stringify(record), EXPECT, shop.money)).toThrow("invalid_save_record");
  });

  it("rejects non-canonical day keys and broken day/sales links", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const base = JSON.parse(port.read("slot")!);

    const badKey = structuredClone(base);
    badKey.state.shop.serviceDays["01"] = badKey.state.shop.serviceDays["1"];
    expect(() => decodeEconomySave(JSON.stringify(badKey), EXPECT, shop.money)).toThrow("invalid_day_key");

    const badLink = structuredClone(base);
    badLink.state.calendar.dayRecords["1"].salesTransactionId = "service:1:9:other";
    expect(() => decodeEconomySave(JSON.stringify(badLink), EXPECT, shop.money)).toThrow("inconsistent_day_record");

    const badMoney = structuredClone(base);
    badMoney.state.calendar.dayRecords["1"].moneyAfter = badMoney.state.calendar.dayRecords["1"].moneyBefore - 1;
    expect(() => decodeEconomySave(JSON.stringify(badMoney), EXPECT, shop.money)).toThrow("invalid_day_record");
  });

  it("rejects out-of-range audio volumes and malformed reward records", () => {
    const { calendar, shop } = committedNight();
    const port = new MemoryEconomySavePort();
    saveEconomyDayState(port, "slot", stateOf(shop, calendar), EXPECT, NOW);
    const base = JSON.parse(port.read("slot")!);

    const badAudio = structuredClone(base);
    badAudio.state.audio = { bgm: 1.5, sfx: 0 };
    expect(() => decodeEconomySave(JSON.stringify(badAudio), EXPECT, shop.money)).toThrow("invalid_audio_settings");

    const badReward = structuredClone(base);
    badReward.state.rewards = { records: { "reward:x": { transactionId: "other", sessionId: "x", gameId: "g", result: { sessionId: "x", completed: true, score: 1 }, grants: [] } } };
    expect(() => decodeEconomySave(JSON.stringify(badReward), EXPECT, shop.money)).toThrow("invalid_reward_ledger");
  });
});

describe("economy save: atomic write", () => {
  class FailingWritePort extends MemoryEconomySavePort {
    failNextWrite = false;
    override write(slotId: string, text: string): void {
      if (this.failNextWrite) {
        this.failNextWrite = false;
        throw new Error("disk_full");
      }
      super.write(slotId, text);
    }
  }

  it("keeps the previous slot intact when a write fails", () => {
    const { calendar, shop } = committedNight();
    const port = new FailingWritePort();
    const first = stateOf(shop, calendar);
    saveEconomyDayState(port, "slot", first, EXPECT, NOW);
    const before = port.read("slot");

    const next = stateOf({ ...shop, fame: shop.fame + 999 }, calendar);
    port.failNextWrite = true;
    expect(() => saveEconomyDayState(port, "slot", next, EXPECT, NOW)).toThrow("disk_full");
    expect(port.read("slot")).toBe(before);
    expect(loadEconomyDayState(port as EconomySavePort, "slot", EXPECT, shop.money)).toEqual({ ...first, shop: { ...first.shop, money: shop.money } });
  });
});

describe("economy save: legacy migration", () => {
  const legacyText = JSON.stringify({
    schemaVersion: 0,
    savedAt: "2026-10-01T00:00:00.000Z",
    state: {
      shop: { money: 999, quantities: { noodle: 4 } },
      calendar: { gameDay: 2, phase: "explore", closedDays: { "1": "close:1" } },
    },
  });

  it("migrates a schema 0 record with missing fields without rewriting it on load", () => {
    const port = new MemoryEconomySavePort();
    port.write("legacy", legacyText);
    const loaded = loadEconomyDayState(port, "legacy", EXPECT, 300)!;
    expect(loaded.shop).toEqual({ money: 300, quantities: { noodle: 4 }, fame: 0, reputation: 0, serviceDays: {} });
    expect(loaded.calendar.closedDays).toEqual({ 1: "close:1" });
    expect(loaded.calendar.dayRecords).toEqual({});
    expect(loaded.calendar.lastRequestId).toBeNull();
    expect(loaded.rewards).toEqual({ records: {} });
    expect(loaded.audio).toEqual({ bgm: 1, sfx: 1 });
    expect(port.read("legacy")).toBe(legacyText);
  });

  it("discards the money stored in a schema 0 record in favour of inventory money", () => {
    const port = new MemoryEconomySavePort();
    port.write("legacy", legacyText);
    expect(loadEconomyDayState(port, "legacy", EXPECT, 300)!.shop.money).toBe(300);
  });

  it("upgrades to the current schema on the next save and drops money", () => {
    const port = new MemoryEconomySavePort();
    port.write("legacy", legacyText);
    const loaded = loadEconomyDayState(port, "legacy", EXPECT, 300)!;
    saveEconomyDayState(port, "legacy", loaded, EXPECT, NOW);
    const record = JSON.parse(port.read("legacy")!);
    expect(record.schemaVersion).toBe(2);
    expect(record.state.shop).not.toHaveProperty("money");
    expect(loadEconomyDayState(port, "legacy", EXPECT, 300)).toEqual(loaded);
  });

  it("migrates a schema 1 record that stored money: money is discarded and inventory wins", () => {
    const port = new MemoryEconomySavePort();
    port.write(
      "v1",
      JSON.stringify({
        schemaVersion: 1,
        contentVersion: EXPECT.contentVersion,
        rulesVersion: EXPECT.rulesVersion,
        savedAt: NOW.toISOString(),
        state: {
          shop: { money: 777, quantities: { noodle: 2 } },
          calendar: { gameDay: 2, phase: "explore" },
        },
      }),
    );
    const loaded = loadEconomyDayState(port, "v1", EXPECT, 123)!;
    expect(loaded.shop.money).toBe(123);
    expect(loaded.shop.quantities).toEqual({ noodle: 2 });
    saveEconomyDayState(port, "v1", loaded, EXPECT, NOW);
    expect(JSON.parse(port.read("v1")!).state.shop).not.toHaveProperty("money");
  });

  it("rejects a legacy record whose stamped versions differ, or whose stored money is corrupt", () => {
    const port = new MemoryEconomySavePort();
    const mismatched = JSON.parse(legacyText);
    mismatched.contentVersion = "phase-0";
    port.write("mismatch", JSON.stringify(mismatched));
    expect(() => loadEconomyDayState(port, "mismatch", EXPECT, 0)).toThrow("save_content_version_mismatch");

    const corruptMoney = JSON.parse(legacyText);
    corruptMoney.state.shop.money = -5;
    port.write("corruptmoney", JSON.stringify(corruptMoney));
    expect(() => loadEconomyDayState(port, "corruptmoney", EXPECT, 0)).toThrow("invalid_shop_money");
  });
});
