import type { GameSession } from "./game-session.js";

export type GameSceneId = "title" | "game" | "pauseMenu" | "settings" | "credits" | "returnConfirm";
export type FlowResult =
  | { ok: true; scene: GameSceneId; confirmationRequired?: boolean }
  | { ok: false; code: "invalid_transition" | "no_active_session" | "confirmation_not_pending" };
export type FlowSaveResult =
  | { ok: true; scene: "pauseMenu"; savedAt: string }
  | { ok: false; code: string };

/** In-memory navigation stack; the active GameSession remains the sole owner of game/editor state. */
export class GameFlowRouter {
  private scene: GameSceneId = "title";
  private readonly backStack: GameSceneId[] = [];
  private session: GameSession | undefined;
  private returnOrigin: GameSceneId = "game";

  get currentScene(): GameSceneId { return this.scene; }
  get activeSession(): GameSession | undefined { return this.session; }
  get navigationStack(): readonly GameSceneId[] { return [...this.backStack]; }

  startGame(session: GameSession): FlowResult {
    this.session = session;
    this.scene = "game";
    this.backStack.length = 0;
    return { ok: true, scene: this.scene };
  }

  openSettings(): FlowResult {
    if (this.scene === "settings" || this.scene === "returnConfirm") return { ok: false, code: "invalid_transition" };
    this.backStack.push(this.scene);
    this.scene = "settings";
    return { ok: true, scene: this.scene };
  }

  openCredits(): FlowResult {
    if (this.scene === "returnConfirm" || this.scene === "credits") return { ok: false, code: "invalid_transition" };
    this.backStack.push(this.scene);
    this.scene = "credits";
    return { ok: true, scene: this.scene };
  }

  openPauseMenu(): FlowResult {
    if (this.scene !== "game" || !this.session) return { ok: false, code: "no_active_session" };
    this.backStack.push(this.scene);
    this.scene = "pauseMenu";
    return { ok: true, scene: this.scene };
  }

  resume(): FlowResult {
    if (this.scene !== "pauseMenu") return { ok: false, code: "invalid_transition" };
    return this.back();
  }

  saveProgress(slotId = "slot-1", now?: Date): FlowSaveResult {
    if (!this.session) return { ok: false, code: "no_active_session" };
    if (this.scene !== "pauseMenu") return { ok: false, code: "invalid_transition" };
    try {
      const record = this.session.save(slotId, now);
      return { ok: true, scene: "pauseMenu", savedAt: record.savedAt };
    } catch (error) {
      return { ok: false, code: error instanceof Error ? error.message : "save_failed" };
    }
  }

  back(): FlowResult {
    if (this.scene === "returnConfirm") return this.resolveReturnToTitle(false);
    const previous = this.backStack.pop();
    if (!previous) return { ok: false, code: "invalid_transition" };
    this.scene = previous;
    return { ok: true, scene: this.scene };
  }

  requestReturnToTitle(): FlowResult {
    if (!this.session || (this.scene !== "game" && this.scene !== "pauseMenu")) return { ok: false, code: "no_active_session" };
    if (!this.session.hasUnsavedChanges) {
      this.session = undefined;
      this.scene = "title";
      this.backStack.length = 0;
      return { ok: true, scene: this.scene };
    }
    this.returnOrigin = this.scene;
    if (this.scene === "game") this.backStack.push(this.scene);
    this.scene = "returnConfirm";
    return { ok: true, scene: this.scene, confirmationRequired: true };
  }

  resolveReturnToTitle(discardChanges: boolean): FlowResult {
    if (this.scene !== "returnConfirm") return { ok: false, code: "confirmation_not_pending" };
    if (!discardChanges) {
      if (this.returnOrigin === "game") this.backStack.pop();
      this.scene = this.returnOrigin;
      return { ok: true, scene: this.scene };
    }
    this.session = undefined;
    this.backStack.length = 0;
    this.scene = "title";
    return { ok: true, scene: this.scene };
  }
}
