import { GameFlowRouter, type FlowResult } from "./game-flow-router.js";
import { TitleMenuService, type TitleMenuAction, type TitleMenuResult } from "../../systems/shell/title-menu-service.js";

export interface PlatformCapabilities {
  target: "web" | "desktop";
  canExitApplication: boolean;
}

export type TitleActionId = "newGame" | "continue" | "settings" | "credits" | "quit";
export type CoordinatedTitleResult = TitleMenuResult | FlowResult;

/** Connects title actions to the shared session router; rendering stays in the selected host UI. */
export class TitleFlowCoordinator {
  constructor(private readonly menu: TitleMenuService, private readonly router: GameFlowRouter) {}

  visibleActions(capabilities: PlatformCapabilities): TitleActionId[] {
    const actions: TitleActionId[] = ["newGame", "continue", "settings", "credits"];
    if (capabilities.target === "desktop" && capabilities.canExitApplication) actions.push("quit");
    return actions;
  }

  async execute(action: TitleMenuAction): Promise<CoordinatedTitleResult> {
    if (action.kind === "settings") return this.router.openSettings();
    if (action.kind === "credits") return this.router.openCredits();
    if (action.kind === "returnToTitle") return this.router.requestReturnToTitle();
    const result = await this.menu.execute(action);
    if (!result.ok) return result;
    if (!result.session) return { ok: false, errorCode: "session_missing" };
    return this.router.startGame(result.session);
  }

  requestExit(capabilities: PlatformCapabilities, exitApplication?: () => void): { ok: true } | { ok: false; errorCode: "application_exit_unavailable" } {
    if (capabilities.target !== "desktop" || !capabilities.canExitApplication || !exitApplication) {
      return { ok: false, errorCode: "application_exit_unavailable" };
    }
    exitApplication();
    return { ok: true };
  }
}
