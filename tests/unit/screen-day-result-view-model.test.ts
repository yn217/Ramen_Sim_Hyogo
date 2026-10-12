import { describe, expect, it } from "vitest";
import type { ShopDaySummary } from "../../src/core/state/shop-operations.js";
import type { GameState } from "../../src/core/state/types.js";
import type { ServiceDayResult } from "../../src/systems/economy/customer-service.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import {
  DAY_RESULT_VIEW_MODEL_KEYS,
  DAY_RESULT_VIEW_MODEL_KEY_PATTERNS,
  buildDayResultViewModel,
} from "../../src/ui/screens/day-result-view-model.js";

const committedSummary = (gameDay: number, overrides: Partial<ShopDaySummary> = {}): ShopDaySummary => ({
  gameDay,
  serviceStatus: "committed",
  salesTransactionId: `service:${gameDay}:0:s`,
  closeTransactionId: `close:${gameDay}`,
  servedCount: 3,
  unservedCount: 1,
  revenue: 2400,
  costOfGoods: 450,
  profit: 1950,
  fameBefore: 2,
  fameAfter: 5,
  reputationBefore: 10,
  reputationAfter: 14,
  reputationDelta: 4,
  stockDelta: { noodle: -3, broth: -1 },
  feedbackKeys: ["customer.feedback.local.love", "customer.feedback.local.love", "customer.feedback.tourist.meh"],
  ...overrides,
});

const serviceResult = (gameDay: number): ServiceDayResult => ({
  transactionId: `service:${gameDay}:0:s`,
  served: [
    { orderId: `${gameDay}-0`, customerTypeId: "local", recipeId: "shoyu", quantity: 2 },
    { orderId: `${gameDay}-1`, customerTypeId: "tourist", recipeId: "miso", quantity: 1 },
  ],
  unserved: [{ orderId: `${gameDay}-2`, customerTypeId: "local", recipeId: "shoyu", quantity: 1 }],
  revenue: 2400,
  ingredientConsumed: { noodle: 3, broth: 1 },
  feedback: [],
  fameDelta: 3,
  reputationDelta: 4,
});

const stateWith = (overrides: Partial<NonNullable<GameState["shopOperations"]>> = {}, gameDay = 5): GameState => {
  const game = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 1500);
  return {
    ...game,
    gameDay,
    shopOperations: { fame: 5, reputation: 14, serviceDays: {}, dayRecords: {}, ...overrides },
  };
};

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
  (DAY_RESULT_VIEW_MODEL_KEYS as readonly string[]).includes(key) || DAY_RESULT_VIEW_MODEL_KEY_PATTERNS.some((pattern) => pattern.test(key));

