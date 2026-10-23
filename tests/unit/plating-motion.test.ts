import type { Application, Ticker } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { startPlatingMotion, type PlatingMotionPose } from '../../src/ui/cooking/plating-motion.js';

function harness() {
  const listeners = new Set<(ticker: Ticker) => void>();
  const add = vi.fn((listener: (ticker: Ticker) => void) => listeners.add(listener));
  const remove = vi.fn((listener: (ticker: Ticker) => void) => listeners.delete(listener));
  const app = { ticker: { add, remove } } as unknown as Pick<Application, 'ticker'>;
  return {
    app, add, remove, listeners,
    step(deltaMS: number) {
      for (const listener of [...listeners]) listener({ deltaMS } as Ticker);
    },
  };
}

const from = Object.freeze({ x: 0.1, y: 0.2, rotationDeg: 350, scale: 0.5 });
const to = Object.freeze({ x: 0.9, y: 0.8, rotationDeg: 10, scale: 1.5 });

describe('CFX017 plating motion', () => {
  it('starts at from and smoothly interpolates normalized poses via the shortest rotation', () => {
    const h = harness();
    const apply = vi.fn();
    startPlatingMotion(h.app, from, to, apply);
    expect(apply).toHaveBeenLastCalledWith(from);
    expect(apply.mock.calls[0]![0]).not.toBe(from);
    for (let i = 0; i < 4; i++) h.step(25);
    expect(apply).toHaveBeenLastCalledWith({ x: 0.225, y: 0.29375, rotationDeg: 353.125, scale: 0.65625 });
    for (let i = 0; i < 4; i++) h.step(25);
    const midpoint = apply.mock.lastCall![0] as PlatingMotionPose;
    expect(midpoint.x).toBeCloseTo(0.5);
    expect(midpoint.y).toBeCloseTo(0.5);
    expect(midpoint.rotationDeg).toBe(360);
    expect(midpoint.scale).toBe(1);
  });

  it('ends at the exact target once, releases the ticker, and makes cancellation idempotent', () => {
    const h = harness();
    const apply = vi.fn();
    const onComplete = vi.fn();
    const cancel = startPlatingMotion(h.app, from, to, apply, { onComplete });
    for (let i = 0; i < 16; i++) h.step(25);
    expect(apply).toHaveBeenLastCalledWith(to);
    expect(apply.mock.lastCall![0]).not.toBe(to);
    const count = apply.mock.calls.length;
    cancel();
    cancel();
    h.step(25);
    expect(apply).toHaveBeenCalledTimes(count);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(h.remove).toHaveBeenCalledTimes(1);
    expect(h.listeners.size).toBe(0);
  });

  it('cancels midway to the exact target and ignores a stale ticker callback', () => {
    const h = harness();
    const apply = vi.fn();
    const onComplete = vi.fn();
    const cancel = startPlatingMotion(h.app, from, to, apply, { onComplete });
    const stale = [...h.listeners][0]!;
    h.step(25);
    cancel();
    expect(apply).toHaveBeenLastCalledWith(to);
    const count = apply.mock.calls.length;
    cancel();
    stale({ deltaMS: 34 } as Ticker);
    expect(apply).toHaveBeenCalledTimes(count);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(h.remove).toHaveBeenCalledTimes(1);
    expect(h.listeners.size).toBe(0);
  });

  it('completes reduced motion immediately without registering a ticker', () => {
    const h = harness();
    const apply = vi.fn();
    const onComplete = vi.fn();
    const cancel = startPlatingMotion(h.app, from, to, apply, { reducedMotion: true, onComplete });
    expect(apply.mock.calls.map(([pose]) => pose)).toEqual([from, to]);
    cancel();
    expect(apply).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(h.add).not.toHaveBeenCalled();
    expect(h.remove).not.toHaveBeenCalled();
  });

  it('ignores invalid or negative deltas and bounds suspension progress to 34ms', () => {
    const h = harness();
    const apply = vi.fn();
    const cancel = startPlatingMotion(h.app, from, to, apply);
    for (const delta of [NaN, Infinity, -Infinity, -100, 0]) h.step(delta);
    expect(apply).toHaveBeenLastCalledWith(from);
    h.step(60_000);
    const eased = (34 / 400) ** 2 * (3 - 2 * 34 / 400);
    expect(apply.mock.lastCall![0].x).toBeCloseTo(from.x + (to.x - from.x) * eased);
    expect(h.listeners.size).toBe(1);
    cancel();
  });

  it('isolates inputs from callback mutations and takes the reverse shortest rotation', () => {
    const h = harness();
    const poses: PlatingMotionPose[] = [];
    const cancel = startPlatingMotion(h.app, to, from, pose => {
      poses.push({ ...pose });
      pose.x = 999;
      pose.rotationDeg = 999;
    });
    for (let i = 0; i < 8; i++) h.step(25);
    expect(poses.at(-1)!.rotationDeg).toBe(0);
    cancel();
    expect(poses.at(-1)).toEqual(from);
    expect(from).toEqual({ x: 0.1, y: 0.2, rotationDeg: 350, scale: 0.5 });
    expect(to).toEqual({ x: 0.9, y: 0.8, rotationDeg: 10, scale: 1.5 });
  });
});
