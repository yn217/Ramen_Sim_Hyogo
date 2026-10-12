import { describe, expect, it } from "vitest";
import {
  AppBootstrap,
  BOOT_PHASES,
  type BootCancelled,
  type BootDataError,
  type BootPorts,
  type BootProgressEvent,
  type BootReady,
} from "../../src/core/bootstrap/index.js";
import type { DataLoadSpec, DataPort, GameDataBundle } from "../../src/core/data/index.js";
import type { GameState } from "../../src/core/state/types.js";
import { LocalStorageGameSavePort } from "../../src/systems/save/local-storage-game-save.js";
import { MemorySavePort, type SaveRecord } from "../../src/systems/save/save.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";

// ---- fixtures ---------------------------------------------------------------

const CONTENT_VERSION = "0.1.0";
const SPEC: DataLoadSpec = {
  contentVersion: CONTENT_VERSION,
  files: {
    ingredients: "data/ingredients.json",
    techniques: "data/techniques.json",
    recipes: "data/recipes.json",
    events: "data/events.json",
    assetManifest: "data/asset-manifest.json",
    ja: "locales/ja.json",
    en: "locales/en.json",
  },
};
const CATALOG = { offers: {}, ingredients: {}, techniques: {} } as unknown as GameState["catalog"];

function validFiles(): Record<string, unknown> {
  return {
    "data/ingredients.json": { schemaVersion: 1, contentVersion: CONTENT_VERSION, records: [{ id: "ingredient.onion", imageId: "ING001", nameKey: "ingredient.onion.name" }] },
    "data/techniques.json": { schemaVersion: 1, contentVersion: CONTENT_VERSION, records: [] },
    "data/recipes.json": { schemaVersion: 1, contentVersion: CONTENT_VERSION, records: [{ id: "recipe.a", slots: ["ingredient.onion"] }] },
    "data/events.json": { schemaVersion: 1, contentVersion: CONTENT_VERSION, records: [] },
    "data/asset-manifest.json": {
      schemaVersion: 1,
      assets: [
        { id: "ING001", group: "ingredient", status: "planned", deliverable: "assets/ing001.png" },
        { id: "ICON001", group: "ui", status: "approved", deliverable: "assets/icon001.png", licenseStatus: "approved", releaseAllowed: true },
      ],
    },
    "locales/ja.json": { schemaVersion: 1, contentVersion: CONTENT_VERSION, entries: { ingredient: { onion: { name: "玉ねぎ" } } } },
    "locales/en.json": { schemaVersion: 1, contentVersion: CONTENT_VERSION, entries: { ingredient: { onion: { name: "Onion" } } } },
  };
}

function filePort(files: Record<string, unknown>, onRead?: (path: string) => void): DataPort {
  return {
    async readJson(path: string) {
      onRead?.(path);
      if (!(path in files)) throw new Error(`not found: ${path}`);
      return structuredClone(files[path]);
    },
  };
}

function memorySettings(initial?: string) {
  let stored = initial;
  return { read: () => stored, write: (value: string) => { stored = value; } };
}

function makePorts(overrides: Partial<BootPorts<string>> = {}, files: Record<string, unknown> = validFiles()): BootPorts<string> {
  return {
    settings: memorySettings(),
    data: filePort(files),
    dataSpec: SPEC,
    createCatalog: () => CATALOG,
    saves: new MemorySavePort(),
    assetLoader: { load: async (asset) => `handle:${asset.id}` },
    assetPlaceholder: (id) => `placeholder:${id}`,
    ...overrides,
  };
}

function legacyRecord(): SaveRecord {
  const state = { ...createNewGame(CATALOG), schemaVersion: 0 } as unknown as GameState;
  return { schemaVersion: 0, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state };
}

/** Map-backed Storage: the browser localStorage contract the LocalStorage adapters rely on. */
function fakeStorage(seed: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(seed));
  const storage = {
    get length() { return map.size; },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, String(value)); },
    removeItem: (key: string) => { map.delete(key); },
    clear: () => map.clear(),
  };
  return storage as unknown as Storage;
}