describe("buildDayResultViewModel", () => {
  it("returns the same output for the same input", () => {
    const state = stateWith({ dayRecords: { 4: committedSummary(4) }, serviceDays: { 4: serviceResult(4) } });
    expect(buildDayResultViewModel(state)).toEqual(buildDayResultViewModel(state));
  });

  it("does not mutate the input state", () => {
    const state = stateWith({
      dayRecords: { 4: committedSummary(4), 3: committedSummary(3, { servedCount: 0, unservedCount: 0, serviceStatus: "none" }) },
      serviceDays: { 4: serviceResult(4) },
    });
    const snapshot = structuredClone(state);
    buildDayResultViewModel(state);
    expect(state).toEqual(snapshot);
  });

  it("returns an empty list with the empty key when no day has been closed", () => {
    const vm = buildDayResultViewModel(stateWith());
    expect(vm.days).toEqual([]);
    expect(vm.emptyKey).toBe("result.empty");
    expect(vm.currentGameDay).toBe(5);
  });

  it("lists closed days ascending and includes zero-customer days", () => {
    const state = stateWith({
      dayRecords: {
        4: committedSummary(4),
        2: committedSummary(2, {
          serviceStatus: "none",
          servedCount: 0,
          unservedCount: 0,
          revenue: 0,
          costOfGoods: 0,
          profit: 0,
          fameBefore: 5,
          fameAfter: 5,
          reputationBefore: 14,
          reputationAfter: 14,
          reputationDelta: 0,
          stockDelta: {},
          feedbackKeys: [],
        }),
      },
    });
    const vm = buildDayResultViewModel(state);
    expect(vm.days.map((day) => day.gameDay)).toEqual([2, 4]);
    const empty = vm.days[0]!;
    // A closed day with no service says so; it is not described as "no customers came".
    expect(empty).toMatchObject({ status: "none", statusKey: "result.status.none", noCustomers: true, reactionNoticeKey: "result.reaction.noService", servedCount: 0, unservedCount: 0 });
    expect(empty.failureReasonKey).toBeNull();
    expect(empty.soldRecipes).toEqual([]);
    expect(empty.customerReactions).toEqual([]);
    expect(vm.days[1]!.noCustomers).toBe(false);
    expect(vm.days[1]!.reactionNoticeKey).toBeNull();
  });

  it("shows fame and reputation before and after, with delta", () => {
    const vm = buildDayResultViewModel(stateWith({ dayRecords: { 4: committedSummary(4) } }));
    const row = vm.days[0]!;
    expect(row.fame).toEqual({ before: 2, after: 5, delta: 3 });
    expect(row.reputation).toEqual({ before: 10, after: 14, delta: 4, showBefore: true });
  });

  it("omits the reputation before value when the prior value is unknown (null)", () => {
    const vm = buildDayResultViewModel(
      stateWith({ dayRecords: { 4: committedSummary(4, { reputationBefore: null, reputationAfter: 0, reputationDelta: -6 }) } }),
    );
    const row = vm.days[0]!;
    expect(row.reputation).toEqual({ before: null, after: 0, delta: -6, showBefore: false });
  });

  it("reports a failed day with a known failure reason key", () => {
    const failed = { ...committedSummary(4), serviceStatus: "failed", failureCode: "insufficient_stock" } as unknown as ShopDaySummary;
    const vm = buildDayResultViewModel(stateWith({ dayRecords: { 4: failed } }));
    expect(vm.days[0]).toMatchObject({ status: "failed", statusKey: "result.status.failed", failureReasonKey: "result.failed.insufficient_stock" });
  });

  it("maps an unknown failure code to the generic failure key", () => {
    const failed = { ...committedSummary(4), serviceStatus: "failed", failureCode: "something_else" } as unknown as ShopDaySummary;
    const noCode = { ...committedSummary(3), serviceStatus: "failed" } as unknown as ShopDaySummary;
    const vm = buildDayResultViewModel(stateWith({ dayRecords: { 3: noCode, 4: failed } }));
    expect(vm.days[0]!.failureReasonKey).toBe("result.failed.unknown");
    expect(vm.days[1]!.failureReasonKey).toBe("result.failed.unknown");
  });

  it("lists sold recipes from the service result and groups reactions by text key", () => {
    const vm = buildDayResultViewModel(stateWith({ dayRecords: { 4: committedSummary(4) }, serviceDays: { 4: serviceResult(4) } }));
    const row = vm.days[0]!;
    expect(row.soldRecipes).toEqual([
      { recipeId: "miso", nameKey: "recipe.miso.name", quantity: 1 },
      { recipeId: "shoyu", nameKey: "recipe.shoyu.name", quantity: 2 },
    ]);
    expect(row.customerReactions).toEqual([
      { textKey: "customer.feedback.local.love", archetypeId: "local", archetypeNameKey: "customer.archetype.local.name", band: "love", count: 2 },
      { textKey: "customer.feedback.tourist.meh", archetypeId: "tourist", archetypeNameKey: "customer.archetype.tourist.name", band: "meh", count: 1 },
    ]);
  });

  it("reports stock consumption as non-positive deltas with ingredient name keys", () => {
    const row = buildDayResultViewModel(stateWith({ dayRecords: { 4: committedSummary(4) } })).days[0]!;
    expect(row.stockDelta).toEqual([
      { ingredientId: "broth", nameKey: "ingredient.broth.name", delta: -1 },
      { ingredientId: "noodle", nameKey: "ingredient.noodle.name", delta: -3 },
    ]);
  });

  it("takes money only from the day record figures and never exposes a second money field", () => {
    const state = stateWith({ dayRecords: { 4: committedSummary(4) } });
    const vm = buildDayResultViewModel({ ...state, inventory: { ...state.inventory, money: 9999 } });
    const row = vm.days[0]!;
    expect(row.revenue).toBe(2400);
    expect(row.profit).toBe(1950);
    expect(Object.keys(vm)).not.toContain("money");
    expect(Object.keys(row)).not.toContain("money");
  });

  it("emits only localization keys from the declared list or patterns", () => {
    const failed = { ...committedSummary(3), serviceStatus: "failed", failureCode: "service_unavailable" } as unknown as ShopDaySummary;
    const vm = buildDayResultViewModel(
      stateWith({
        dayRecords: {
          3: failed,
          4: committedSummary(4),
          2: committedSummary(2, { serviceStatus: "none", servedCount: 0, unservedCount: 0, feedbackKeys: [] }),
        },
        serviceDays: { 4: serviceResult(4) },
      }),
    );
    const keys = collectKeys(vm);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(isKnownKey(key), key).toBe(true);
  });
});

