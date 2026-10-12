/**
 * CORE03 AnimationScheduler.
 *
 * Contract:
 * - Animations are visual only. The scheduler holds no domain state and never
 *   reads or writes GameState. Domain changes are committed through CORE01
 *   commands, independently of whether an animation completes, is skipped, or
 *   is cancelled, so the final domain state is identical in all three cases.
 * - Work is grouped into sessions (one per screen/scene entry). `cancelSession`
 *   invalidates every pending callback of that session at once: no `onUpdate`
 *   or `onEnd` runs afterwards, even if the animation would have finished.
 * - `skip` jumps the animation to its final frame and calls `onEnd("skipped")`
 *   once. `cancel` stops it and calls nothing.
 * - Callbacks are guarded by the handle's cancellation token, so re-entrant
 *   cancels from inside a callback cannot fire a stale callback.
 * - Time is advanced only through `update(deltaSeconds)` (fed by FrameTimer),
 *   never by real timers, so tests and headless runs are deterministic.
 */

export type AnimationOutcome = "completed" | "skipped";

export interface AnimationSession {
  readonly id: number;
  readonly label: string;
}

export interface AnimationSpec {
  /** Seconds of playback after the optional delay. Must be > 0 and finite. */
  durationSeconds: number;
  /** Seconds to wait before playback starts. Defaults to 0. */
  delaySeconds?: number;
  /** Visual progress in [0, 1]. Never called after cancellation or session invalidation. */
  onUpdate?: (progress: number) => void;
  /** Called exactly once for completed or skipped animations. */
  onEnd?: (outcome: AnimationOutcome) => void;
}

export interface AnimationHandle {
  readonly id: number;
  readonly sessionId: number;
}

export type AnimationSchedulerResult =
  | { ok: true }
  | { ok: false; code: "unknown_handle" | "unknown_session" | "invalid_animation_spec" | "invalid_delta" };

export type ScheduleResult =
  | { ok: true; handle: AnimationHandle }
  | { ok: false; code: "unknown_session" | "invalid_animation_spec" };

export interface AnimationScheduler {
  openSession(label: string): AnimationSession;
  schedule(session: AnimationSession, spec: AnimationSpec): ScheduleResult;
  /** Advances all live animations by a non-negative finite delta (seconds). */
  update(deltaSeconds: number): AnimationSchedulerResult;
  /** Stops one animation without calling any callback. */
  cancel(handle: AnimationHandle): AnimationSchedulerResult;
  /** Finishes one animation now: onUpdate(1) then onEnd("skipped"). */
  skip(handle: AnimationHandle): AnimationSchedulerResult;
  /** Skips every live animation of a session, in scheduling order. */
  skipSession(session: AnimationSession): AnimationSchedulerResult;
  /** Invalidates the session and all its pending callbacks. Returns the number of animations dropped. */
  cancelSession(session: AnimationSession): { ok: true; dropped: number } | { ok: false; code: "unknown_session" };
  isActive(handle: AnimationHandle): boolean;
  isSessionOpen(session: AnimationSession): boolean;
  readonly activeCount: number;
}

interface LiveAnimation {
  id: number;
  sessionId: number;
  spec: AnimationSpec;
  delayRemaining: number;
  playedSeconds: number;
  /** Cancellation token: flipped on cancel/skip/session invalidation; callbacks check it. */
  alive: boolean;
}

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isNonNegativeFinite(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

export function createAnimationScheduler(): AnimationScheduler {
  let nextSessionId = 1;
  let nextAnimationId = 1;
  const openSessions = new Map<number, AnimationSession>();
  const live: LiveAnimation[] = [];

  const finish = (animation: LiveAnimation, outcome: AnimationOutcome): void => {
    if (!animation.alive) return;
    animation.alive = false;
    const index = live.indexOf(animation);
    if (index >= 0) live.splice(index, 1);
    animation.spec.onUpdate?.(1);
    animation.spec.onEnd?.(outcome);
  };

  const find = (handle: AnimationHandle): LiveAnimation | undefined =>
    live.find((animation) => animation.id === handle.id && animation.sessionId === handle.sessionId);

  return {
    get activeCount() { return live.length; },

    openSession(label: string): AnimationSession {
      const session: AnimationSession = { id: nextSessionId++, label };
      openSessions.set(session.id, session);
      return session;
    },

    schedule(session, spec) {
      if (!openSessions.has(session.id)) return { ok: false, code: "unknown_session" };
      if (!isPositiveFinite(spec.durationSeconds)) return { ok: false, code: "invalid_animation_spec" };
      const delay = spec.delaySeconds ?? 0;
      if (!isNonNegativeFinite(delay)) return { ok: false, code: "invalid_animation_spec" };
      const animation: LiveAnimation = {
        id: nextAnimationId++,
        sessionId: session.id,
        spec,
        delayRemaining: delay,
        playedSeconds: 0,
        alive: true,
      };
      live.push(animation);
      return { ok: true, handle: { id: animation.id, sessionId: session.id } };
    },

    update(deltaSeconds) {
      if (!isNonNegativeFinite(deltaSeconds)) return { ok: false, code: "invalid_delta" };
      // Snapshot: callbacks may schedule, cancel, or skip other animations.
      for (const animation of [...live]) {
        if (!animation.alive) continue;
        let remaining = deltaSeconds;
        if (animation.delayRemaining > 0) {
          const used = Math.min(animation.delayRemaining, remaining);
          animation.delayRemaining -= used;
          remaining -= used;
        }
        if (remaining <= 0) continue;
        animation.playedSeconds += remaining;
        const duration = animation.spec.durationSeconds;
        if (animation.playedSeconds >= duration) {
          finish(animation, "completed");
        } else if (animation.alive) {
          animation.spec.onUpdate?.(animation.playedSeconds / duration);
        }
      }
      return { ok: true };
    },

    cancel(handle) {
      const animation = find(handle);
      if (!animation) return { ok: false, code: "unknown_handle" };
      animation.alive = false;
      live.splice(live.indexOf(animation), 1);
      return { ok: true };
    },

    skip(handle) {
      const animation = find(handle);
      if (!animation) return { ok: false, code: "unknown_handle" };
      finish(animation, "skipped");
      return { ok: true };
    },

    skipSession(session) {
      if (!openSessions.has(session.id)) return { ok: false, code: "unknown_session" };
      for (const animation of live.filter((a) => a.sessionId === session.id)) finish(animation, "skipped");
      return { ok: true };
    },

    cancelSession(session) {
      if (!openSessions.has(session.id)) return { ok: false, code: "unknown_session" };
      openSessions.delete(session.id);
      let dropped = 0;
      for (const animation of [...live]) {
        if (animation.sessionId !== session.id) continue;
        animation.alive = false;
        live.splice(live.indexOf(animation), 1);
        dropped++;
      }
      return { ok: true, dropped };
    },

    isActive(handle) {
      return find(handle) !== undefined;
    },

    isSessionOpen(session) {
      return openSessions.has(session.id);
    },
  };
}
