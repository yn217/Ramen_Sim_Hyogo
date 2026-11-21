import { MemorySavePort, loadGame, saveGame } from "../../src/systems/save/save.js";
import { emptyRecipe } from "../../src/systems/cooking/domain.js";
import { createInventory } from "../../src/systems/ingredients/inventory.js";
import type { GameState } from "../../src/core/state/types.js";

const state = (): GameState => ({ schemaVersion: 1, contentVersion: "phase-1", gameDay: 1, inventory: createInventory(100), recipe: emptyRecipe(), recipeRevision: 0, catalog: { offers: {}, ingredients: {}, techniques: {} }, tasting: {}, appliedCommands: {} });

it("round-trips a recipe draft without sharing mutable state", () => {
  const port = new MemorySavePort();
  const original = state();
  saveGame(port, "slot-1", original, new Date("2026-10-12T00:00:00.000Z"));
  original.inventory.money = 1;
  const loaded = loadGame(port, "slot-1", 1)!;
  expect(loaded.inventory.money).toBe(100);
  expect(port.read("slot-1")?.savedAt).toBe("2026-10-12T00:00:00.000Z");
});

it("validates pending optional acquisition IDs and preserves old saves without the field", () => {
  const port = new MemorySavePort();
  saveGame(port, "pending", { ...state(), storyPendingAcquisitionEventIds: ["PRO001", "PRO002"] });
  expect(loadGame(port, "pending", 1)?.storyPendingAcquisitionEventIds).toEqual(["PRO001", "PRO002"]);
  saveGame(port, "legacy-without-pending", state());
  expect(loadGame(port, "legacy-without-pending", 1)).not.toHaveProperty("storyPendingAcquisitionEventIds");

  for (const invalid of [["PRO001", "PRO001"], [" "]] as unknown[]) {
    expect(() => saveGame(port, "invalid-pending", { ...state(), storyPendingAcquisitionEventIds: invalid as string[] })).toThrow("invalid_save_record");
    expect(port.read("invalid-pending")).toBeUndefined();
  }
  const record = port.read("pending")!;
  record.state.storyPendingAcquisitionEventIds = ["PRO001", "PRO001"];
  port.write("corrupt-pending", record);
  expect(() => loadGame(port, "corrupt-pending", 1)).toThrow("invalid_save_record");
});

it("validates persisted tutorial progress on write and load while preserving pending committed facts", () => {
  const port = new MemorySavePort();
  const progress = {
    version: 1,
    completedStepIds: ["prologue"],
    skippedStepIds: [],
    observedFacts: ["command_observed\0ADD_TOPPING"],
  };
  saveGame(port, "tutorial", { ...state(), tutorialProgress: progress }, new Date("2026-10-12T00:00:00.000Z"));
  expect(loadGame(port, "tutorial", 1)?.tutorialProgress).toEqual(progress);

  expect(() => saveGame(port, "invalid-tutorial", { ...state(), tutorialProgress: { ...progress, version: 2 } })).toThrow("invalid_save_record");
  expect(port.read("invalid-tutorial")).toBeUndefined();
  expect(() => saveGame(port, "invalid-quest", { ...state(), trackedQuestId: "  " })).toThrow("invalid_save_record");
  expect(port.read("invalid-quest")).toBeUndefined();

  const record = port.read("tutorial")!;
  record.state.tutorialProgress = { ...progress, completedStepIds: ["prologue", "prologue"] };
  port.write("corrupt-tutorial", record);
  expect(() => loadGame(port, "corrupt-tutorial", 1)).toThrow("invalid_save_record");
});

it("migrates a legacy schema 0 save while preserving transactional game state", () => {
  const port = new MemorySavePort();
  const legacy = state();
  legacy.schemaVersion = 0;
  legacy.appliedCommands = { "old-purchase": { ok: true, code: "applied", transactionId: "old-purchase", events: [] } };
  port.write("legacy", { schemaVersion: 0, contentVersion: legacy.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: legacy });

  const migrated = loadGame(port, "legacy", 1)!;
  expect(migrated.schemaVersion).toBe(1);
  expect(migrated.appliedCommands["old-purchase"]).toEqual(legacy.appliedCommands["old-purchase"]);
  expect(migrated.recipeHistory).toEqual([]);
  expect(migrated.recipeEditorState?.recipe).toEqual(legacy.recipe);
  expect(migrated.storyProgress?.occurrenceHistory).toEqual([]);
  expect(port.read("legacy")?.schemaVersion).toBe(0);
});

