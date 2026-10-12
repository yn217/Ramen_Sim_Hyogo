import type { Insets, LogicalPoint, ViewportLayout, WindowSize } from "../../ui/layout/game-viewport.js";
import type { RenderViewModel, ViewportPort } from "./draw-commands.js";

/**
 * RENDER01 RendererAdapter contract.
 *
 * Engine-neutral boundary. A concrete adapter (for example the PixiJS one used by PlatingCanvas)
 * implements this interface and nothing else in the app depends on the engine.
 *
 * Rules:
 * - The adapter displays a ViewModel. It holds no domain state and has no authority over it.
 * - Pointer input leaves the adapter as LOGICAL-space events. Turning them into domain commands
 *   is the caller's job; the adapter never consumes ingredients or changes a recipe.
 * - Transparent overlays must not capture pointer input. Enforced by the types in draw-commands.ts
 *   (only ingredient and gizmo layers are `interactive`).
 * - Calls after `destroy()` (and most calls after `unmount()`) are ignored, not thrown.
 * - Asset-load completions are tagged with the generation they were started for and are dropped
 *   when that generation is no longer the newest.
 */

export type RendererState = "idle" | "mounted" | "destroyed";

export type PointerPhase = "down" | "move" | "up" | "cancel";

/** Raw pointer from the engine, in window CSS px relative to the render container's top-left. */
export interface WindowPointerInput {
  readonly phase: PointerPhase;
  readonly windowPoint: LogicalPoint;
  readonly pointerId: number;
}

/** Pointer event in the fixed logical canvas space (for example 1920x1080). No domain meaning. */
export interface LogicalPointerEvent {
  readonly phase: PointerPhase;
  readonly point: LogicalPoint;
  readonly pointerId: number;
}

export type LogicalPointerListener = (event: LogicalPointerEvent) => void;

/** Window px -> logical px via the same viewport layout that drew the frame, so drags stay consistent. */
export function toLogicalPointerEvent(
  input: WindowPointerInput,
  viewport: Pick<ViewportPort, "windowToLogical">,
  layout: ViewportLayout,
): LogicalPointerEvent {
  if (!isPhase(input.phase)) throw new RangeError("invalid_pointer_phase");
  if (!Number.isFinite(input.windowPoint.x) || !Number.isFinite(input.windowPoint.y)) throw new RangeError("invalid_pointer_point");
  if (!Number.isSafeInteger(input.pointerId)) throw new RangeError("invalid_pointer_id");
  return {
    phase: input.phase,
    point: viewport.windowToLogical(input.windowPoint, layout),
    pointerId: input.pointerId,
  };
}

export interface RendererAdapter<THost = unknown> {
  readonly state: RendererState;
  /** Attaches to a host container. Idle -> mounted. Ignored when destroyed or already mounted. */
  mount(host: THost): void;
  /** Detaches from the host and stops drawing. Mounted -> idle. Keeps the last ViewModel for a later mount. */
  unmount(): void;
  /**
   * Replaces the displayed ViewModel. Ignored when its generation is older than the newest one already admitted.
   * A newer generation resets asset-load state for the new scene.
   */
  setViewModel(viewModel: RenderViewModel): void;
  /** Reports assets finished loading for a generation. Ignored unless that generation is the current one. */
  notifyAssetsLoaded(generation: number, assetIds: readonly string[]): void;
  /** Recomputes the viewport layout for a window size. Returns null when destroyed. */
  resize(window: WindowSize, safeAreaInsets?: Insets): ViewportLayout | null;
  /** Subscribes to logical pointer events. The returned function is idempotent. */
  onPointer(listener: LogicalPointerListener): () => void;
  /** Releases everything. Terminal: later calls are ignored. Idempotent. */
  destroy(): void;
}

function isPhase(value: unknown): value is PointerPhase {
  return value === "down" || value === "move" || value === "up" || value === "cancel";
}
