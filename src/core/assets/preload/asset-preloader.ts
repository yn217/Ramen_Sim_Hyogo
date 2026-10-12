import type { AssetMeta, AssetRegistry } from "../asset-registry.js";

/** Injected load port. Image decoding and file/network access live behind it; it must honor the abort signal. */
export interface AssetLoadPort<T> {
  load(asset: AssetMeta, signal: AbortSignal): Promise<T>;
}

export interface AssetPreloaderOptions<T> {
  readonly registry: AssetRegistry;
  readonly loader: AssetLoadPort<T>;
  /** Returns the placeholder value used when neither the asset nor its static alternative can load. */
  readonly placeholder: (id: string, reason: PlaceholderReason) => T;
  /** Optional mapping from an animated asset to a static alternative asset ID (reducedMotion pose). */
  readonly staticAlternative?: (asset: AssetMeta) => string | null;
  /** Concurrent loads per session. Defaults to 2. */
  readonly concurrency?: number;
}

export type PlaceholderReason = "missing_asset" | "load_failed";

export type PreloadSource = "primary" | "static" | "placeholder";

export interface PreloadResult<T> {
  readonly id: string;
  readonly source: PreloadSource;
  readonly value: T;
  readonly reason: PlaceholderReason | null;
}

export interface PreloadRequest {
  readonly id: string;
  /** Higher loads first. Ties keep request order. Defaults to 0. */
  readonly priority?: number;
}

export interface PreloadSummary {
  readonly ready: number;
  readonly fallback: number;
  readonly cancelled: number;
}

export interface PreloadSession {
  readonly id: number;
  readonly cancelled: boolean;
  /** Resolves once every request is ready, fell back, or was cancelled. Never rejects on load failures. */
  readonly done: Promise<PreloadSummary>;
  cancel(): void;
}

interface Task {
  readonly id: string;
  readonly priority: number;
  readonly order: number;
}

class SessionState {
  readonly controllers = new Set<AbortController>();
  queue: Task[] = [];
  running = 0;
  ready = 0;
  fallback = 0;
  cancelled = false;
  finished = false;
  total = 0;
  readonly done: Promise<PreloadSummary>;
  private resolveDone!: (summary: PreloadSummary) => void;
  private rejectDone!: (error: unknown) => void;

  constructor(readonly id: number) {
    this.done = new Promise<PreloadSummary>((resolve, reject) => {
      this.resolveDone = resolve;
      this.rejectDone = reject;
    });
  }

  summary(): PreloadSummary {
    return { ready: this.ready, fallback: this.fallback, cancelled: this.total - this.ready - this.fallback };
  }

  finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.resolveDone(this.summary());
  }

  fail(error: unknown): void {
    if (this.finished) return;
    this.finished = true;
    this.rejectDone(error);
  }
}

/**
 * Priority-ordered, cancellable preloader. Starting a session cancels the previous one:
 * its queued requests are dropped, its in-flight loads are aborted, and any late result is discarded
 * so a stale completion can never overwrite a newer state. Only primary/static results count as ready;
 * placeholders are retried by a later session.
 *
 * Pure orchestration: it does not change game state; it only stores decoded asset handles.
 */
export class AssetPreloader<T> {
  private readonly results = new Map<string, PreloadResult<T>>();
  private readonly concurrency: number;
  private current: SessionState | null = null;
  private nextSessionId = 1;

  constructor(private readonly options: AssetPreloaderOptions<T>) {
    const concurrency = options.concurrency ?? 2;
    if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError("concurrency must be a positive integer");
    this.concurrency = concurrency;
  }

  /** Latest settled result for an ID, if any. */
  get(id: string): PreloadResult<T> | undefined {
    return this.results.get(id);
  }

  /** True when a real (primary or static) asset is ready. Placeholders do not count. */
  isReady(id: string): boolean {
    const result = this.results.get(id);
    return result !== undefined && result.source !== "placeholder";
  }

