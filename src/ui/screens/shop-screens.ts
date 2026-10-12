/**
 * SCREEN01 adapter for the pre-service shop ("shop") and the day result ("result").
 *
 * - Implements the ScreenController contract from docs/implementation/gaps/screens.md.
 *   It holds no domain state. Every domain change goes through the injected
 *   `dispatch`, and every read goes through the injected `readState`.
 * - Scene entry follows the day phase: "shop" needs phase service (or an
 *   unset phase in legacy saves); "result" needs phase result (or unset).
 * - transactionIds are derived from gameDay only, not from the screen session,
 *   so a double press, a re-entry, or a reload after save all replay the same
 *   command and get already_applied from the domain.
 * - Each scene entry starts a new sessionId and every entry/leave bumps the
 *   generation. A response whose generation is no longer current is discarded
 *   and does not change the screen.
 * - Back/close never dispatches a command.
 */
import type { GameState, CommandResult } from "../../core/state/types.js";
import type { GameCommand } from "../../core/state/commands.js";
import { toShopView } from "../../core/state/shop-operations.js";
import type { DayPhase } from "../../systems/day/game-calendar.js";
import type { MenuItem, ServiceDayPlan } from "../../systems/economy/customer-service.js";
import type { ShopSimulation } from "../../systems/economy/shop-simulation.js";
import { buildShopViewModel, type ShopViewModel } from "./shop-view-model.js";
import { buildDayResultViewModel, type DayResultViewModel } from "./day-result-view-model.js";

/** Scene IDs owned by this adapter (screens.md sceneId names). */
export type ShopSceneId = "shop" | "result";
export type ShopScreenActionId = "shop.startService" | "shop.goToResult" | "shop.back" | "result.endDay" | "result.back";

const SCENE_IDS: readonly ShopSceneId[] = ["shop", "result"];
const ACTION_IDS: readonly ShopScreenActionId[] = ["shop.startService", "shop.goToResult", "shop.back", "result.endDay", "result.back"];
const SCENE_ACTIONS: Readonly<Record<ShopSceneId, readonly ShopScreenActionId[]>> = {
  shop: ["shop.startService", "shop.goToResult", "shop.back"],
  result: ["result.endDay", "result.back"],
};
/** Scene a back/close action leads to. The map screen is owned by another adapter. */
const BACK_TARGET = "map";
/** Fixed menu revision for the prototype menu. Must match between forecast and commit. */
export const SHOP_MENU_REVISION = 0;

export interface SceneNoticeView { key: string; severity: "info" | "warning" | "error" }
export interface SceneActionView {
  actionId: string;
  labelKey: string;
  enabled: boolean;
  disabledReasonKey?: string;
}
/** Generic screen view (screens.md). Scene-specific data lives in `body`. */
export interface SceneViewModel {
  id: string;
  titleKey: string;
  loading: boolean;
  notices: SceneNoticeView[];
  actions: SceneActionView[];
}
export interface ShopSceneViewModel extends SceneViewModel { id: "shop"; body: ShopViewModel }
export interface DayResultSceneViewModel extends SceneViewModel { id: "result"; body: DayResultViewModel }
export type ShopScreenView = ShopSceneViewModel | DayResultSceneViewModel;

export interface ScreenSubmitResult {
  ok: boolean;
  reasonKey?: string;
  /** CommandResult.code when a command was dispatched. */
  code?: string;
  /** Scene to show next; "map" leaves this adapter. */
  nextSceneId?: string;
}

/** Contract from screens.md. Implemented by ShopScreenController. */
export interface ScreenController {
  getView(sceneId: string, state: GameState): SceneViewModel;
  submit(actionId: string, payload: unknown): Promise<ScreenSubmitResult>;
}

export interface ShopScreenDeps {
  /** Current committed state, e.g. GameSession.snapshot. */
  readState(): GameState;
  /** The only path that changes domain state, e.g. GameSession.dispatch. May be async. */
  dispatch(command: GameCommand): CommandResult | Promise<CommandResult>;
  menu: readonly MenuItem[];
  simulation: Pick<ShopSimulation, "menuLines" | "planDay">;
}

