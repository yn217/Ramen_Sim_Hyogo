import { describe, expect, it } from "vitest";
import { createAnimationScheduler, type AnimationOutcome, type AnimationSession, type ScheduleResult } from "../../src/core/timing/animation-scheduler.js";

const handleOf = (result: ScheduleResult) => {
  if (!result.ok) throw new Error(`unexpected ${result.code}`);
  return result.handle;
};

function recorder() {
  const progress: number[] = [];
  const ends: AnimationOutcome[] = [];
  return {
    progress,
    ends,
    spec: {
      durationSeconds: 1,
      onUpdate: (value: number) => progress.push(value),
      onEnd: (outcome: AnimationOutcome) => ends.push(outcome),
    },
  };
}

describe("AnimationScheduler", () => {
  it("reports progress and calls onEnd exactly once on natural completion", () => {
    const scheduler = createAnimationScheduler();
    const session = scheduler.openSession("cooking");
    const rec = recorder();
    handleOf(scheduler.schedule(session, rec.spec));
    scheduler.update(0.5);
    expect(rec.progress).toEqual([0.5]);
    scheduler.update(0.5);
    scheduler.update(1);
    expect(rec.progress).toEqual([0.5, 1]);
    expect(rec.ends).toEqual(["completed"]);
    expect(scheduler.activeCount).toBe(0);
  });

  it("honours the delay before playback starts", () => {
    const scheduler = createAnimationScheduler();
    const session = scheduler.openSession("s");
    const rec = recorder();
    handleOf(scheduler.schedule(session, { ...rec.spec, delaySeconds: 0.5 }));
    scheduler.update(0.4);
    expect(rec.progress).toEqual([]);
    scheduler.update(0.6);
    expect(rec.progress).toEqual([0.5]);
    scheduler.update(0.5);
    expect(rec.ends).toEqual(["completed"]);
  });

  it("skip jumps to the final frame and reports skipped once", () => {
    const scheduler = createAnimationScheduler();
    const session = scheduler.openSession("s");
    const rec = recorder();
    const handle = handleOf(scheduler.schedule(session, rec.spec));
    expect(scheduler.skip(handle)).toEqual({ ok: true });
    scheduler.update(10);
    expect(rec.progress).toEqual([1]);
    expect(rec.ends).toEqual(["skipped"]);
    expect(scheduler.skip(handle)).toEqual({ ok: false, code: "unknown_handle" });
  });

  it("cancel stops the animation with no callbacks at all", () => {
    const scheduler = createAnimationScheduler();
    const session = scheduler.openSession("s");
    const rec = recorder();
    const handle = handleOf(scheduler.schedule(session, rec.spec));
    scheduler.update(0.3);
    expect(scheduler.cancel(handle)).toEqual({ ok: true });
    scheduler.update(5);
    expect(rec.progress).toEqual([0.3]);
    expect(rec.ends).toEqual([]);
    expect(scheduler.isActive(handle)).toBe(false);
  });

  it("cancelSession invalidates every pending callback of the old session, even when time later passes", () => {
    const scheduler = createAnimationScheduler();
    const oldScreen = scheduler.openSession("shop");
    const newScreen = scheduler.openSession("result");
    const oldA = recorder();
    const oldB = recorder();
    const fresh = recorder();
    handleOf(scheduler.schedule(oldScreen, oldA.spec));
    handleOf(scheduler.schedule(oldScreen, { ...oldB.spec, delaySeconds: 0.2 }));
    handleOf(scheduler.schedule(newScreen, fresh.spec));

    expect(scheduler.cancelSession(oldScreen)).toEqual({ ok: true, dropped: 2 });
    expect(scheduler.isSessionOpen(oldScreen)).toBe(false);
    scheduler.update(2);

    expect(oldA.progress).toEqual([]);
    expect(oldA.ends).toEqual([]);
    expect(oldB.progress).toEqual([]);
    expect(oldB.ends).toEqual([]);
    expect(fresh.ends).toEqual(["completed"]);
  });

  it("a callback that cancels its own session stops a sibling's callback in the same update", () => {
    const scheduler = createAnimationScheduler();
    const session: AnimationSession = scheduler.openSession("s");
    const sibling = recorder();
    handleOf(scheduler.schedule(session, {
      durationSeconds: 0.5,
      onEnd: () => scheduler.cancelSession(session),
    }));
    handleOf(scheduler.schedule(session, sibling.spec));
    scheduler.update(1);
    expect(sibling.progress).toEqual([]);
    expect(sibling.ends).toEqual([]);
  });

  it("rejects unknown sessions, invalid specs and invalid deltas without side effects", () => {
    const scheduler = createAnimationScheduler();
    const closed = scheduler.openSession("closed");
    scheduler.cancelSession(closed);
    expect(scheduler.schedule(closed, { durationSeconds: 1 })).toEqual({ ok: false, code: "unknown_session" });

    const live = scheduler.openSession("live");
    expect(scheduler.schedule(live, { durationSeconds: 0 })).toEqual({ ok: false, code: "invalid_animation_spec" });
    expect(scheduler.schedule(live, { durationSeconds: 1, delaySeconds: -1 })).toEqual({ ok: false, code: "invalid_animation_spec" });
    expect(scheduler.update(-0.1)).toEqual({ ok: false, code: "invalid_delta" });
    expect(scheduler.update(Number.NaN)).toEqual({ ok: false, code: "invalid_delta" });
    expect(scheduler.activeCount).toBe(0);
  });

  it("skipSession finishes every live animation of the session in scheduling order", () => {
    const scheduler = createAnimationScheduler();
    const session = scheduler.openSession("s");
    const first = recorder();
    const second = recorder();
    handleOf(scheduler.schedule(session, first.spec));
    handleOf(scheduler.schedule(session, second.spec));
    expect(scheduler.skipSession(session)).toEqual({ ok: true });
    expect(first.ends).toEqual(["skipped"]);
    expect(second.ends).toEqual(["skipped"]);
    expect(scheduler.activeCount).toBe(0);
  });

  it("the domain result is the same whether the effect completes, is skipped, or is cancelled", () => {
    // The purchase is committed once through CORE01, outside the scheduler, before the visual plays.
    const runScenario = (action: "complete" | "skip" | "cancel"): { cash: number; stock: number } => {
      const domain = { cash: 100, stock: 0 };
      const scheduler = createAnimationScheduler();
      const session = scheduler.openSession("procurement");
      const handle = handleOf(scheduler.schedule(session, { durationSeconds: 1 }));
      domain.cash -= 20;
      domain.stock += 2;
      if (action === "complete") scheduler.update(1);
      if (action === "skip") scheduler.skip(handle);
      if (action === "cancel") scheduler.cancel(handle);
      return domain;
    };
    const expected = runScenario("complete");
    expect(runScenario("skip")).toEqual(expected);
    expect(runScenario("cancel")).toEqual(expected);
  });
});