describe("buildDayResultViewModel pending-close rows", () => {
  it("shows the current day's service result before CLOSE_DAY, with cost and profit left null", () => {
    const vm = buildDayResultViewModel(stateWith({ serviceDays: { 5: serviceResult(5) } }, 5));
    expect(vm.emptyKey).toBeNull();
    expect(vm.days).toHaveLength(1);
    expect(vm.days[0]).toMatchObject({
      gameDay: 5,
      status: "pending-close",
      statusKey: "result.status.pendingClose",
      failureReasonKey: null,
      servedCount: 3,
      unservedCount: 1,
      revenue: 2400,
      costOfGoods: null,
      profit: null,
      pendingNoticeKey: "result.pending.profitAfterClose",
    });
    // Fame after is the current value; before is recovered from the domain delta.
    expect(vm.days[0]!.fame).toEqual({ before: 2, after: 5, delta: 3 });
    // Reputation before is not used; only the change and the current value are shown.
    expect(vm.days[0]!.reputation).toEqual({ before: null, after: 14, delta: 4, showBefore: false });
    expect(vm.days[0]!.soldRecipes).toEqual([
      { recipeId: "miso", nameKey: "recipe.miso.name", quantity: 1 },
      { recipeId: "shoyu", nameKey: "recipe.shoyu.name", quantity: 2 },
    ]);
    expect(vm.days[0]!.stockDelta).toEqual([
      { ingredientId: "broth", nameKey: "ingredient.broth.name", delta: -1 },
      { ingredientId: "noodle", nameKey: "ingredient.noodle.name", delta: -3 },
    ]);
  });

  it("does not duplicate a closed day: a day with a record never gets a pending row", () => {
    const vm = buildDayResultViewModel(
      stateWith({ dayRecords: { 4: committedSummary(4) }, serviceDays: { 4: serviceResult(4), 5: serviceResult(5) } }, 5),
    );
    expect(vm.days.map((day) => [day.gameDay, day.status])).toEqual([
      [4, "committed"],
      [5, "pending-close"],
    ]);
  });

  it("keeps only the confirmed row after CLOSE_DAY moves the game to the next day", () => {
    const closedState = stateWith(
      { dayRecords: { 5: committedSummary(5) }, serviceDays: { 5: serviceResult(5) }, phase: "explore" },
      6,
    );
    const vm = buildDayResultViewModel(closedState);
    expect(vm.days.map((day) => [day.gameDay, day.status])).toEqual([[5, "committed"]]);
    expect(vm.days[0]).toMatchObject({ costOfGoods: 450, profit: 1950, pendingNoticeKey: null });
  });

  it("shows a no-service pending row only in the result phase", () => {
    const inResult = buildDayResultViewModel(stateWith({ phase: "result" }, 5));
    expect(inResult.emptyKey).toBeNull();
    expect(inResult.days).toHaveLength(1);
    expect(inResult.days[0]).toMatchObject({
      gameDay: 5,
      status: "pending-close",
      statusKey: "result.status.pendingCloseNone",
      noCustomers: true,
      servedCount: 0,
      revenue: 0,
      costOfGoods: 0,
      profit: 0,
      pendingNoticeKey: null,
    });
    expect(inResult.days[0]!.reputation).toEqual({ before: 14, after: 14, delta: 0, showBefore: true });

    expect(buildDayResultViewModel(stateWith({}, 5))).toMatchObject({ days: [], emptyKey: "result.empty" });
    expect(buildDayResultViewModel(stateWith({ phase: "service" }, 5)).days).toEqual([]);
  });

  it("does not show service results of older days that have no record as pending", () => {
    const vm = buildDayResultViewModel(stateWith({ serviceDays: { 3: serviceResult(3) } }, 5));
    expect(vm.days).toEqual([]);
    expect(vm.emptyKey).toBe("result.empty");
  });

  it("is deterministic and does not mutate the input for pending rows", () => {
    const state = stateWith({ serviceDays: { 5: serviceResult(5) }, phase: "result" }, 5);
    const snapshot = structuredClone(state);
    const first = buildDayResultViewModel(state);
    expect(buildDayResultViewModel(state)).toEqual(first);
    expect(state).toEqual(snapshot);
  });

  it("emits only declared localization keys for pending rows", () => {
    const vm = buildDayResultViewModel(stateWith({ serviceDays: { 5: serviceResult(5) } }, 5));
    const keys = collectKeys(vm);
    expect(keys).toContain("result.status.pendingClose");
    expect(keys).toContain("result.pending.profitAfterClose");
    for (const key of keys) expect(isKnownKey(key), key).toBe(true);
  });
});