export const serviceSeedFor = (gameDay: number): string => `shop-day-${gameDay}`;

const isSceneId = (value: string): value is ShopSceneId => (SCENE_IDS as readonly string[]).includes(value);
const isActionId = (value: string): value is ShopScreenActionId => (ACTION_IDS as readonly string[]).includes(value);

/** "shop" is reachable in an unset (legacy) phase and in service. */
export const isShopReachable = (phase: DayPhase | undefined): boolean => phase === undefined || phase === "service";
/** "result" is reachable in an unset (legacy) phase and in result. */
export const isResultReachable = (phase: DayPhase | undefined): boolean => phase === undefined || phase === "result";

const reject = (reasonKey: string): ScreenSubmitResult => ({ ok: false, reasonKey });

function action(actionId: ShopScreenActionId, labelKey: string, enabled: boolean, disabledReasonKey?: string): SceneActionView {
  return enabled || disabledReasonKey === undefined
    ? { actionId, labelKey, enabled }
    : { actionId, labelKey, enabled, disabledReasonKey };
}

/** Command for an action, or null when the action only navigates. */
function commandFor(actionId: ShopScreenActionId, state: GameState): GameCommand | null {
  const day = state.gameDay;
  const phase = state.shopOperations?.phase;
  switch (actionId) {
    case "shop.startService":
      return { type: "COMMIT_SERVICE_DAY", transactionId: `shop:commit:${day}`, menuRevision: SHOP_MENU_REVISION, seed: serviceSeedFor(day) };
    case "shop.goToResult":
      return phase === undefined ? null : { type: "ADVANCE_PHASE", transactionId: `shop:advance:${day}`, from: "service", to: "result" };
    case "result.endDay":
      return { type: "CLOSE_DAY", transactionId: `result:close:${day}`, gameDay: day };
    default:
      return null;
  }
}

export class ShopScreenController implements ScreenController {
  private scene: ShopSceneId | null = null;
  private sessionId = 0;
  private generation = 0;
  private readonly pending = new Map<string, Promise<ScreenSubmitResult>>();

  constructor(private readonly deps: ShopScreenDeps) {}

  get activeScene(): ShopSceneId | null { return this.scene; }
  get activeSessionId(): number { return this.sessionId; }

  /** Opens a scene if the current day phase allows it. Starts a new screen session. */
  enter(sceneId: string): ScreenSubmitResult & { sessionId?: number } {
    if (!isSceneId(sceneId)) return reject("screen.error.unknownScene");
    const opened = this.openScene(sceneId);
    return opened.ok ? { ...opened, sessionId: this.sessionId } : opened;
  }

  getView(sceneId: string, state: GameState): ShopScreenView {
    if (sceneId === "shop") return this.shopView(state);
    if (sceneId === "result") return this.resultView(state);
    throw new Error(`unknown_scene:${sceneId}`);
  }

  async submit(actionId: string, payload: unknown): Promise<ScreenSubmitResult> {
    if (!isActionId(actionId)) return reject("screen.error.unknownAction");
    // The contract validates input against a command schema; these actions take no payload.
    if (payload !== undefined && payload !== null) return reject("screen.error.invalidPayload");
    const scene = this.scene;
    if (scene === null || !SCENE_ACTIONS[scene].includes(actionId)) return reject("screen.error.actionNotInScene");
    if (actionId === "shop.back" || actionId === "result.back") return this.leave();

    const state = this.deps.readState();
    const phase = state.shopOperations?.phase;
    if (actionId === "shop.goToResult" && phase === undefined) {
      // Legacy game with no phase to advance: navigation only.
      return this.openScene("result");
    }
    const reason = this.precheck(actionId, phase);
    if (reason) return reject(reason);
    const command = commandFor(actionId, state);
    if (command === null) return reject("screen.error.actionNotInScene");

    // Coalesce concurrent presses of the same action in the same screen session.
    const key = `${this.sessionId}:${actionId}`;
    const running = this.pending.get(key);
    if (running) return running;
    const token = this.generation;
    const run = this.execute(actionId, command, token).finally(() => { this.pending.delete(key); });
    this.pending.set(key, run);
    return run;
  }