it("validates story-kitchen transaction IDs and consumed quantities on save and load", () => {
  const port = new MemorySavePort();
  const valid = { ...state(), storyKitchenApplied: { "story-taste-1": { onion: 2 } } };
  saveGame(port, "story-kitchen", valid);
  expect(loadGame(port, "story-kitchen", 1)?.storyKitchenApplied).toEqual(valid.storyKitchenApplied);

  for (const ledger of [
    { " padded-id ": { onion: 1 } },
    { transaction: { " padded-ingredient ": 1 } },
    { transaction: { onion: 0 } },
    { transaction: { onion: Number.MAX_SAFE_INTEGER + 1 } },
  ]) {
    expect(() => saveGame(port, "story-kitchen", { ...state(), storyKitchenApplied: ledger })).toThrow("invalid_save_record");
    expect(port.read("story-kitchen")?.state.storyKitchenApplied).toEqual(valid.storyKitchenApplied);

    const corrupted = port.read("story-kitchen")!;
    corrupted.state.storyKitchenApplied = ledger;
    port.write("corrupt-story-kitchen", corrupted);
    expect(() => loadGame(port, "corrupt-story-kitchen", 1)).toThrow("invalid_save_record");
  }
});

it("does not create a save when the slot or source schema is invalid", () => {
  const port = new MemorySavePort();
  expect(() => saveGame(port, "", state())).toThrow("save_slot_required");
  expect(() => saveGame(port, "  ", state())).toThrow("save_slot_required");
  expect(() => loadGame(port, "  ", 1)).toThrow("save_slot_required");
  expect(() => saveGame(port, "bad-schema", { ...state(), schemaVersion: 2 })).toThrow("save_schema_version_mismatch");
  expect(port.read("bad-schema")).toBeUndefined();
});

it("rejects incomplete GameState before writing and preserves an existing slot", () => {
  const port = new MemorySavePort();
  saveGame(port, "slot", state());
  const before = port.read("slot");
  const invalidStates = [
    null,
    [],
    { ...state(), catalog: null },
    { ...state(), recipe: null },
    { ...state(), recipe: { style: "ramen" } },
    { ...state(), tasting: null },
    { ...state(), appliedCommands: [] },
    { ...state(), contentVersion: "" },
    { ...state(), contentVersion: "   " },
    { ...state(), gameDay: 0 },
    { ...state(), recipeRevision: -1 },
  ] as unknown[];

  for (const invalid of invalidStates) {
    expect(() => saveGame(port, "slot", invalid as GameState)).toThrow("invalid_save_record");
    expect(port.read("slot")).toEqual(before);
  }
  expect(port.listSlots()).toEqual(["slot"]);
});

it("validates nested tasting and command idempotency state on save and load", () => {
  const port = new MemorySavePort();
  saveGame(port, "slot", state());
  const before = port.read("slot");
  const invalidStates = [
    { ...state(), tasting: { lastScore: null } },
    { ...state(), tasting: { lastRecipeRevision: -1 } },
    { ...state(), tasting: { lastScore: { total: 1, umami: 1, salt: 1, aroma: 1, texture: 1, diagnostics: [null] } } },
    { ...state(), appliedCommands: { broken: null } },
    { ...state(), appliedCommands: { malformed: { ok: true, code: "applied", events: [null] } } },
    { ...state(), appliedCommands: { malformed: { ok: true, code: "applied", events: [], score: { total: "high" } } } },
    { ...state(), commandInputs: { " ": "{}" } },
    { ...state(), commandInputs: { buy: null } },
  ] as unknown[];

  for (const invalid of invalidStates) {
    expect(() => saveGame(port, "slot", invalid as GameState)).toThrow("invalid_save_record");
    expect(port.read("slot")).toEqual(before);
  }

  for (const invalid of invalidStates) {
    port.write("corrupt", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: invalid as GameState });
    expect(() => loadGame(port, "corrupt", 1)).toThrow("invalid_save_record");
  }
});

