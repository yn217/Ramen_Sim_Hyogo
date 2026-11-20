import { expect, it } from "vitest";
import { LocalStoragePrototypeCookingSavePort } from "../../src/systems/save/local-storage-prototype-save.js";
import type { PrototypeCookingSaveRecord } from "../../src/systems/save/prototype-cooking-save.js";

class TestStorage implements Storage {
  readonly values = new Map<string, string>();
  failRead = false;
  failWrite = false;
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string): string | null {
    if (this.failRead) throw new Error("browser storage read failure");
    return this.values.get(key) ?? null;
  }
  key(index: number): string | null { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) {
    if (this.failWrite) throw new Error("browser storage write failure");
    this.values.set(key, value);
  }
}

const record = (schemaVersion: number = 3) => ({
  schemaVersion,
  rulesVersion: "rules-v1",
  savedAt: "2026-10-12T00:00:00.000Z",
  state: { marker: "payload" },
}) as unknown as PrototypeCookingSaveRecord;

it("stores independent records in prefixed, slot-specific keys and returns fresh parsed data", () => {
  const storage = new TestStorage();
  const port = new LocalStoragePrototypeCookingSavePort(storage);
  port.write("slot/one", record());
  port.write("slot two", record(2));

  expect([...storage.values.keys()]).toEqual([
    "ramen-sim-hyogo:prototype-cooking:slot%2Fone",
    "ramen-sim-hyogo:prototype-cooking:slot%20two",
  ]);
  expect(port.read("slot/one")).toEqual(record());
  expect(port.read("slot two")).toEqual(record(2));
  expect(port.read("missing")).toBeUndefined();
  expect(port.read("slot/one")).not.toBe(port.read("slot/one"));
});

it("delegates schema validation to the session layer instead of rejecting valid JSON in the adapter", () => {
  const port = new LocalStoragePrototypeCookingSavePort(new TestStorage());
  port.write("legacy", record(99));
  expect(port.read("legacy")?.schemaVersion).toBe(99);
});

it("maps storage read/write exceptions to stable error codes", () => {
  const storage = new TestStorage();
  const port = new LocalStoragePrototypeCookingSavePort(storage);
  storage.failRead = true;
  expect(() => port.read("slot")).toThrow("save_storage_read_failed");
  storage.failRead = false;
  storage.failWrite = true;
  expect(() => port.write("slot", record())).toThrow("save_storage_write_failed");
});

it("reports corrupt JSON distinctly and rejects empty slot identifiers", () => {
  const storage = new TestStorage();
  const port = new LocalStoragePrototypeCookingSavePort(storage);
  storage.setItem("ramen-sim-hyogo:prototype-cooking:broken", "{not json");
  expect(() => port.read("broken")).toThrow("save_json_invalid");
  expect(() => port.read(" ")).toThrow("save_slot_required");
  expect(() => port.write("", record())).toThrow("save_slot_required");
});

it("does not present a persisted JSON null as an absent save slot", () => {
  const storage = new TestStorage();
  const port = new LocalStoragePrototypeCookingSavePort(storage);
  storage.setItem("ramen-sim-hyogo:prototype-cooking:null-record", "null");

  expect(() => port.read("null-record")).toThrow("invalid_cooking_save");
});

it("normalizes malformed UTF-16 slot identifiers", () => {
  const port = new LocalStoragePrototypeCookingSavePort(new TestStorage());
  const malformed = "slot-\uD800";

  expect(() => port.read(malformed)).toThrow("save_slot_invalid");
  expect(() => port.write(malformed, record())).toThrow("save_slot_invalid");
  expect(() => port.remove(malformed)).toThrow("save_slot_invalid");
});

it("resolves browser localStorage only for the constructor default", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new Error("not in browser"); } });
    expect(() => new LocalStoragePrototypeCookingSavePort(new TestStorage())).not.toThrow();
    expect(() => new LocalStoragePrototypeCookingSavePort()).toThrow("save_storage_unavailable");
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
});