function gate(): { wait: () => Promise<void>; release: () => void } {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => { release = resolve; });
  return { wait: () => promise, release };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

// ---- startup ----------------------------------------------------------------

describe("AppBootstrap startup", () => {
  it("boots to the title scene with validated content, settings, assets and a title menu", async () => {
    const result = await new AppBootstrap<string>({ ports: makePorts() }).start();

    expect(result.status).toBe("ready");
    const ready = result as BootReady<string>;
    expect(ready.scene).toBe("title");
    expect(ready.router.scene).toBe("title");
    expect(ready.flow.currentScene).toBe("title");
    expect(ready.locale).toBe("ja");
    expect(ready.bundle.ingredients.map((record) => record.id)).toEqual(["ingredient.onion"]);
    expect(ready.saves).toEqual([]);
    expect(ready.titleMenu).toBeDefined();
  });

  it("emits each phase in order, started then completed, under one boot id", async () => {
    const events: BootProgressEvent[] = [];
    const result = await new AppBootstrap<string>({ ports: makePorts(), onProgress: (event) => events.push(event) }).start();
    expect(result.status).toBe("ready");
    expect(events).toEqual(BOOT_PHASES.flatMap((phase) => [
      { bootId: 1, phase, status: "started" },
      { bootId: 1, phase, status: "completed" },
    ]));
  });

  it("reads the stored locale and keeps stored settings", async () => {
    const stored = JSON.stringify({ schemaVersion: 1, locale: "en", bgmVolume: 0.5, seVolume: 1, reducedMotion: true, showInputHelp: false });
    const result = await new AppBootstrap<string>({ ports: makePorts({ settings: memorySettings(stored) }) }).start();
    expect(result).toMatchObject({ status: "ready", locale: "en", settings: { bgmVolume: 0.5, reducedMotion: true } });
  });

  it("lists only release-ready assets and reports blockers for the rest", async () => {
    const ready = (await new AppBootstrap<string>({ ports: makePorts() }).start()) as BootReady<string>;
    expect(ready.assets.registry.size).toBe(2);
    expect(ready.assets.distribution.releaseReady).toEqual(["ICON001"]);
    expect(ready.assets.distribution.blocked).toEqual([
      { id: "ING001", blockers: ["status_not_release_ready", "rights_not_approved", "release_not_allowed"] },
    ]);
    expect(ready.warnings).toContainEqual(expect.objectContaining({ phase: "assets", code: "rights_not_approved" }));
    expect(ready.assets.preload).toEqual({ ready: 0, fallback: 0, cancelled: 0 });
  });

  it("warms the requested assets through the injected loader", async () => {
    const ready = (await new AppBootstrap<string>({ ports: makePorts({ initialPreload: [{ id: "ICON001" }] }) }).start()) as BootReady<string>;
    expect(ready.assets.preloader.get("ICON001")).toMatchObject({ source: "primary", value: "handle:ICON001" });
  });

  it("continues a legacy schema-0 save through the title menu", async () => {
    const saves = new MemorySavePort();
    saves.write("slot-1", legacyRecord());
    const ready = (await new AppBootstrap<string>({ ports: makePorts({ saves }) }).start()) as BootReady<string>;
    expect(ready.saves).toEqual([expect.objectContaining({ slotId: "slot-1", valid: true })]);

    const continued = await ready.titleMenu.execute({ kind: "continue", requestId: "continue-legacy", saveSlotId: "slot-1" });
    expect(continued).toMatchObject({ ok: true, scene: "game" });
    expect(continued.session?.snapshot.schemaVersion).toBe(1);
  });
});

// ---- data failures ----------------------------------------------------------