it("rejects command replay records whose transaction identities disagree while preserving event-less records", () => {
  const port = new MemorySavePort();
  saveGame(port, "slot", state());
  const before = port.read("slot");
  const validEventless = { ok: true as const, code: "applied" as const, transactionId: "tx-a", events: [] as never[] };
  expect(() => saveGame(port, "eventless", { ...state(), appliedCommands: { "tx-a": validEventless } })).not.toThrow();
  expect(loadGame(port, "eventless", 1)?.appliedCommands["tx-a"]).toEqual(validEventless);

  const malformedResults = [
    { "tx-a": { ok: true, code: "applied", transactionId: "tx-b", events: [] } },
    { "tx-a": { ok: true, code: "applied", transactionId: "tx-a", events: [{ type: "RecipeTasted", transactionId: "tx-b", recipeId: "r1", scoreId: "tx-b:score" }] } },
    { "tx-a": { ok: true, code: "applied", transactionId: "tx-a", events: [], receipt: { transactionId: "tx-b", cost: 1, items: [{ id: "ingredient.onion", quantity: 1 }] } } },
  ];

  for (const appliedCommands of malformedResults) {
    expect(() => saveGame(port, "slot", { ...state(), appliedCommands } as unknown as GameState)).toThrow("invalid_save_record");
    expect(port.read("slot")).toEqual(before);
    port.write("corrupt", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: { ...state(), appliedCommands } as unknown as GameState });
    expect(() => loadGame(port, "corrupt", 1)).toThrow("invalid_save_record");
  }
});

it("validates cooking catalog entries on save and load without rejecting empty or valid catalogs", () => {
  const port = new MemorySavePort();
  const validCatalog = {
    offers: {},
    ingredients: { onion: { id: "onion", price: 2, flavor: { umami: 2, salt: 0, aroma: 3, texture: 2 }, compatibleTechniques: ["roast"] } },
    techniques: { roast: { id: "roast", flavorDelta: { aroma: 1 } } },
  };
  saveGame(port, "valid", { ...state(), catalog: validCatalog });
  expect(loadGame(port, "valid", 1)?.catalog).toEqual(validCatalog);
  const before = port.read("valid");
  const invalidCatalogs = [
    { ...validCatalog, ingredients: { broken: null } },
    { ...validCatalog, ingredients: { onion: { ...validCatalog.ingredients.onion, id: "other" } } },
    { ...validCatalog, ingredients: { onion: { ...validCatalog.ingredients.onion, price: Number.NaN } } },
    { ...validCatalog, ingredients: { onion: { ...validCatalog.ingredients.onion, flavor: { ...validCatalog.ingredients.onion.flavor, aroma: "strong" } } } },
    { ...validCatalog, ingredients: { onion: { ...validCatalog.ingredients.onion, compatibleTechniques: [null] } } },
    { ...validCatalog, techniques: { broken: null } },
    { ...validCatalog, techniques: { roast: { ...validCatalog.techniques.roast, flavorDelta: { aroma: "strong" } } } },
    { ...validCatalog, techniques: { roast: { ...validCatalog.techniques.roast, flavorDelta: { unknownAxis: 1 } } } },
  ] as unknown[];

  for (const catalog of invalidCatalogs) {
    expect(() => saveGame(port, "valid", { ...state(), catalog: catalog as GameState["catalog"] })).toThrow("invalid_save_record");
    expect(port.read("valid")).toEqual(before);
    port.write("corrupt", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: { ...state(), catalog: catalog as GameState["catalog"] } });
    expect(() => loadGame(port, "corrupt", 1)).toThrow("invalid_save_record");
  }

  expect(() => saveGame(port, "empty", state())).not.toThrow();
});