  startSession(requests: readonly PreloadRequest[]): PreloadSession {
    if (this.current) this.cancelState(this.current);

    const state = new SessionState(this.nextSessionId++);
    this.current = state;

    const merged = new Map<string, Task>();
    requests.forEach((request, order) => {
      const priority = request.priority ?? 0;
      const existing = merged.get(request.id);
      if (existing) {
        if (priority > existing.priority) merged.set(request.id, { id: request.id, priority, order: existing.order });
        return;
      }
      merged.set(request.id, { id: request.id, priority, order });
    });

    const tasks = [...merged.values()].sort((a, b) => b.priority - a.priority || a.order - b.order);
    state.total = tasks.length;
    for (const task of tasks) {
      const cached = this.results.get(task.id);
      if (cached && cached.source !== "placeholder") {
        state.ready += 1;
      } else {
        state.queue.push(task);
      }
    }
    if (state.queue.length > 0) this.pump(state);
    else state.finish();

    return this.handleFor(state);
  }

  /** Cancels the active session, if any. */
  cancel(): void {
    this.current?.controllers.forEach((controller) => controller.abort());
    if (this.current) this.cancelState(this.current);
  }

  private handleFor(state: SessionState): PreloadSession {
    return {
      id: state.id,
      get cancelled() {
        return state.cancelled;
      },
      done: state.done,
      cancel: () => this.cancelState(state),
    };
  }

  private cancelState(state: SessionState): void {
    if (state.cancelled && state.finished) return;
    state.cancelled = true;
    state.queue = [];
    state.controllers.forEach((controller) => controller.abort());
    state.finish();
  }

  private pump(state: SessionState): void {
    while (!state.cancelled && state.running < this.concurrency && state.queue.length > 0) {
      const task = state.queue.shift();
      if (!task) break;
      state.running += 1;
      void this.runTask(state, task)
        .catch((error: unknown) => state.fail(error))
        .finally(() => {
          state.running -= 1;
          this.pump(state);
        });
    }
    if (!state.cancelled && state.queue.length === 0 && state.running === 0) state.finish();
  }

  private async runTask(state: SessionState, task: Task): Promise<void> {
    const controller = new AbortController();
    state.controllers.add(controller);
    try {
      const result = await this.resolveWithFallback(task.id, controller.signal);
      if (state.cancelled || controller.signal.aborted) return;
      this.results.set(task.id, result);
      if (result.source === "placeholder") state.fallback += 1;
      else state.ready += 1;
    } finally {
      state.controllers.delete(controller);
    }
  }

  private async resolveWithFallback(id: string, signal: AbortSignal): Promise<PreloadResult<T>> {
    const resolution = this.options.registry.resolve(id);
    if (!resolution.ok) {
      return { id, source: "placeholder", value: this.options.placeholder(id, "missing_asset"), reason: "missing_asset" };
    }
    const primary = await this.tryLoad(resolution.asset, signal);
    if (primary.ok) return { id, source: "primary", value: primary.value, reason: null };
    if (signal.aborted) return { id, source: "placeholder", value: this.options.placeholder(id, "load_failed"), reason: "load_failed" };

    const alternativeId = this.options.staticAlternative?.(resolution.asset) ?? null;
    if (alternativeId !== null && alternativeId !== id) {
      const alternative = this.options.registry.resolve(alternativeId);
      if (alternative.ok) {
        const loaded = await this.tryLoad(alternative.asset, signal);
        if (loaded.ok) return { id, source: "static", value: loaded.value, reason: "load_failed" };
      }
    }
    return { id, source: "placeholder", value: this.options.placeholder(id, "load_failed"), reason: "load_failed" };
  }

  private async tryLoad(asset: AssetMeta, signal: AbortSignal): Promise<{ ok: true; value: T } | { ok: false }> {
    try {
      const value = await this.options.loader.load(asset, signal);
      return { ok: true, value };
    } catch {
      return { ok: false };
    }
  }
}
