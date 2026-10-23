import type { PrototypeCookingSavePort, PrototypeCookingSaveRecord } from "./prototype-cooking-save.js";

const STORAGE_KEY_PREFIX = "ramen-sim-hyogo:prototype-cooking:";

/** Browser storage adapter. The global browser API is resolved only when the adapter is constructed. */
export class LocalStoragePrototypeCookingSavePort implements PrototypeCookingSavePort {
  constructor(private readonly storage: Storage = getBrowserStorage()) {}

  read(slotId: string): PrototypeCookingSaveRecord | undefined {
    const key = storageKey(slotId);
    let serialized: string | null;
    try {
      serialized = this.storage.getItem(key);
    } catch {
      throw new Error("save_storage_read_failed");
    }
    if (serialized === null) return undefined;
    try {
      // Structural/schema/evaluation checks intentionally belong to PrototypeCookingSession.load.
      return JSON.parse(serialized) as PrototypeCookingSaveRecord;
    } catch {
      throw new Error("save_json_invalid");
    }
  }

  write(slotId: string, record: PrototypeCookingSaveRecord): void {
    const key = storageKey(slotId);
    let serialized: string;
    try {
      serialized = JSON.stringify(record);
    } catch {
      throw new Error("save_serialization_failed");
    }
    try {
      this.storage.setItem(key, serialized);
    } catch {
      throw new Error("save_storage_write_failed");
    }
  }

  remove(slotId: string): void {
    const key = storageKey(slotId);
    try {
      this.storage.removeItem(key);
    } catch {
      throw new Error("save_storage_remove_failed");
    }
  }
}

function getBrowserStorage(): Storage {
  try {
    if (typeof globalThis.localStorage === "undefined") throw new Error();
    return globalThis.localStorage;
  } catch {
    throw new Error("save_storage_unavailable");
  }
}

function storageKey(slotId: string): string {
  if (!slotId.trim()) throw new Error("save_slot_required");
  try {
    return `${STORAGE_KEY_PREFIX}${encodeURIComponent(slotId)}`;
  } catch {
    // Lone UTF-16 surrogates cannot be encoded into a browser storage key.
    // Normalize malformed external slot identifiers to the save boundary error.
    throw new Error("save_slot_invalid");
  }
}