it("validates shop service and closed-day ledgers before save and load", () => {
  const validOperations = {
    fame: 3,
    reputation: 4,
    serviceDays: {
      1: {
        transactionId: "service:1:0:s",
        served: [{ orderId: "order-1", customerTypeId: "local", recipeId: "shoyu", quantity: 1 }],
        unserved: [],
        revenue: 800,
        ingredientConsumed: { noodle: 1 },
        feedback: [{ orderId: "order-1", textKey: "feedback.good", reputationDelta: 1 }],
        fameDelta: 1,
        reputationDelta: 1,
      },
    },
    dayRecords: {
      1: {
        gameDay: 1,
        serviceStatus: "committed" as const,
        salesTransactionId: "service:1:0:s",
        closeTransactionId: "close-1",
        servedCount: 1,
        unservedCount: 0,
        revenue: 800,
        costOfGoods: 100,
        profit: 700,
        fameBefore: 2,
        fameAfter: 3,
        reputationBefore: 3,
        reputationAfter: 4,
        reputationDelta: 1,
        stockDelta: { noodle: -1 },
        feedbackKeys: ["feedback.good"],
      },
    },
    phase: "explore" as const,
  };
  const port = new MemorySavePort();
  saveGame(port, "slot", { ...state(), shopOperations: validOperations });
  expect(loadGame(port, "slot", 1)?.shopOperations).toEqual(validOperations);
  const before = port.read("slot");
  const invalidOperations = [
    null,
    { ...validOperations, serviceDays: { 1: null } },
    { ...validOperations, serviceDays: { day: validOperations.serviceDays[1] } },
    { ...validOperations, serviceDays: { 1: { ...validOperations.serviceDays[1], served: [null] } } },
    { ...validOperations, serviceDays: { 1: { ...validOperations.serviceDays[1], ingredientConsumed: { noodle: -1 } } } },
    { ...validOperations, serviceDays: { 1: { ...validOperations.serviceDays[1], feedback: [] } } },
    { ...validOperations, serviceDays: { 1: { ...validOperations.serviceDays[1], feedback: [{ orderId: "other", textKey: "feedback.good", reputationDelta: 1 }] } } },
    { ...validOperations, serviceDays: { 1: { ...validOperations.serviceDays[1], feedback: [{ orderId: "order-1", textKey: "feedback.good", reputationDelta: 2 }] } } },
    { ...validOperations, dayRecords: { 1: { ...validOperations.dayRecords[1], stockDelta: { noodle: 1 } } } },
    { ...validOperations, dayRecords: { 2: validOperations.dayRecords[1] } },
    { ...validOperations, dayRecords: { 1: { ...validOperations.dayRecords[1], serviceStatus: "none", salesTransactionId: undefined } } },
    { ...validOperations, phase: "dinner" },
  ] as unknown[];

  for (const shopOperations of invalidOperations) {
    const invalidState = { ...state(), shopOperations } as unknown as GameState;
    expect(() => saveGame(port, "slot", invalidState)).toThrow("invalid_save_record");
    expect(port.read("slot")).toEqual(before);
    port.write("corrupt", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: invalidState });
    expect(() => loadGame(port, "corrupt", 1)).toThrow("invalid_save_record");
  }

  const noServiceOperations = {
    fame: 3,
    reputation: 4,
    serviceDays: {},
    dayRecords: {
      1: {
        gameDay: 1,
        serviceStatus: "none" as const,
        closeTransactionId: "close-1",
        servedCount: 0,
        unservedCount: 0,
        revenue: 0,
        costOfGoods: 0,
        profit: 0,
        fameBefore: 3,
        fameAfter: 3,
        reputationBefore: 4,
        reputationAfter: 4,
        reputationDelta: 0,
        stockDelta: {},
        feedbackKeys: [],
      },
    },
  };
  saveGame(port, "no-service", { ...state(), shopOperations: noServiceOperations });
  expect(loadGame(port, "no-service", 1)?.shopOperations).toEqual(noServiceOperations);
  const corruptedNoService = {
    ...noServiceOperations,
    dayRecords: { 1: { ...noServiceOperations.dayRecords[1], fameAfter: 4 } },
  };
  expect(() => saveGame(port, "bad-no-service", { ...state(), shopOperations: corruptedNoService })).toThrow("invalid_save_record");
  port.write("bad-no-service-load", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: { ...state(), shopOperations: corruptedNoService } });
  expect(() => loadGame(port, "bad-no-service-load", 1)).toThrow("invalid_save_record");
});

