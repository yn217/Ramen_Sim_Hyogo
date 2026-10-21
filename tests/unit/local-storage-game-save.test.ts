import { describe, expect, it } from "vitest";
import { LocalStorageEconomySavePort, LocalStorageGameSavePort } from "../../src/systems/save/local-storage-game-save.js";
import { emptyRecipe } from "../../src/systems/cooking/domain.js";
import { createInventory } from "../../src/systems/ingredients/inventory.js";
import type { GameState } from "../../src/core/state/types.js";

class FakeStorage implements Storage {
  private readonly data = new Map<string, string>();
  failWrites = false;
  get length(): number { return this.data.size; }
  clear(): void { this.data.clear(); }
  getItem(k: string): string | null { return this.data.get(k) ?? null; }
  key(i: number): string | null { return [...this.data.keys()][i] ?? null; }
  removeItem(k: string): void { this.data.delete(k); }
  setItem(k: string, v: string): void { if (this.failWrites) throw new Error("quota"); this.data.set(k, v); }
}

function validSaveRecord(savedAt = "2026-10-20T00:00:00.000Z") {
  const state: GameState = {
    schemaVersion: 1,
    contentVersion: "v1",
    gameDay: 1,
    inventory: createInventory(),
    recipe: emptyRecipe(),
    recipeRevision: 0,
    catalog: { offers: {}, ingredients: {}, techniques: {} },
    tasting: {},
    appliedCommands: {},
  };
  return { schemaVersion: 1, contentVersion: "v1", savedAt, state };
}

describe("LocalStorage save adapters", () => {
  it("round-trips an economy slot and keeps game and economy namespaces separate", () => {
    const storage = new FakeStorage();
    const economy = new LocalStorageEconomySavePort(storage);
    const game = new LocalStorageGameSavePort(storage);
    economy.write("slot 1", '{"a":1}');
    expect(economy.read("slot 1")).toBe('{"a":1}');
    expect(economy.read("missing")).toBeUndefined();
    expect(game.listSlots()).toEqual([]);
  });
  it("lists game slots and rejects corrupt JSON", () => {
    const storage = new FakeStorage();
    const game = new LocalStorageGameSavePort(storage);
    game.write("b", { schemaVersion: 1 } as never);
    game.write("a/ü", { schemaVersion: 1 } as never);
    expect(game.listSlots()).toEqual(["a/ü", "b"]);
    storage.setItem("ramen-sim-hyogo:game:bad", "{nope");
    expect(() => game.read("bad")).toThrow("save_json_invalid");
  });
  it("quarantines bad data without listing backups as playable slots or overwriting earlier backups", () => {
    const storage = new FakeStorage();
    const game = new LocalStorageGameSavePort(storage);
    storage.setItem("ramen-sim-hyogo:game:story", "{bad-1");
    game.quarantine("story");
    storage.setItem("ramen-sim-hyogo:game:story", "{bad-2");
    game.quarantine("story");
    expect(storage.getItem("ramen-sim-hyogo:game-corrupt:story")).toBe("{bad-1");
    expect(storage.getItem("ramen-sim-hyogo:game-corrupt:story.1")).toBe("{bad-2");
    expect(game.listSlots()).toEqual(["story"]);
  });
  it("keeps legitimate save slot IDs ending in legacy quarantine suffixes visible", () => {
    const storage = new FakeStorage();
    const game = new LocalStorageGameSavePort(storage);
    storage.setItem("ramen-sim-hyogo:game:story", "{broken");
    game.write("story.corrupt", validSaveRecord());
    game.write("story.corrupt.1", validSaveRecord("2026-10-20T00:00:01.000Z"));

    game.quarantine("story");

    expect(game.listSlots()).toEqual(["story", "story.corrupt", "story.corrupt.1"]);
    expect(storage.getItem("ramen-sim-hyogo:game-corrupt:story")).toBe("{broken");
  });
  it("does not expose parseable but structurally invalid legacy quarantine copies after the source slot changes", () => {
    const storage = new FakeStorage();
    const game = new LocalStorageGameSavePort(storage);
    game.write("story", validSaveRecord());
    storage.setItem("ramen-sim-hyogo:game:story.corrupt", JSON.stringify({ schemaVersion: 1, contentVersion: "v1", savedAt: "2026-10-20T00:00:00.000Z", state: {} }));

    expect(game.listSlots()).toEqual(["story"]);
  });
  it("keeps the previous slot when a write fails", () => {
    const storage = new FakeStorage();
    const economy = new LocalStorageEconomySavePort(storage);
    economy.write("s", "old");
    storage.failWrites = true;
    expect(() => economy.write("s", "new")).toThrow("save_storage_write_failed");
    expect(economy.read("s")).toBe("old");
  });
  it("requires a slot id and reports unavailable storage", () => {
    expect(() => new LocalStorageEconomySavePort(new FakeStorage()).read(" ")).toThrow("save_slot_required");
    expect(() => new LocalStorageGameSavePort()).toThrow("save_storage_unavailable");
  });
});
