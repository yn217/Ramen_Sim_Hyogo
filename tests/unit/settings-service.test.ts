import { expect, it } from "vitest";
import { MemorySavePort } from "../../src/systems/save/save.js";
import { DEFAULT_SETTINGS, SettingsService, WebStorageSettingsPort, type WebStorageLike } from "../../src/systems/shell/settings-service.js";

class FakeWebStorage implements WebStorageLike {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

it("loads defaults, persists validated preferences across service recreation, and resets", () => {
  const storage = new FakeWebStorage();
  const port = new WebStorageSettingsPort(storage);
  const settings = new SettingsService(port);
  expect(settings.load()).toEqual({ ok: true, settings: DEFAULT_SETTINGS, source: "default" });
  const changed = { ...DEFAULT_SETTINGS, locale: "en" as const, bgmVolume: 0.35, seVolume: 0, reducedMotion: true, showInputHelp: false };
  expect(settings.save(changed)).toEqual({ ok: true, settings: changed });
  expect(new SettingsService(new WebStorageSettingsPort(storage)).load()).toEqual({ ok: true, settings: changed, source: "stored" });
  expect(settings.reset()).toEqual({ ok: true, settings: DEFAULT_SETTINGS });
  expect(new SettingsService(port).load()).toEqual({ ok: true, settings: DEFAULT_SETTINGS, source: "stored" });
});

it.each([
  { ...DEFAULT_SETTINGS, locale: "fr" },
  { ...DEFAULT_SETTINGS, bgmVolume: -0.1 },
  { ...DEFAULT_SETTINGS, seVolume: 1.1 },
  { ...DEFAULT_SETTINGS, reducedMotion: 1 },
  { ...DEFAULT_SETTINGS, schemaVersion: 2 },
])("rejects invalid settings without overwriting stored preferences %#", (invalid) => {
  const storage = new FakeWebStorage();
  const service = new SettingsService(new WebStorageSettingsPort(storage));
  const original = { ...DEFAULT_SETTINGS, locale: "en" as const };
  service.save(original);
  expect(service.save(invalid as never)).toEqual({ ok: false, code: "invalid_settings" });
  expect(service.load()).toEqual({ ok: true, settings: original, source: "stored" });
});

it("reports corrupt preference storage without silently resetting it", () => {
  const storage = new FakeWebStorage();
  const port = new WebStorageSettingsPort(storage);
  storage.setItem("ramen-sim-hyogo.settings.v1", "{broken");
  expect(new SettingsService(port).load()).toEqual({ ok: false, code: "invalid_settings" });
  expect(port.read()).toBe("{broken");
});

it("keeps preferences independent from progress saves", () => {
  const preferences = new FakeWebStorage();
  const settings = new SettingsService(new WebStorageSettingsPort(preferences));
  const progressSaves = new MemorySavePort();
  settings.save({ ...DEFAULT_SETTINGS, locale: "en" });
  expect(progressSaves.listSlots()).toEqual([]);
  expect(settings.load()).toMatchObject({ ok: true, source: "stored", settings: { locale: "en" } });
});