it("validates finite shop stock on save and load while preserving unlimited stock", () => {
  const port = new MemorySavePort();
  const initial = { ...state(), shopStocks: { onion: 3, unlimited: null } };
  saveGame(port, "slot", initial);
  expect(loadGame(port, "slot", 1)?.shopStocks).toEqual({ onion: 3, unlimited: null });
  const before = port.read("slot");

  for (const invalid of [
    { onion: -1 },
    { onion: 1.5 },
    { onion: Number.NaN },
    { onion: Number.MAX_SAFE_INTEGER + 1 },
    { " ": 1 },
    { onion: "unlimited" },
  ]) {
    expect(() => saveGame(port, "slot", { ...state(), shopStocks: invalid as unknown as NonNullable<GameState["shopStocks"]> })).toThrow("invalid_save_record");
    expect(port.read("slot")).toEqual(before);
  }

  for (const invalid of [
    { onion: -1 },
    { onion: 1.5 },
    { onion: Number.NaN },
    { onion: Number.MAX_SAFE_INTEGER + 1 },
    { " ": 1 },
    { onion: "unlimited" },
  ]) {
    const valid = port.read("slot")!;
    valid.state.shopStocks = invalid as unknown as NonNullable<GameState["shopStocks"]>;
    port.write("corrupt-shop-stock", valid);
    expect(() => loadGame(port, "corrupt-shop-stock", 1)).toThrow("invalid_save_record");
  }
});

it("rejects invalid inventory totals on write without creating or replacing a save", () => {
  const port = new MemorySavePort();
  saveGame(port, "slot", state());
  const before = port.read("slot");
  const invalidStates = [
    { ...state(), inventory: { ...createInventory(-1) } },
    { ...state(), inventory: { ...createInventory(Number.MAX_SAFE_INTEGER + 1) } },
    { ...state(), inventory: { ...createInventory(100), quantities: { onion: -1 } } },
    { ...state(), inventory: { ...createInventory(100), quantities: { onion: 1.5 } } },
    { ...state(), inventory: { ...createInventory(100), quantities: { " ": 1 } } },
    { ...state(), inventory: { ...createInventory(100), nonTradeableQuantities: { onion: 1 } } },
    { ...state(), inventory: { ...createInventory(100), nonTradeableQuantities: { " ": 0 } } },
    { ...state(), inventory: { ...createInventory(100), quantities: { onion: 1 }, nonTradeableQuantities: { onion: 2 } } },
  ] as GameState[];
  for (const invalid of invalidStates) expect(() => saveGame(port, "slot", invalid)).toThrow("invalid_save_record");
  expect(port.read("slot")).toEqual(before);
  expect(port.listSlots()).toEqual(["slot"]);
});

it("rejects malformed transaction receipts and idempotency ledgers before writing", () => {
  const port = new MemorySavePort();
  saveGame(port, "slot", state());
  const before = port.read("slot");
  const malformedLedgers = [
    { " ": { kind: "purchase", offerId: "onion", quantity: 1, cost: 3 } },
    { buy: { kind: "purchase", offerId: "onion", quantity: 1, cost: -1 } },
    { rescue: { kind: "basic-stock-restock", gameDay: 1, quantities: { onion: 0 } } },
    { rescue: { kind: "basic-stock-restock", gameDay: 1, quantities: { " ": 1 } } },
    { taste: { kind: "tasting", recipeFingerprint: "{}", ingredientIds: [" "] } },
    { unknown: { kind: "unknown" } },
  ];

  for (const appliedTransactions of malformedLedgers) {
    const invalid = { ...state(), inventory: { ...createInventory(100), appliedTransactions } } as GameState;
    expect(() => saveGame(port, "slot", invalid)).toThrow("invalid_save_record");
  }
  expect(port.read("slot")).toEqual(before);
  expect(port.listSlots()).toEqual(["slot"]);
});

