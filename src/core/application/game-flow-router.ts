import type { GameSession } from "./game-session.js";

export type GameSceneId = "title" | "game" | "settings" | "credits" | "returnConfirm";
export type FlowResult =
  | { ok: true; scene: GameSceneId; confirmationRequired?: boolean }
  | { ok: false; code: "invalid_transition" | "no_active_session" | "confirmation_not_pending" };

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

  back(): FlowResult {
    if (this.scene === "returnConfirm") return this.resolveReturnToTitle(false);
    const previous = this.backStack.pop();
    if (!previous) return { ok: false, code: "invalid_transition" };
    this.scene = previous;
    return { ok: true, scene: this.scene };
  }

  requestReturnToTitle(): FlowResult {
    if (!this.session || this.scene !== "game") return { ok: false, code: "no_active_session" };
    if (!this.session.hasUnsavedChanges) {
      this.session = undefined;
      this.scene = "title";
      this.backStack.length = 0;
      return { ok: true, scene: this.scene };
    }
    this.returnOrigin = this.scene;
    this.backStack.push(this.scene);
    this.scene = "returnConfirm";
    return { ok: true, scene: this.scene, confirmationRequired: true };
  }

  resolveReturnToTitle(discardChanges: boolean): FlowResult {
    if (this.scene !== "returnConfirm") return { ok: false, code: "confirmation_not_pending" };
    if (!discardChanges) {
      this.backStack.pop();
      this.scene = this.returnOrigin;
      return { ok: true, scene: this.scene };
    }
    this.session = undefined;
    this.backStack.length = 0;
    this.scene = "title";
    return { ok: true, scene: this.scene };
  }
}