  private precheck(actionId: ShopScreenActionId, phase: DayPhase | undefined): string | undefined {
    if (actionId === "shop.startService" || actionId === "shop.goToResult") {
      return isShopReachable(phase) ? undefined : "screen.reason.wrongPhase";
    }
    if (actionId === "result.endDay") return isResultReachable(phase) ? undefined : "screen.reason.wrongPhase";
    return undefined;
  }

  private async execute(actionId: ShopScreenActionId, command: GameCommand, token: number): Promise<ScreenSubmitResult> {
    let result: CommandResult;
    try {
      result = await this.deps.dispatch(command);
    } catch {
      return reject("screen.error.commandFailed");
    }
    // The domain change has already happened (or was rejected). Only the screen update is skipped for a stale response.
    if (token !== this.generation) return reject("screen.error.staleResponse");
    if (!result.ok) return { ok: false, reasonKey: "screen.error.commandRejected", code: result.code };
    if (actionId === "shop.goToResult") {
      const opened = this.openScene("result");
      return opened.ok ? { ...opened, code: result.code } : opened;
    }
    if (actionId === "result.endDay") {
      this.scene = null;
      this.generation++;
      return { ok: true, code: result.code, nextSceneId: BACK_TARGET };
    }
    return { ok: true, code: result.code };
  }

  private openScene(sceneId: ShopSceneId): ScreenSubmitResult {
    const phase = this.deps.readState().shopOperations?.phase;
    const reachable = sceneId === "shop" ? isShopReachable(phase) : isResultReachable(phase);
    if (!reachable) return reject("screen.reason.wrongPhase");
    this.scene = sceneId;
    this.sessionId++;
    this.generation++;
    return { ok: true, nextSceneId: sceneId };
  }

  private leave(): ScreenSubmitResult {
    this.scene = null;
    this.generation++;
    return { ok: true, nextSceneId: BACK_TARGET };
  }

  private forecastFor(state: GameState): ServiceDayPlan | null {
    try {
      return this.deps.simulation.planDay({
        gameDay: state.gameDay,
        menuRevision: SHOP_MENU_REVISION,
        seed: serviceSeedFor(state.gameDay),
        state: toShopView(state),
      });
    } catch {
      return null;
    }
  }

  private shopView(state: GameState): ShopSceneViewModel {
    const body = buildShopViewModel({
      state,
      menu: this.deps.menu,
      menuLines: this.deps.simulation.menuLines(),
      forecast: this.forecastFor(state),
    });
    const reachable = isShopReachable(state.shopOperations?.phase);
    const wrongPhase = reachable ? undefined : "screen.reason.wrongPhase";
    const notices: SceneNoticeView[] = body.forecast.status === "unavailable"
      ? [{ key: body.forecast.reasonKey, severity: "warning" }]
      : [];
    return {
      id: "shop",
      titleKey: "shop.title",
      loading: this.isLoading(),
      notices,
      actions: [
        action("shop.startService", "shop.action.startService", reachable && body.canStartService, wrongPhase ?? body.disabledReasonKey ?? undefined),
        action("shop.goToResult", "shop.action.goToResult", reachable, wrongPhase),
        action("shop.back", "screen.action.back", true),
      ],
      body,
    };
  }

  private resultView(state: GameState): DayResultSceneViewModel {
    const body = buildDayResultViewModel(state);
    const reachable = isResultReachable(state.shopOperations?.phase);
    return {
      id: "result",
      titleKey: "result.title",
      loading: this.isLoading(),
      notices: body.emptyKey ? [{ key: body.emptyKey, severity: "info" }] : [],
      actions: [
        action("result.endDay", "result.action.endDay", reachable, reachable ? undefined : "screen.reason.wrongPhase"),
        action("result.back", "screen.action.back", true),
      ],
      body,
    };
  }

  private isLoading(): boolean {
    const prefix = `${this.sessionId}:`;
    return [...this.pending.keys()].some((key) => key.startsWith(prefix));
  }
}