describe("buildDayResultViewModel customer reactions", () => {
  const withFeedback = (feedback: ServiceDayResult["feedback"]) => ({ ...serviceResult(5), feedback });

  it("groups same-archetype same-reaction entries into one counted line", () => {
    const state = stateWith({ serviceDays: { 5: withFeedback([
      { orderId: "5-0", textKey: "customer.feedback.local.good", reputationDelta: 1 },
      { orderId: "5-0", textKey: "customer.feedback.local.good", reputationDelta: 1 },
      { orderId: "5-1", textKey: "customer.feedback.tourist.good", reputationDelta: 1 },
    ]) } });
    const reactions = buildDayResultViewModel(state).days[0]!.customerReactions;
    expect(reactions.map((r) => [r.archetypeId, r.band, r.count])).toEqual([["local", "good", 2], ["tourist", "good", 1]]);
  });

  it("resolves the archetype of a pending row from the matching served order", () => {
    const state = stateWith({ serviceDays: { 5: withFeedback([{ orderId: "5-1", textKey: "customer.feedback.tourist.meh", reputationDelta: 0 }]) } });
    const [reaction] = buildDayResultViewModel(state).days[0]!.customerReactions;
    expect(reaction).toMatchObject({ archetypeId: "tourist", archetypeNameKey: "customer.archetype.tourist.name" });
  });

  it("falls back to no archetype instead of crashing on unmatched orders and unexpected key shapes", () => {
    const state = stateWith({ serviceDays: { 5: withFeedback([{ orderId: "missing", textKey: "weird", reputationDelta: 0 }]) } });
    const build = () => buildDayResultViewModel(state).days[0]!.customerReactions;
    expect(build).not.toThrow();
    expect(build()[0]).toMatchObject({ archetypeId: null, archetypeNameKey: null });
  });
});
