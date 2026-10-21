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

it("does not create a save when the slot or source schema is invalid", () => {
  const port = new MemorySavePort();
  expect(() => saveGame(port, "", state())).toThrow("save_slot_required");
  expect(() => saveGame(port, "  ", state())).toThrow("save_slot_required");
  expect(() => loadGame(port, "  ", 1)).toThrow("save_slot_required");
  expect(() => saveGame(port, "bad-schema", { ...state(), schemaVersion: 2 })).toThrow("save_schema_version_mismatch");
  expect(port.read("bad-schema")).toBeUndefined();
});

it("rejects unknown legacy schemas and mismatched record payloads", () => {
  const port = new MemorySavePort();
  port.write("unknown", { schemaVersion: 99, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: state() });
  expect(() => loadGame(port, "unknown", 1)).toThrow("save_schema_version_mismatch");

  port.write("mismatch", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: { ...state(), contentVersion: "other" } });
  expect(() => loadGame(port, "mismatch", 1)).toThrow("invalid_save_record");
});
