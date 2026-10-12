import { describe, expect, it } from "vitest";
import { createFakeClock, createFrameTimer } from "../../src/core/timing/clock.js";

describe("FakeClock", () => {
  it("advances only when told to and rejects invalid moves", () => {
    const clock = createFakeClock(10);
    expect(clock.now()).toBe(10);
    clock.advance(0.5);
    expect(clock.now()).toBeCloseTo(10.5);
    clock.set(12);
    expect(clock.now()).toBe(12);
    expect(() => clock.advance(-1)).toThrow("invalid_clock_advance");
    expect(() => clock.set(11)).toThrow("clock_must_not_go_backwards");
    expect(() => createFakeClock(Number.NaN)).toThrow("invalid_clock_start");
  });
});

describe("FrameTimer", () => {
  it("reports the seconds elapsed since the previous frame", () => {
    const clock = createFakeClock();
    const timer = createFrameTimer({ clock });
    clock.advance(0.016);
    expect(timer.frame()).toEqual({ deltaSeconds: 0.016, elapsedSeconds: 0.016, paused: false, clamped: false });
    clock.advance(0.05);
    expect(timer.frame().elapsedSeconds).toBeCloseTo(0.066);
  });

  it("clamps a large gap such as a focus loss to maxDeltaSeconds", () => {
    const clock = createFakeClock();
    const timer = createFrameTimer({ clock, maxDeltaSeconds: 0.1 });
    clock.advance(30);
    const step = timer.frame();
    expect(step.deltaSeconds).toBe(0.1);
    expect(step.clamped).toBe(true);
    expect(step.elapsedSeconds).toBe(0.1);
  });

  it("does not advance while paused and does not count paused time on resume", () => {
    const clock = createFakeClock();
    const timer = createFrameTimer({ clock, maxDeltaSeconds: 10 });
    clock.advance(1);
    expect(timer.frame().elapsedSeconds).toBe(1);
    timer.pause();
    clock.advance(5);
    expect(timer.frame()).toEqual({ deltaSeconds: 0, elapsedSeconds: 1, paused: true, clamped: false });
    timer.resume();
    clock.advance(0.5);
    const step = timer.frame();
    expect(step.deltaSeconds).toBe(0.5);
    expect(step.elapsedSeconds).toBeCloseTo(1.5);
    expect(timer.paused).toBe(false);
  });

  it("resync discards the time gap after focus returns", () => {
    const clock = createFakeClock();
    const timer = createFrameTimer({ clock, maxDeltaSeconds: 10 });
    clock.advance(3);
    timer.resync();
    clock.advance(0.2);
    expect(timer.frame().deltaSeconds).toBeCloseTo(0.2);
  });

  it("rejects an invalid max delta", () => {
    expect(() => createFrameTimer({ clock: createFakeClock(), maxDeltaSeconds: 0 })).toThrow("invalid_max_frame_delta");
  });
});
