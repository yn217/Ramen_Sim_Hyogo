import type { GameState } from "../../core/state/types.js";

export interface SaveRecord { schemaVersion: number; contentVersion: string; savedAt: string; state: GameState; }
export interface SavePort { read(slotId: string): SaveRecord | undefined; write(slotId: string, record: SaveRecord): void; }

export class MemorySavePort implements SavePort {
  private readonly records = new Map<string, SaveRecord>();
  read(slotId: string): SaveRecord | undefined { const value = this.records.get(slotId); return value ? structuredClone(value) : undefined; }
  write(slotId: string, record: SaveRecord): void { this.records.set(slotId, structuredClone(record)); }
}

export function saveGame(port: SavePort, slotId: string, state: GameState, now = new Date()): SaveRecord {
  const record: SaveRecord = { schemaVersion: state.schemaVersion, contentVersion: state.contentVersion, savedAt: now.toISOString(), state: structuredClone(state) };
  port.write(slotId, record);
  return record;
}

export function loadGame(port: SavePort, slotId: string, expectedSchemaVersion: number): GameState | undefined {
  const record = port.read(slotId);
  if (!record) return undefined;
  if (record.schemaVersion !== expectedSchemaVersion) throw new Error("save_schema_version_mismatch");
  return structuredClone(record.state);
}
