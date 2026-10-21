import type { EconomySavePort } from "./economy-save.js";
import { CURRENT_SAVE_SCHEMA_VERSION, KNOWN_SAVE_SCHEMA_VERSIONS, loadGame, type SavePort, type SaveRecord } from "./save.js";

/**
 * Web Storage adapters for the general GameState save and the economy/day save.
 * Each slot is one `setItem`, so a failed write (quota, privacy mode) leaves the previous slot untouched.
 * Structural/schema validation belongs to the loaders, not to these adapters.
 */
const GAME_PREFIX = "ramen-sim-hyogo:game:";
const GAME_CORRUPT_PREFIX = "ramen-sim-hyogo:game-corrupt:";
const ECONOMY_PREFIX = "ramen-sim-hyogo:economy:";
const LEGACY_CORRUPT_SUFFIX = /\.corrupt(?:\.\d+)?$/;

function resolveStorage(): Storage {
  try {
    if (typeof globalThis.localStorage === "undefined") throw new Error();
    return globalThis.localStorage;
  } catch {
    throw new Error("save_storage_unavailable");
  }
}

function key(prefix: string, slotId: string): string {
  if (!slotId.trim()) throw new Error("save_slot_required");
  try {
    return `${prefix}${encodeURIComponent(slotId)}`;
  } catch {
    // Lone UTF-16 surrogates cannot be encoded into a browser storage key.
    throw new Error("save_slot_invalid");
  }
}

function readText(storage: Storage, storageKey: string): string | undefined {
  try {
    return storage.getItem(storageKey) ?? undefined;
  } catch {
    throw new Error("save_storage_read_failed");
  }
}

function writeText(storage: Storage, storageKey: string, text: string): void {
  try {
    storage.setItem(storageKey, text);
  } catch {
    throw new Error("save_storage_write_failed");
  }
}

function isLegacyCorruptBackup(storage: Storage, storageKey: string): boolean {
  if (!LEGACY_CORRUPT_SUFFIX.test(storageKey)) return false;
  const text = storage.getItem(storageKey);
  if (text === null) return false;
  const sourceKey = storageKey.replace(LEGACY_CORRUPT_SUFFIX, "");
  if (storage.getItem(sourceKey) === text) return true;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return true;
    const record = parsed as SaveRecord;
    // Preserve future-schema slots for forward-compatible recovery. For known
    // schemas, use the real loader so parseable but structurally-invalid legacy
    // quarantine copies are not presented as playable slots.
    if (!KNOWN_SAVE_SCHEMA_VERSIONS.includes(record.schemaVersion as typeof KNOWN_SAVE_SCHEMA_VERSIONS[number])) return false;
    const candidatePort: SavePort = { read: () => record, write: () => undefined, listSlots: () => [] };
    loadGame(candidatePort, "legacy-backup-validation", CURRENT_SAVE_SCHEMA_VERSION);
    return false;
  } catch {
    return true;
  }
}

export class LocalStorageGameSavePort implements SavePort {
  constructor(private readonly storage: Storage = resolveStorage()) {}

  read(slotId: string): SaveRecord | undefined {
    const text = readText(this.storage, key(GAME_PREFIX, slotId));
    if (text === undefined) return undefined;
    try {
      return JSON.parse(text) as SaveRecord;
    } catch {
      throw new Error("save_json_invalid");
    }
  }

  write(slotId: string, record: SaveRecord): void {
    let text: string;
    try {
      text = JSON.stringify(record);
    } catch {
      throw new Error("save_serialization_failed");
    }
    writeText(this.storage, key(GAME_PREFIX, slotId), text);
  }

  quarantine(slotId: string): void {
    const storageKey = key(GAME_PREFIX, slotId);
    const text = readText(this.storage, storageKey);
    if (text !== undefined) {
      let backupKey = key(GAME_CORRUPT_PREFIX, slotId);
      let suffix = 1;
      while (readText(this.storage, backupKey) !== undefined) backupKey = `${key(GAME_CORRUPT_PREFIX, slotId)}.${suffix++}`;
      writeText(this.storage, backupKey, text);
    }
  }

  listSlots(): string[] {
    const slots = new Set<string>();
    try {
      for (let i = 0; i < this.storage.length; i++) {
        const k = this.storage.key(i);
        if (k?.startsWith(GAME_PREFIX) && !isLegacyCorruptBackup(this.storage, k)) {
          try {
            const slotId = decodeURIComponent(k.slice(GAME_PREFIX.length));
            if (slotId.trim()) slots.add(slotId);
          } catch {
            // Ignore malformed foreign storage keys instead of making slot listing unusable.
          }
        }
      }
    } catch {
      throw new Error("save_storage_read_failed");
    }
    return [...slots].sort();
  }
}

export class LocalStorageEconomySavePort implements EconomySavePort {
  constructor(private readonly storage: Storage = resolveStorage()) {}

  read(slotId: string): string | undefined {
    return readText(this.storage, key(ECONOMY_PREFIX, slotId));
  }

  write(slotId: string, text: string): void {
    writeText(this.storage, key(ECONOMY_PREFIX, slotId), text);
  }
}