it("rejects corrupt persisted inventory on load while allowing legacy saves without non-tradeable totals", () => {
  const port = new MemorySavePort();
  const validLegacy = state();
  validLegacy.schemaVersion = 0;
  validLegacy.inventory.quantities = { onion: 2 };
  port.write("legacy", { schemaVersion: 0, contentVersion: validLegacy.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: validLegacy });
  expect(loadGame(port, "legacy", 1)?.inventory.quantities.onion).toBe(2);

  const corrupt = state();
  corrupt.inventory.money = -10;
  port.write("corrupt-money", { schemaVersion: 1, contentVersion: corrupt.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: corrupt });
  expect(() => loadGame(port, "corrupt-money", 1)).toThrow("invalid_save_record");

  corrupt.inventory.money = 100;
  corrupt.inventory.quantities = { " ": 1 };
  port.write("corrupt-stock", { schemaVersion: 1, contentVersion: corrupt.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: corrupt });
  expect(() => loadGame(port, "corrupt-stock", 1)).toThrow("invalid_save_record");

  corrupt.inventory.quantities = {};
  corrupt.inventory.appliedTransactions = { "broken-buy": { kind: "purchase", offerId: "onion", quantity: 1, cost: Number.NaN } };
  port.write("corrupt-ledger", { schemaVersion: 1, contentVersion: corrupt.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: corrupt });
  expect(() => loadGame(port, "corrupt-ledger", 1)).toThrow("invalid_save_record");
});

it("initializes a missing idempotency ledger when migrating a legacy save", () => {
  const port = new MemorySavePort();
  const legacy = state();
  legacy.schemaVersion = 0;
  const { appliedTransactions: _legacyLedger, ...legacyInventory } = legacy.inventory;
  legacy.inventory = legacyInventory as GameState["inventory"];
  port.write("legacy-no-ledger", { schemaVersion: 0, contentVersion: legacy.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: legacy });

  expect(loadGame(port, "legacy-no-ledger", 1)?.inventory.appliedTransactions).toEqual({});
});

it("rejects unknown legacy schemas and mismatched record payloads", () => {
  const port = new MemorySavePort();
  port.write("unknown", { schemaVersion: 99, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: state() });
  expect(() => loadGame(port, "unknown", 1)).toThrow("save_schema_version_mismatch");

  port.write("mismatch", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: { ...state(), contentVersion: "other" } });
  expect(() => loadGame(port, "mismatch", 1)).toThrow("invalid_save_record");
});

it("reports structurally missing save records and states as invalid_save_record", () => {
  const validRecord = { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: state() };
  const malformed: unknown[] = [
    null,
    {},
    { ...validRecord, state: null },
    { ...validRecord, state: { ...state(), catalog: undefined } },
    { ...validRecord, state: { ...state(), recipe: undefined } },
  ];
  for (const value of malformed) {
    const port = {
      read: () => value as never,
      write: () => undefined,
      listSlots: () => ["broken"],
    };
    expect(() => loadGame(port, "broken", 1)).toThrow("invalid_save_record");
  }
});

it("rejects malformed legacy offer entries before deriving shop stocks", () => {
  const malformedOffers: unknown[] = [
    { broken: null },
    { broken: {} },
    { broth: { id: "broth", stock: "unlimited" } },
  ];

  for (const offers of malformedOffers) {
    const legacy = state();
    legacy.schemaVersion = 0;
    legacy.catalog = { ...legacy.catalog, offers: offers as GameState["catalog"]["offers"] };
    const port = new MemorySavePort();
    port.write("broken-offers", {
      schemaVersion: 0,
      contentVersion: legacy.contentVersion,
      savedAt: "2026-10-01T00:00:00.000Z",
      state: legacy,
    });

    expect(() => loadGame(port, "broken-offers", 1)).toThrow("invalid_save_record");
  }
});
