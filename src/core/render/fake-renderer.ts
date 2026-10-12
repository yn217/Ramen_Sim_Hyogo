import type { Insets, ViewportLayout, WindowSize } from "../../ui/layout/game-viewport.js";
import { buildDrawCommands, toWindowCommands, type DrawCommand, type RenderViewModel, type ViewportPort, type WindowDrawCommand } from "./draw-commands.js";
import { RenderGeneration } from "./generation.js";
import {
  toLogicalPointerEvent,
  type LogicalPointerEvent,
  type LogicalPointerListener,
  type RendererAdapter,
  type RendererState,
  type WindowPointerInput,
} from "./renderer-adapter.js";

/**
 * Headless RendererAdapter for tests. It draws nothing; it records what a real adapter would draw.
 * Uses the same builder, generation gate, and pointer conversion as a real adapter, so tests
 * exercise the shared rules rather than a copy of them.
 */

export interface FakeHost {
  readonly id: string;
}

export type FakeRenderCall =
  | { readonly kind: "mount"; readonly hostId: string }
  | { readonly kind: "unmount" }
  | { readonly kind: "frame"; readonly generation: number; readonly commandCount: number }
  | { readonly kind: "resize"; readonly scale: number }
  | { readonly kind: "destroy" };

export class FakeRenderer implements RendererAdapter<FakeHost> {
  private currentState: RendererState = "idle";
  private host: FakeHost | null = null;
  private viewModel: RenderViewModel | null = null;
  private layout: ViewportLayout | null = null;
  private readonly loadedAssetIds = new Set<string>();
  private readonly gate = new RenderGeneration();
  private readonly listeners = new Set<LogicalPointerListener>();

  /** Every call the adapter made to its (fake) drawing surface, in order. */
  readonly calls: FakeRenderCall[] = [];
  /** Commands from the most recent frame, in logical space. */
  lastFrame: readonly DrawCommand[] = [];
  /** The same frame mapped to window px through the current layout. */
  lastWindowFrame: readonly WindowDrawCommand[] = [];
  /** Number of calls dropped because they were stale, out of order, or after destroy/unmount. */
  ignoredCalls = 0;

  constructor(private readonly viewport: ViewportPort) {}

  get state(): RendererState {
    return this.currentState;
  }

  mount(host: FakeHost): void {
    if (this.currentState !== "idle") {
      this.ignoredCalls += 1;
      return;
    }
    this.host = host;
    this.currentState = "mounted";
    this.calls.push({ kind: "mount", hostId: host.id });
    this.layout ??= this.viewport.layout({ width: 1280, height: 720 });
    this.draw();
  }

  unmount(): void {
    if (this.currentState !== "mounted") {
      this.ignoredCalls += 1;
      return;
    }
    this.host = null;
    this.currentState = "idle";
    this.calls.push({ kind: "unmount" });
  }

  setViewModel(viewModel: RenderViewModel): void {
    if (this.currentState === "destroyed") {
      this.ignoredCalls += 1;
      return;
    }
    const sceneChanged = viewModel.generation !== this.gate.current;
    if (!this.gate.admit(viewModel.generation)) {
      this.ignoredCalls += 1;
      return;
    }
    if (sceneChanged) this.loadedAssetIds.clear();
    this.viewModel = viewModel;
    this.draw();
  }

  notifyAssetsLoaded(generation: number, assetIds: readonly string[]): void {
    if (this.currentState === "destroyed" || !this.gate.isCurrent(generation)) {
      this.ignoredCalls += 1;
      return;
    }
    for (const assetId of assetIds) this.loadedAssetIds.add(assetId);
    this.draw();
  }

  resize(window: WindowSize, safeAreaInsets?: Insets): ViewportLayout | null {
    if (this.currentState === "destroyed") {
      this.ignoredCalls += 1;
      return null;
    }
    const layout = this.viewport.layout(window, safeAreaInsets);
    this.layout = layout;
    this.calls.push({ kind: "resize", scale: layout.scale });
    this.draw();
    return layout;
  }

  onPointer(listener: LogicalPointerListener): () => void {
    if (this.currentState === "destroyed") return () => undefined;
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy(): void {
    if (this.currentState === "destroyed") return;
    this.currentState = "destroyed";
    this.host = null;
    this.viewModel = null;
    this.layout = null;
    this.loadedAssetIds.clear();
    this.listeners.clear();
    this.lastFrame = [];
    this.lastWindowFrame = [];
    this.calls.push({ kind: "destroy" });
  }

  /**
   * Test helper: simulates the engine delivering a pointer event. Dropped unless mounted.
   * Returns the logical event that listeners received, or null if it was dropped.
   */
  injectPointer(input: WindowPointerInput): LogicalPointerEvent | null {
    if (this.currentState !== "mounted" || !this.layout) {
      this.ignoredCalls += 1;
      return null;
    }
    const event = toLogicalPointerEvent(input, this.viewport, this.layout);
    for (const listener of [...this.listeners]) listener(event);
    return event;
  }

  get listenerCount(): number {
    return this.listeners.size;
  }

  get hostId(): string | null {
    return this.host?.id ?? null;
  }

  private draw(): void {
    if (this.currentState !== "mounted" || !this.viewModel || !this.layout) return;
    const commands = buildDrawCommands(this.viewModel, this.loadedAssetIds);
    this.lastFrame = commands;
    this.lastWindowFrame = toWindowCommands(commands, this.viewport, this.layout);
    this.calls.push({ kind: "frame", generation: this.viewModel.generation, commandCount: commands.length });
  }
}
