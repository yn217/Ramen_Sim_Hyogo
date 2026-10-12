import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { GameSession } from "../../src/core/application/game-session.js";
import type { GameCommand } from "../../src/core/state/commands.js";
import type { GameState, CommandResult } from "../../src/core/state/types.js";
import { DEFAULT_CUSTOMER_RULES, type CustomerArchetype, type MenuItem } from "../../src/systems/economy/customer-service.js";
import { ShopSimulation } from "../../src/systems/economy/shop-simulation.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import { ShopScreenController, type ShopScreenDeps } from "../../src/ui/screens/shop-screens.js";
import { DayResultScreen } from "../../src/ui/shop/DayResultScreen.js";
import { ShopScreen } from "../../src/ui/shop/ShopScreen.js";
import { SHOP_DICTIONARIES, findMissingKeys, lookupText, type UiLocale } from "../../src/ui/shop/use-translate.js";

const score = (total: number): TasteScore => ({ total, umami: 7, salt: 4, aroma: 6, texture: 6, diagnostics: [] });
const archetypes: CustomerArchetype[] = [
  { id: "local", nameKey: "customer.local", weights: { umami: 1 }, priceSensitivity: 0.5, regionPreferences: [] },
];
const menu: MenuItem[] = [{ recipeId: "shoyu", price: 800, score: score(80), requirements: { noodle: 1, broth: 1 } }];
const catalog = { offers: {}, ingredients: {}, techniques: {} };

const simulation = (items: MenuItem[] = menu): ShopSimulation => new ShopSimulation({
  menu: items,
  archetypes,
  ingredientUnitCosts: { noodle: 100, broth: 150 },
  customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 6 },
});

const freshGame = (): GameState => {
  const game = createNewGame(catalog, 1000);
  return { ...game, inventory: { ...game.inventory, quantities: { noodle: 10, broth: 10 } } };
};

const advance = (session: GameSession, transactionId: string, from: "explore" | "research", to: "research" | "service"): CommandResult =>
  session.dispatch({ type: "ADVANCE_PHASE", transactionId, from, to });

const serviceSession = (sim = simulation()): GameSession => {
  const session = new GameSession(freshGame(), new MemorySavePort(), undefined, undefined, undefined, sim);
  advance(session, "phase-1", "explore", "research");
  advance(session, "phase-2", "research", "service");
  return session;
};

const controllerFor = (session: GameSession, sim: ShopSimulation, items: MenuItem[] = menu): ShopScreenController =>
  new ShopScreenController({
    readState: () => session.snapshot,
    dispatch: (command: GameCommand) => session.dispatch(command),
    menu: items,
    simulation: sim,
  });

const dict = (locale: UiLocale) => SHOP_DICTIONARIES[locale];
const LOCALES: readonly UiLocale[] = ["ja", "en"];

/** Full button markup for the button whose text is exactly `label`, or null. */
function buttonFor(html: string, label: string): string | null {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`<button[^>]*>${escaped}</button>`).exec(html);
  return match ? match[0] : null;
}

const shopHtml = (locale: UiLocale, state: GameState, controller: ShopScreenController): string =>
  renderToString(<ShopScreen locale={locale} state={state} controller={controller} onResult={() => {}} />);
const resultHtml = (locale: UiLocale, state: GameState, controller: ShopScreenController): string =>
  renderToString(<DayResultScreen locale={locale} state={state} controller={controller} onResult={() => {}} />);

/** Closed-day record with defaults; used to cover failed, zero-customer and null-before days. */
const record = (overrides: Record<string, unknown>): Record<string, unknown> => ({
  gameDay: 1,
  serviceStatus: "committed",
  closeTransactionId: "close",
  servedCount: 0,
  unservedCount: 0,
  revenue: 0,
  costOfGoods: 0,
  profit: 0,
  fameBefore: 0,
  fameAfter: 0,
  reputationBefore: null,
  reputationAfter: 0,
  reputationDelta: 0,
  stockDelta: {},
  feedbackKeys: [],
  ...overrides,
});

