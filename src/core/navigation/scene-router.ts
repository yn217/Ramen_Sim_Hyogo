/**
 * CORE02 SceneRouter.
 *
 * - Scene IDs follow docs/implementation/gaps/screens.md and the state flow in
 *   docs/implementation/architecture.md.
 * - Transitions are allowed only if the table permits them. Dialogue is entered
 *   from a scene and always exits back to the scene it was entered from
 *   (returnTo), so editor state such as the cooking draft is not discarded by
 *   the conversation itself.
 * - Every successful transition bumps `generation`. Async requests take a
 *   RequestTicket before starting. A response is accepted only if the
 *   generation is unchanged, so a response from a previous screen cannot land
 *   in the new one.
 * - The router owns scene navigation only. It does not own GameState. Modal and
 *   overlay layers live in a ModeStack; navigation is refused while a modal is
 *   open unless the caller explicitly closes the modals.
 */
import { createModeStack, type ModeStack, type ModeStackResult } from "./mode-stack.js";

export const SCENE_IDS = [
  "title",
  "map",
  "procurement",
  "cooking",
  "tasting",
  "recipes",
  "shop",
  "result",
  "quest",
  "dialogue",
] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export type TransitionTable = Readonly<Record<SceneId, readonly SceneId[]>>;

/** Edges from modules.md / architecture.md. `dialogue` has no outgoing edges; it exits only to returnTo. */
export const DEFAULT_TRANSITIONS: TransitionTable = {
  title: ["map"],
  map: ["title", "procurement", "cooking", "recipes", "quest", "dialogue"],
  procurement: ["map"],
  cooking: ["tasting", "shop", "recipes", "map", "dialogue"],
  tasting: ["cooking"],
  recipes: ["map", "cooking"],
  shop: ["result"],
  result: ["map"],
  quest: ["map"],
  dialogue: [],
};

export interface SceneFrame {
  readonly sceneId: SceneId;
  /** Only set on a dialogue frame: the scene to return to. */
  readonly returnTo?: SceneId;
}

export type NavigationErrorCode =
  | "unknown_scene"
  | "transition_not_allowed"
  | "modal_open"
  | "no_return_target"
  | "return_target_mismatch";

export type NavigationResult =
  | { ok: true; scene: SceneId; generation: number }
  | { ok: false; code: NavigationErrorCode };

export interface NavigateOptions {
  /** Close open modals and overlays before navigating. Default false. */
  closeModals?: boolean;
}

export interface RequestTicket {
  readonly sceneId: SceneId;
  readonly generation: number;
}

export type AcceptResult<T> = { ok: true; value: T } | { ok: false; code: "stale_response" };

export interface SceneRouterOptions {
  initial?: SceneId;
  table?: TransitionTable;
}

export class SceneRouter {
  private readonly table: TransitionTable;
  /** Base frame is always present; dialogue frames sit above it. */
  private readonly stack: SceneFrame[];
  private readonly modeStack: ModeStack = createModeStack();
  private currentGeneration = 0;

  constructor(options: SceneRouterOptions = {}) {
    this.table = options.table ?? DEFAULT_TRANSITIONS;
    const initial = options.initial ?? "title";
    if (!isSceneId(initial)) throw new Error("unknown_scene");
    this.stack = [{ sceneId: initial }];
  }

  get scene(): SceneId {
    return this.top().sceneId;
  }

  get generation(): number {
    return this.currentGeneration;
  }

  get frames(): readonly SceneFrame[] {
    return [...this.stack];
  }

  get modes(): ModeStack {
    return this.modeStack;
  }

  canNavigate(to: SceneId): boolean {
    return this.checkTransition(to, false) === undefined;
  }

  navigate(to: SceneId, options: NavigateOptions = {}): NavigationResult {
    if (!isSceneId(to)) return { ok: false, code: "unknown_scene" };
    const blocked = this.checkTransition(to, options.closeModals === true);
    if (blocked) return { ok: false, code: blocked };

    if (options.closeModals) this.modeStack.clear();
    if (this.top().sceneId === "dialogue") this.stack.pop();
    if (to === "dialogue") {
      this.stack.push({ sceneId: "dialogue", returnTo: this.top().sceneId });
    } else {
      this.stack[this.stack.length - 1] = { sceneId: to };
    }
    this.currentGeneration += 1;
    return { ok: true, scene: to, generation: this.currentGeneration };
  }

  /** Returns from dialogue to the scene it was entered from. */
  returnFromDialogue(): NavigationResult {
    const current = this.top();
    if (current.sceneId !== "dialogue") return { ok: false, code: "transition_not_allowed" };
    if (!current.returnTo) return { ok: false, code: "no_return_target" };
    return this.navigate(current.returnTo, { closeModals: true });
  }

  pushModal(id: string): ModeStackResult {
    return this.modeStack.push({ kind: "modal", id, backdrop: "opaque" });
  }

  pushOverlay(id: string): ModeStackResult {
    return this.modeStack.push({ kind: "overlay", id, pointer: "passthrough" });
  }

  popLayer(id: string): ModeStackResult {
    return this.modeStack.pop(id);
  }

  /** Captures the current scene and generation for an async request. */
  ticket(): RequestTicket {
    return { sceneId: this.scene, generation: this.currentGeneration };
  }

  isCurrent(ticket: RequestTicket): boolean {
    return ticket.generation === this.currentGeneration && ticket.sceneId === this.scene;
  }

  /** Accepts a late response only if it still belongs to the current generation. */
  accept<T>(ticket: RequestTicket, value: T): AcceptResult<T> {
    return this.isCurrent(ticket) ? { ok: true, value } : { ok: false, code: "stale_response" };
  }

  private top(): SceneFrame {
    return this.stack[this.stack.length - 1]!;
  }

  private checkTransition(to: SceneId, closeModals: boolean): NavigationErrorCode | undefined {
    const current = this.top();
    if (!closeModals && this.modeStack.hasModal) return "modal_open";
    if (current.sceneId === "dialogue") {
      if (!current.returnTo) return "no_return_target";
      return to === current.returnTo ? undefined : "return_target_mismatch";
    }
    return this.table[current.sceneId].includes(to) ? undefined : "transition_not_allowed";
  }
}

export function isSceneId(value: string): value is SceneId {
  return (SCENE_IDS as readonly string[]).includes(value);
}

/**
 * Structural checks for a transition table: every scene is reachable from the
 * start scene, every scene except title and dialogue can reach "map" (no
 * soft-lock), and dialogue is entered from at least one scene. Returns issue codes.
 */
export function validateTransitionTable(table: TransitionTable, start: SceneId = "title"): string[] {
  const issues: string[] = [];
  const reach = (from: SceneId): Set<SceneId> => {
    const seen = new Set<SceneId>([from]);
    const work: SceneId[] = [from];
    while (work.length > 0) {
      const node = work.pop()!;
      for (const to of table[node] ?? []) {
        if (!seen.has(to)) {
          seen.add(to);
          work.push(to);
        }
      }
    }
    return seen;
  };
  const fromStart = reach(start);
  for (const scene of SCENE_IDS) {
    if (!fromStart.has(scene)) issues.push(`unreachable:${scene}`);
  }
  for (const scene of SCENE_IDS) {
    if (scene === "dialogue" || scene === "title") continue;
    if (!reach(scene).has("map")) issues.push(`softlock:${scene}`);
  }
  if (!SCENE_IDS.some((scene) => scene !== "dialogue" && table[scene].includes("dialogue"))) {
    issues.push("dialogue_unreachable");
  }
  return issues;
}
