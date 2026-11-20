import { expect, it } from "vitest";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { TitleMenuService } from "../../src/systems/shell/title-menu-service.js";
import { MemorySavePort, saveGame, type SavePort, type SaveRecord } from "../../src/systems/save/save.js";
import { LocalStorageGameSavePort } from "../../src/systems/save/local-storage-game-save.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const serviceFor = (saves: SavePort) => new TitleMenuService(saves, new GameSessionFactory({ savePort: saves, initialMoney: 0 }), catalog);

class FakeLocalStorage implements Storage {
  private readonly values = new Map<string, string>();
  get length(): number { return this.values.size; }
  clear(): void { this.values.clear(); }
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  key(index: number): string | null { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string): void { this.values.delete(key); }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

it("lists zero and valid save slots without mutating saves", async () => {
  const saves = new MemorySavePort();
  const service = serviceFor(saves);
  expect(await service.listSlots()).toEqual([]);
  saveGame(saves, "slot-a", createNewGame(catalog), new Date("2026-10-12T00:00:00.000Z"));
  expect(await service.listSlots()).toEqual([{ slotId: "slot-a", valid: true, updatedAt: "2026-10-12T00:00:00.000Z" }]);
});

it("shows and continues a valid slot whose name resembles a legacy corrupt backup", async () => {
  const storage = new FakeLocalStorage();
  const saves = new LocalStorageGameSavePort(storage);
  const saved = createNewGame(catalog);
  saved.gameDay = 8;
  saveGame(saves, "story.corrupt", saved, new Date("2026-10-20T00:00:00.000Z"));
  storage.setItem("ramen-sim-hyogo:game:story", "{broken");
  saves.quarantine("story");

  const menu = serviceFor(saves);
  expect(await menu.listSlots()).toContainEqual({ slotId: "story.corrupt", valid: true, updatedAt: "2026-10-20T00:00:00.000Z" });
  const result = await menu.execute({ kind: "continue", requestId: "continue-suffix-slot", saveSlotId: "story.corrupt" });
  expect(result).toMatchObject({ ok: true, scene: "game" });
  if (result.ok) expect(result.session?.snapshot.gameDay).toBe(8);
});

it("reports corrupted and unreadable saves as unavailable with a reason", async () => {
  const memory = new MemorySavePort();
  const state = createNewGame(catalog);
  const corrupt = { schemaVersion: 99, contentVersion: "wrong", savedAt: "2026-10-12T00:00:00.000Z", state } as unknown as SaveRecord;
  memory.write("corrupt", corrupt);
  const saves: SavePort = {
    listSlots: () => ["corrupt", "unreadable"],
    read: (slotId) => {
      if (slotId === "unreadable") throw new Error("parse_error");
      return memory.read(slotId);
    },
    write: (slotId, record) => memory.write(slotId, record),
  };
  const slots = await serviceFor(saves).listSlots();
  expect(slots).toHaveLength(2);
  expect(slots[0]).toMatchObject({ slotId: "corrupt", valid: false, reason: "save_schema_version_mismatch" });
  expect(slots[1]).toMatchObject({ slotId: "unreadable", valid: false, reason: "save_unreadable" });
  expect(await serviceFor(saves).execute({ kind: "newGame", requestId: "protect-corrupt", saveSlotId: "corrupt", confirmedOverwrite: false })).toMatchObject({ ok: false, errorCode: "overwrite_confirmation_required" });
  expect(memory.read("corrupt")?.schemaVersion).toBe(99);
});

it("requires explicit overwrite confirmation and initializes only once per request ID", async () => {
  const saves = new MemorySavePort();
  const existing = createNewGame(catalog);
  existing.gameDay = 9;
  saveGame(saves, "slot-1", existing);
  const menu = serviceFor(saves);
  expect(await menu.execute({ kind: "newGame", requestId: "new-no-confirm", confirmedOverwrite: false })).toMatchObject({ ok: false, errorCode: "overwrite_confirmation_required" });
  expect(saves.read("slot-1")?.state.gameDay).toBe(9);

  const action = { kind: "newGame" as const, requestId: "new-confirmed", confirmedOverwrite: true };
  const firstPromise = menu.execute(action);
  const duplicatePromise = menu.execute(action);
  expect(duplicatePromise).toBe(firstPromise);
  const [first, duplicate] = await Promise.all([firstPromise, duplicatePromise]);
  expect(first.ok).toBe(true);
  expect(duplicate.session).toBe(first.session);
  expect(saves.read("slot-1")?.state.gameDay).toBe(1);
  expect(await menu.execute({ kind: "continue", requestId: "new-confirmed", saveSlotId: "slot-1" })).toMatchObject({ ok: false, errorCode: "request_id_conflict" });
});

it("continues valid saves, rejects corrupt/empty slots, and exposes navigation actions", async () => {
  const saves = new MemorySavePort();
  saveGame(saves, "valid", createNewGame(catalog));
  saves.write("bad", { schemaVersion: 99, contentVersion: "bad", savedAt: "2026-10-12T00:00:00.000Z", state: createNewGame(catalog) } as unknown as SaveRecord);
  const menu = serviceFor(saves);
  expect(await menu.execute({ kind: "continue", requestId: "continue-valid", saveSlotId: "valid" })).toMatchObject({ ok: true, scene: "game" });
  expect(await menu.execute({ kind: "continue", requestId: "continue-bad", saveSlotId: "bad" })).toMatchObject({ ok: false, errorCode: "save_schema_version_mismatch" });
  expect(await menu.execute({ kind: "continue", requestId: "continue-empty", saveSlotId: "empty" })).toMatchObject({ ok: false, errorCode: "save_not_found" });
  expect(await menu.execute({ kind: "settings" })).toEqual({ ok: true, scene: "settings" });
  expect(await menu.execute({ kind: "credits" })).toEqual({ ok: true, scene: "credits" });
  expect(await menu.execute({ kind: "returnToTitle" })).toEqual({ ok: true, scene: "title" });
});

it("treats a record with an invalid timestamp as corrupt", async () => {
  const saves = new MemorySavePort();
  saves.write("bad-time", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "not-a-date", state: createNewGame(catalog) });
  expect(await serviceFor(saves).listSlots()).toMatchObject([{ slotId: "bad-time", valid: false, reason: "invalid_save_record" }]);
});

it("keeps title slot discovery available and fails new-game safely when storage enumeration throws", async () => {
  const memory = new MemorySavePort();
  const existing = createNewGame(catalog);
  existing.gameDay = 7;
  saveGame(memory, "slot-1", existing);
  const saves: SavePort = {
    read: (slotId) => memory.read(slotId),
    write: (slotId, record) => memory.write(slotId, record),
    listSlots: () => { throw new Error("storage_unavailable"); },
  };

  const menu = serviceFor(saves);
  expect(await menu.listSlots()).toEqual([{ slotId: "", valid: false, updatedAt: "", reason: "save_slots_unavailable" }]);
  expect(await menu.execute({ kind: "newGame", requestId: "storage-failure", confirmedOverwrite: true }))
    .toEqual({ ok: false, errorCode: "storage_unavailable" });
  expect(memory.read("slot-1")?.state.gameDay).toBe(7);
});