type DayRecords = NonNullable<GameState["shopOperations"]>["dayRecords"];
const withDayRecords = (state: GameState, records: Record<number, Record<string, unknown>>): GameState => ({
  ...state,
  shopOperations: { fame: 0, reputation: 0, serviceDays: {}, ...state.shopOperations, dayRecords: records as unknown as DayRecords } as unknown as NonNullable<GameState["shopOperations"]>,
});

/** Collects string values under properties named *Key, *Keys or key (localization key holders). */
function collectKeys(value: unknown, out: Set<string>, prop = ""): void {
  if (typeof value === "string") {
    if (/Keys?$/.test(prop) || prop === "key") out.add(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, out, prop);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [name, child] of Object.entries(value)) collectKeys(child, out, name);
  }
}

describe("ShopScreen (SSR)", () => {
  it("renders the shop in ja and en with the forecast labelled as a prediction", () => {
    const session = serviceSession();
    const controller = controllerFor(session, simulation());
    for (const locale of LOCALES) {
      const html = shopHtml(locale, session.snapshot, controller);
      expect(html).toContain(dict(locale)["shop.title"]);
      expect(html).toContain(dict(locale)["shop.forecast.predicted"]);
      expect(html).toContain(dict(locale)["shop.action.startService"]);
      expect(html).toContain(dict(locale)["shop.action.goToResult"]);
      expect(html).toContain(dict(locale)["shop.menu.price"]);
      expect(html).toContain('aria-labelledby="shop-screen-title"');
    }
  });

  it("keeps start enabled when a forecast exists and the phase is service", () => {
    const session = serviceSession();
    const html = shopHtml("ja", session.snapshot, controllerFor(session, simulation()));
    const start = buttonFor(html, "営業開始");
    expect(start).not.toBeNull();
    expect(start).not.toContain("disabled");
  });

  it("disables start with the menu reason when the menu is empty", () => {
    const session = serviceSession();
    const controller = controllerFor(session, simulation([]), []);
    for (const locale of LOCALES) {
      const html = shopHtml(locale, session.snapshot, controller);
      expect(buttonFor(html, dict(locale)["shop.action.startService"]!)).toContain("disabled");
      expect(html).toContain(dict(locale)["shop.start.disabled.noMenu"]);
      expect(html).toContain(dict(locale)["shop.menu.empty"]);
    }
  });

  it("disables start with the forecast reason when planning fails", () => {
    const session = serviceSession();
    const base = simulation();
    const failing: ShopScreenDeps["simulation"] = {
      menuLines: () => base.menuLines(),
      planDay: () => { throw new Error("planning failed"); },
    };
    const controller = new ShopScreenController({
      readState: () => session.snapshot,
      dispatch: () => ({ ok: false, code: "rejected" }) as unknown as CommandResult,
      menu,
      simulation: failing,
    });
    const html = shopHtml("en", session.snapshot, controller);
    expect(buttonFor(html, dict("en")["shop.action.startService"]!)).toContain("disabled");
    expect(html).toContain(dict("en")["shop.start.disabled.noForecast"]);
    expect(html).toContain(dict("en")["shop.forecast.unavailable"]);
  });

  it("disables both actions with the wrong-phase reason before the service phase", () => {
    const sim = simulation();
    const session = new GameSession(freshGame(), new MemorySavePort(), undefined, undefined, undefined, sim);
    advance(session, "phase-1", "explore", "research");
    const html = shopHtml("ja", session.snapshot, controllerFor(session, sim));
    expect(buttonFor(html, "営業開始")).toContain("disabled");
    expect(buttonFor(html, "結果を見る")).toContain("disabled");
    expect(html).toContain(dict("ja")["screen.reason.wrongPhase"]);
    expect(buttonFor(html, "戻る")).not.toContain("disabled");
  });
});

