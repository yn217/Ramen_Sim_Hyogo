import type { GameState } from "../../core/state/types.js";
import { GameSession } from "../../core/application/game-session.js";
import { GameSessionFactory } from "../../core/application/game-session-factory.js";
import type { SavePort } from "../save/save.js";

export type TitleMenuAction =
  | { kind: "newGame"; requestId: string; saveSlotId?: string; confirmedOverwrite: boolean }
  | { kind: "continue"; requestId: string; saveSlotId: string }
  | { kind: "settings" }
  | { kind: "credits" }
  | { kind: "returnToTitle" };

export interface TitleSlotStatus { slotId: string; valid: boolean; updatedAt: string; reason?: string }
export interface TitleMenuResult { ok: boolean; scene?: string; errorCode?: string; session?: GameSession }

type StartAction = Extract<TitleMenuAction, { kind: "newGame" | "continue" }>;
type PendingRequest = { fingerprint: string; promise: Promise<TitleMenuResult> };

/** Engine-neutral title navigation and save-slot gate. It never bypasses SavePort or GameSessionFactory. */
export class TitleMenuService {
  private readonly requests = new Map<string, PendingRequest>();

  constructor(
    private readonly saves: SavePort,
    private readonly sessions: GameSessionFactory,
    private readonly catalog: GameState["catalog"],
  ) {}

  async listSlots(): Promise<TitleSlotStatus[]> {
    let slotIds: string[];
    try {
      slotIds = this.saves.listSlots();
    } catch {
      // Keep the title usable when the storage adapter cannot enumerate saves.
      return [{ slotId: "", valid: false, updatedAt: "", reason: "save_slots_unavailable" }];
    }
    return slotIds.map((slotId) => {
      const record = this.safeRead(slotId);
      if (!record) return { slotId, valid: false, updatedAt: "", reason: "save_unreadable" };
      try {
        GameSession.load(this.saves, slotId);
        return { slotId, valid: true, updatedAt: record.savedAt };
      } catch (error) {
        return { slotId, valid: false, updatedAt: record.savedAt, reason: this.errorCode(error) };
      }
    });
  }

  execute(action: TitleMenuAction): Promise<TitleMenuResult> {
    if (action.kind === "settings") return Promise.resolve({ ok: true, scene: "settings" });
    if (action.kind === "credits") return Promise.resolve({ ok: true, scene: "credits" });
    if (action.kind === "returnToTitle") return Promise.resolve({ ok: true, scene: "title" });
    if (!action.requestId.trim()) return Promise.resolve({ ok: false, errorCode: "invalid_request_id" });

    const fingerprint = JSON.stringify(action);
    const previous = this.requests.get(action.requestId);
    if (previous) return previous.fingerprint === fingerprint
      ? previous.promise
      : Promise.resolve({ ok: false, errorCode: "request_id_conflict" });
    const promise = Promise.resolve().then(() => this.executeStart(action));
    this.requests.set(action.requestId, { fingerprint, promise });
    return promise;
  }

  private executeStart(action: StartAction): TitleMenuResult {
    if (action.kind === "continue") {
      if (!action.saveSlotId.trim()) return { ok: false, errorCode: "save_slot_required" };
      try {
        return { ok: true, scene: "game", session: this.sessions.start("continue", this.catalog, action.saveSlotId) };
      } catch (error) {
        return { ok: false, errorCode: this.errorCode(error) };
      }
    }

    const slotId = action.saveSlotId ?? "slot-1";
    if (!slotId.trim()) return { ok: false, errorCode: "save_slot_required" };
    try {
      if (this.saves.listSlots().includes(slotId) && !action.confirmedOverwrite) return { ok: false, errorCode: "overwrite_confirmation_required" };
      const session = this.sessions.start("new_game", this.catalog, slotId);
      session.save(slotId);
      return { ok: true, scene: "game", session };
    } catch (error) {
      return { ok: false, errorCode: this.errorCode(error) };
    }
  }

  private safeRead(slotId: string) {
    try { return this.saves.read(slotId); }
    catch { return undefined; }
  }

  private errorCode(error: unknown): string {
    return error instanceof Error ? error.message : "title_action_failed";
  }
}