describe("AppBootstrap data failures", () => {
  it("returns a safe data_error state for a malformed record instead of throwing", async () => {
    const files = validFiles();
    files["data/ingredients.json"] = { schemaVersion: 1, contentVersion: CONTENT_VERSION, records: [{ imageId: "ING001" }] };
    const result = await new AppBootstrap<string>({ ports: makePorts({}, files) }).start();
    expect(result.status).toBe("data_error");
    const error = result as BootDataError;
    expect(error.scene).toBe("data_error");
    expect(error.issues.map((issue) => issue.code)).toContain("record_malformed");
  });

  it("reports an unreadable content file as a data error", async () => {
    const files = validFiles();
    delete files["data/recipes.json"];
    const result = await new AppBootstrap<string>({ ports: makePorts({}, files) }).start();
    expect(result).toMatchObject({ status: "data_error", scene: "data_error" });
    expect((result as BootDataError).issues).toEqual([expect.objectContaining({ code: "read_failed" })]);
  });

  it("rejects a file with the wrong schema version without touching saves", async () => {
    const saves = new MemorySavePort();
    const files = validFiles();
    files["data/events.json"] = { schemaVersion: 2, contentVersion: CONTENT_VERSION, records: [] };
    const result = await new AppBootstrap<string>({ ports: makePorts({ saves }, files) }).start();
    expect(result.status).toBe("data_error");
    expect((result as BootDataError).issues).toEqual([expect.objectContaining({ code: "version_mismatch" })]);
    expect(saves.listSlots()).toEqual([]);
  });

  it("treats a catalog builder failure as a data error", async () => {
    const result = await new AppBootstrap<string>({
      ports: makePorts({ createCatalog: (_bundle: GameDataBundle) => { throw new Error("bad_offer"); } }),
    }).start();
    expect(result).toMatchObject({ status: "data_error" });
    expect((result as BootDataError).issues).toEqual([expect.objectContaining({ code: "catalog_build_failed", message: "bad_offer" })]);
  });

  it("falls back to defaults for corrupt stored settings without blocking startup", async () => {
    const result = await new AppBootstrap<string>({ ports: makePorts({ settings: memorySettings("{not json") }) }).start();
    expect(result).toMatchObject({ status: "ready", locale: "ja" });
    expect((result as BootReady<string>).warnings).toContainEqual(expect.objectContaining({ phase: "settings", code: "invalid_settings" }));
  });
});

// ---- save failures ----------------------------------------------------------

describe("AppBootstrap save failures", () => {
  it("handles unparseable localStorage JSON: slot is invalid, new game works in another slot, overwrite needs confirmation", async () => {
    const storage = fakeStorage({ "ramen-sim-hyogo:game:slot-1": "{garbage" });
    const saves = new LocalStorageGameSavePort(storage);
    const ready = (await new AppBootstrap<string>({ ports: makePorts({ saves }) }).start()) as BootReady<string>;

    expect(ready.saves).toEqual([expect.objectContaining({ slotId: "slot-1", valid: false, reason: "save_unreadable" })]);
    expect(ready.warnings).toContainEqual(expect.objectContaining({ phase: "saves", code: "save_unreadable" }));

    const continued = await ready.titleMenu.execute({ kind: "continue", requestId: "bad-json-continue", saveSlotId: "slot-1" });
    expect(continued.ok).toBe(false);

    const fresh = await ready.titleMenu.execute({ kind: "newGame", requestId: "bad-json-new", saveSlotId: "slot-2", confirmedOverwrite: false });
    expect(fresh).toMatchObject({ ok: true, scene: "game" });

    const blocked = await ready.titleMenu.execute({ kind: "newGame", requestId: "bad-json-overwrite-1", saveSlotId: "slot-1", confirmedOverwrite: false });
    expect(blocked).toMatchObject({ ok: false, errorCode: "overwrite_confirmation_required" });

    const confirmed = await ready.titleMenu.execute({ kind: "newGame", requestId: "bad-json-overwrite-2", saveSlotId: "slot-1", confirmedOverwrite: true });
    expect(confirmed).toMatchObject({ ok: true, scene: "game" });
  });

  it("boots to the title with a warning when slot enumeration is unavailable", async () => {
    class UnlistableSavePort extends MemorySavePort {
      override listSlots(): string[] { throw new Error("storage_down"); }
    }
    const result = await new AppBootstrap<string>({ ports: makePorts({ saves: new UnlistableSavePort() }) }).start();
    expect(result).toMatchObject({ status: "ready", scene: "title" });
    expect((result as BootReady<string>).warnings).toContainEqual(expect.objectContaining({ phase: "saves", code: "save_slots_unavailable" }));
  });
});