describe("DayResultScreen (SSR)", () => {
  it("shows the empty state when no day has closed", () => {
    const session = serviceSession();
    const controller = controllerFor(session, simulation());
    for (const locale of LOCALES) {
      const html = resultHtml(locale, freshGame(), controller);
      expect(html).toContain(dict(locale)["result.empty"]);
      expect(buttonFor(html, dict(locale)["result.action.endDay"]!)).not.toContain("disabled");
    }
  });

  it("renders committed, failed, zero-customer and null-before-reputation days in ja and en", () => {
    const session = serviceSession();
    const controller = controllerFor(session, simulation());
    const state = withDayRecords(freshGame(), {
      1: record({ gameDay: 1, servedCount: 3, revenue: 2400, costOfGoods: 900, profit: 1500, fameBefore: 0, fameAfter: 1, reputationAfter: 0, stockDelta: { noodle: -3 }, feedbackKeys: ["customer.feedback.local.love", "customer.feedback.local.love"] }),
      2: record({ gameDay: 2, serviceStatus: "failed", failureCode: "insufficient_stock" }),
      3: record({ gameDay: 3, serviceStatus: "none", reputationBefore: 4, reputationAfter: 5, reputationDelta: 1 }),
    });
    for (const locale of LOCALES) {
      const html = resultHtml(locale, state, controller);
      const d = dict(locale);
      expect(html).toContain(d["result.status.committed"]);
      expect(html).toContain(d["result.status.failed"]);
      expect(html).toContain(d["result.failed.insufficient_stock"]);
      expect(html).toContain(d["result.status.none"]);
      expect(html).toContain(d["result.reaction.noCustomers"]);
      expect(html).toContain(d["customer.feedback.local.love"]!.replace(/'/g, "&#x27;"));
    }
    const ja = resultHtml("ja", state, controller);
    expect(ja).toContain("現在 0（0）");
    expect(ja).toContain("4 → 5（+1）");
    expect(ja).toContain("1,500円");
    const en = resultHtml("en", state, controller);
    expect(en).toContain("Now 0 (0)");
    expect(en).toContain("4 → 5 (+1)");
  });

  it("disables the end-day button outside the result phase with the wrong-phase reason", () => {
    const session = serviceSession();
    const controller = controllerFor(session, simulation());
    const html = resultHtml("ja", session.snapshot, controller);
    expect(buttonFor(html, "一日を終える")).toContain("disabled");
    expect(html).toContain(dict("ja")["screen.reason.wrongPhase"]);
  });
});

describe("localization coverage", () => {
  it("resolves every key the shop and result views emit, except data-id name keys", () => {
    const session = serviceSession();
    const controller = controllerFor(session, simulation());
    const records = withDayRecords(freshGame(), {
      1: record({ gameDay: 1, servedCount: 2, unservedCount: 1, revenue: 1600, costOfGoods: 600, profit: 1000, feedbackKeys: ["customer.feedback.local.poor"] }),
      2: record({ gameDay: 2, serviceStatus: "failed", failureCode: "service_unavailable" }),
      3: record({ gameDay: 3, serviceStatus: "failed" }),
      4: record({ gameDay: 4, serviceStatus: "none" }),
    });
    const emitted = new Set<string>();
    for (const state of [freshGame(), session.snapshot, records]) {
      collectKeys(controller.getView("shop", state), emitted);
      collectKeys(controller.getView("result", state), emitted);
    }
    for (const key of [
      "screen.reason.wrongPhase", "screen.error.commandRejected", "screen.error.commandFailed", "screen.error.staleResponse",
      "screen.error.unknownAction", "screen.error.actionNotInScene", "screen.error.invalidPayload", "screen.error.unknownScene",
      "result.failed.unknown", "result.failed.service_unavailable", "result.failed.insufficient_stock",
    ]) {
      emitted.add(key);
    }
    expect(emitted.size).toBeGreaterThan(20);

    // Recipe and ingredient display names are data ids. The repository has no name data for them yet,
    // so they are the only keys allowed to be missing. Everything else must resolve.
    const isDataNameKey = (key: string) => /^(recipe|ingredient)\.[^.]+\.name$/.test(key);
    for (const locale of LOCALES) {
      const missing = findMissingKeys(locale, emitted);
      expect(missing.filter((key) => !isDataNameKey(key))).toEqual([]);
    }
  });

  it("defines the same key set in both locales for the shop dictionaries", () => {
    expect(Object.keys(SHOP_DICTIONARIES.en).sort()).toEqual(Object.keys(SHOP_DICTIONARIES.ja).sort());
    expect(lookupText("ja", "shop.action.startService")).toBe("営業開始");
  });
});
