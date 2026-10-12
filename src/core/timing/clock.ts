/**
 * CORE03 clock primitives (module-registry: src/core/timing, Clock).
 *
 * - Engine-independent: no timers, no DOM, no renderer. The host supplies the
 *   monotonic source (seconds) and the frame loop calls `frame()`.
 * - Real time is seconds. Game days (GameCalendar, DAY01) are a separate clock
 *   and must never be derived from `elapsedSeconds` here.
 * - Focus loss / long stalls are clamped: a frame never advances more than
 *   `maxDeltaSeconds`, and `resync()` (call on focus regain) discards the gap.
 */

/** Monotonic time source in seconds. */
export interface Clock {
  now(): number;
}

export interface FakeClock extends Clock {
  advance(seconds: number): void;
  set(seconds: number): void;
}

/** Deterministic clock for tests and headless runs. */
export function createFakeClock(startSeconds = 0): FakeClock {
  if (!Number.isFinite(startSeconds)) throw new Error("invalid_clock_start");
  let current = startSeconds;
  return {
    now: () => current,
    advance(seconds: number) {
      if (!Number.isFinite(seconds) || seconds < 0) throw new Error("invalid_clock_advance");
      current += seconds;
    },
    set(seconds: number) {
      if (!Number.isFinite(seconds) || seconds < current) throw new Error("clock_must_not_go_backwards");
      current = seconds;
    },
  };
}

export const DEFAULT_MAX_FRAME_DELTA_SECONDS = 0.1;

export interface FrameStep {
  /** Seconds to advance animations this frame; 0 while paused. Always in [0, maxDeltaSeconds]. */
  deltaSeconds: number;
  /** Unpaused seconds accumulated since creation (UI/animation time only). */
  elapsedSeconds: number;
  paused: boolean;
  /** True when the raw gap was larger than maxDeltaSeconds and got clamped. */
  clamped: boolean;
}

export interface FrameTimer {
  frame(): FrameStep;
  pause(): void;
  resume(): void;
  /** Call on focus regain / visibility change: the time gap since the last frame is dropped. */
  resync(): void;
  readonly paused: boolean;
}

export interface FrameTimerOptions {
  clock: Clock;
  maxDeltaSeconds?: number;
}

export function createFrameTimer(options: FrameTimerOptions): FrameTimer {
  const maxDelta = options.maxDeltaSeconds ?? DEFAULT_MAX_FRAME_DELTA_SECONDS;
  if (!Number.isFinite(maxDelta) || maxDelta <= 0) throw new Error("invalid_max_frame_delta");
  const clock = options.clock;
  let lastTime = clock.now();
  let elapsed = 0;
  let paused = false;

  return {
    get paused() { return paused; },
    frame(): FrameStep {
      const now = clock.now();
      const raw = Math.max(0, now - lastTime);
      lastTime = now;
      if (paused) return { deltaSeconds: 0, elapsedSeconds: elapsed, paused, clamped: false };
      const clamped = raw > maxDelta;
      const delta = clamped ? maxDelta : raw;
      elapsed += delta;
      return { deltaSeconds: delta, elapsedSeconds: elapsed, paused, clamped };
    },
    pause() {
      paused = true;
    },
    resume() {
      if (!paused) return;
      paused = false;
      lastTime = clock.now();
    },
    resync() {
      lastTime = clock.now();
    },
  };
}