// ---- idempotence and cancellation -------------------------------------------

describe("AppBootstrap idempotence and cancellation", () => {
  it("returns the same in-flight run for repeated start calls and reads content once", async () => {
    let reads = 0;
    const boot = new AppBootstrap<string>({ ports: makePorts({ data: filePort(validFiles(), () => { reads += 1; }) }) });
    const first = boot.start();
    expect(boot.start()).toBe(first);
    const result = await first;
    expect(await boot.start()).toBe(result);
    expect(reads).toBe(7);
  });

  it("ignores a cancelled run's late completion and emits nothing for it", async () => {
    const pending = gate();
    const data: DataPort = { async readJson(path) { await pending.wait(); return filePort(validFiles()).readJson(path); } };
    const events: BootProgressEvent[] = [];
    const boot = new AppBootstrap<string>({ ports: makePorts({ data }), onProgress: (event) => events.push(event) });
    const run = boot.start();
    boot.cancel();
    expect(await run).toEqual({ status: "cancelled", bootId: 1 } satisfies BootCancelled);

    const seen = events.length;
    pending.release();
    await tick();
    expect(events.length).toBe(seen);
    expect(boot.result).toBeUndefined();
  });

  it("restart supersedes a stalled run so its late completion cannot replace or emit into the new one", async () => {
    const pending = gate();
    let stall = true;
    const data: DataPort = { async readJson(path) { if (stall) await pending.wait(); return filePort(validFiles()).readJson(path); } };
    const events: BootProgressEvent[] = [];
    const boot = new AppBootstrap<string>({ ports: makePorts({ data }), onProgress: (event) => events.push(event) });
    const stalled = boot.start();

    stall = false;
    const mark = events.length;
    const fresh = await boot.restart();
    expect(fresh).toMatchObject({ status: "ready", bootId: 2 });

    pending.release();
    await tick();
    expect(await stalled).toEqual({ status: "cancelled", bootId: 1 });
    expect(boot.result).toBe(fresh);
    expect(events.slice(mark).every((event) => event.bootId === 2)).toBe(true);
  });

  it("cancelling during the assets phase aborts the in-flight preload and yields cancelled", async () => {
    const signals: AbortSignal[] = [];
    const never = gate();
    const assetLoader = {
      load: async (asset: { id: string }, signal: AbortSignal) => {
        signals.push(signal);
        await never.wait();
        return `handle:${asset.id}`;
      },
    };
    const events: BootProgressEvent[] = [];
    const boot = new AppBootstrap<string>({
      ports: makePorts({ assetLoader, initialPreload: [{ id: "ICON001" }] }),
      onProgress: (event) => events.push(event),
    });
    const run = boot.start();
    await tick();
    expect(events.at(-1)).toEqual({ bootId: 1, phase: "assets", status: "started" });
    expect(signals.length).toBe(1);

    boot.cancel();
    expect(await run).toEqual({ status: "cancelled", bootId: 1 });
    expect(signals[0]?.aborted).toBe(true);
    never.release();
  });

  it("keeps startup going when a progress listener throws", async () => {
    const result = await new AppBootstrap<string>({
      ports: makePorts(),
      onProgress: () => { throw new Error("listener_fault"); },
    }).start();
    expect(result.status).toBe("ready");
  });
});
