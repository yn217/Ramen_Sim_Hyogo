import { describe, expect, it, vi } from "vitest";
import { Container, type Application, type Ticker } from "pixi.js";
import { easeTastingCamera, mapTastingSteamAnchor, startTastingReveal, tastingCameraPanForViewport, tastingCameraPoseAt, tastingSteamPoseAt } from "../../src/ui/cooking/tasting-reveal-fx.js";

describe("tasting reveal Pixi effects", () => {
  it("maps normalized bowl anchors into the Pixi logical viewport", () => {
    expect(mapTastingSteamAnchor({ x: 0.25, y: 0.6 }, { width: 800, height: 600 })).toEqual({ x: 200, y: 360 });
    expect(() => mapTastingSteamAnchor({ x: 1.1, y: 0.5 }, { width: 800, height: 600 })).toThrow("invalid_tasting_steam_anchor");
  });

  it("eases the camera to its final zoom/pan without changing the base at time zero", () => {
    expect(easeTastingCamera(0)).toBe(0);
    expect(easeTastingCamera(0.5)).toBe(0.5);
    expect(easeTastingCamera(2)).toBe(1);
    const base = { x: 4, y: 8, scaleX: 1, scaleY: 1, pivotX: 0, pivotY: 0 };
    expect(tastingCameraPoseAt(0, 1000, base, { x: 400, y: 300 }, 1.2, { x: 0, y: -10 })).toMatchObject({ x: 4, y: 8, scaleX: 1, scaleY: 1 });
    const end = tastingCameraPoseAt(1000, 1000, base, { x: 400, y: 300 }, 1.2, { x: 0, y: -10 });
    expect(end.x).toBeCloseTo(-76);
    expect(end.y).toBeCloseTo(-62);
    expect(end.scaleX).toBeCloseTo(1.2);
    expect(end.scaleY).toBeCloseTo(1.2);
  });

  it("scales the gentle reveal pan with viewport height while keeping it near three percent", () => {
    expect(tastingCameraPanForViewport(720).y).toBeCloseTo(-20.16);
    expect(tastingCameraPanForViewport(1080).y).toBeCloseTo(-30.24);
  });

  it("cycles steam upward, outward, then fades it out", () => {
    const start = tastingSteamPoseAt(0, 0, 1000, 40, 8);
    const middle = tastingSteamPoseAt(500, 0, 1000, 40, 8);
    const end = tastingSteamPoseAt(1000, 0, 1000, 40, 8);
    expect(start.progress).toBe(0);
    expect(start.y).toBeCloseTo(0);
    expect(start.alpha).toBe(0);
    expect(middle.progress).toBe(0.5);
    expect(middle.y).toBe(-20);
    expect(middle.alpha).toBeCloseTo(0.22);
    expect(end.progress).toBe(0);
    expect(() => tastingSteamPoseAt(0, 0, 0, 40, 8)).toThrow("invalid_tasting_steam_cycle");
  });

  it("owns only its ticker and steam children, restoring the scene transform on dispose", () => {
    const listeners = new Set<(ticker: Ticker) => void>();
    const app = {
      screen: { width: 800, height: 600 },
      ticker: { add: (listener: (ticker: Ticker) => void) => listeners.add(listener), remove: (listener: (ticker: Ticker) => void) => listeners.delete(listener) },
    } as unknown as Application;
    const scene = new Container();
    scene.position.set(10, 20);
    scene.scale.set(1.5, 1.25);
    const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.55 }], false);
    expect(listeners.size).toBe(1);
    expect(scene.children).toHaveLength(1);
    const tick = [...listeners][0]!;
    tick({ deltaMS: 50 } as Ticker);
    // The push-in starts pulled back (0.86 of the fitted size) and has begun to close in, but never passes the fit.
    expect(scene.scale.x).toBeGreaterThan(1.5 * 0.86);
    expect(scene.scale.x).toBeLessThanOrEqual(1.5);
    reveal.dispose();
    reveal.dispose();
    expect(listeners.size).toBe(0);
    expect(scene.children).toHaveLength(0);
    expect(scene.position).toMatchObject({ x: 10, y: 20 });
    expect(scene.scale).toMatchObject({ x: 1.5, y: 1.25 });
  });

  it("inserts steam at the requested scene depth before transform gizmos", () => {
    const app = {
      screen: { width: 800, height: 600 },
      ticker: { add: vi.fn(), remove: vi.fn() },
    } as unknown as Application;
    const scene = new Container();
    const food = new Container();
    const foregroundRim = new Container();
    const transformGizmo = new Container();
    scene.addChild(food, foregroundRim, transformGizmo);

    const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.5 }], true, 2);

    expect(scene.children[0]).toBe(food);
    expect(scene.children[1]).toBe(foregroundRim);
    expect(scene.children[2]).not.toBe(transformGizmo);
    expect(scene.children[3]).toBe(transformGizmo);
    reveal.dispose();
    expect(scene.children).toEqual([food, foregroundRim, transformGizmo]);
  });

  it("reports reveal completion once, then continues the display-only steam loop", () => {
    const listeners = new Set<(ticker: Ticker) => void>();
    const app = {
      screen: { width: 800, height: 600 },
      ticker: { add: (listener: (ticker: Ticker) => void) => listeners.add(listener), remove: (listener: (ticker: Ticker) => void) => listeners.delete(listener) },
    } as unknown as Application;
    const scene = new Container();
    const onRevealComplete = vi.fn();
    const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.55 }], false, scene.children.length, { phase: "reveal", onRevealComplete });
    const tick = [...listeners][0]!;

    for (let frame = 0; frame < 27; frame += 1) tick({ deltaMS: 50 } as Ticker);
    expect(onRevealComplete).toHaveBeenCalledTimes(1);
    // Settles exactly at the fitted size: a larger final zoom cut the bowl at the canvas edge.
    expect(scene.scale.x).toBeCloseTo(1);
    tick({ deltaMS: 50 } as Ticker);
    expect(onRevealComplete).toHaveBeenCalledTimes(1);

    reveal.dispose();
  });

  it("preserves camera and steam progress when the Pixi scene is rebuilt after a resize", () => {
    const listeners = new Set<(ticker: Ticker) => void>();
    const app = {
      screen: { width: 800, height: 600 },
      ticker: { add: (listener: (ticker: Ticker) => void) => listeners.add(listener), remove: (listener: (ticker: Ticker) => void) => listeners.delete(listener) },
    } as unknown as Application;
    const scene = new Container();
    const first = startTastingReveal(app, scene, [{ x: 0.5, y: 0.55 }], false, scene.children.length, { phase: "reveal" });
    const firstTick = [...listeners][0]!;
    for (let frame = 0; frame < 10; frame += 1) firstTick({ deltaMS: 50 } as Ticker);
    const elapsedMs = first.elapsedMs;
    expect(elapsedMs).toBe(500);
    first.dispose();

    const second = startTastingReveal(app, scene, [{ x: 0.5, y: 0.55 }], false, scene.children.length, { phase: "reveal", elapsedMs });
    expect(second.elapsedMs).toBe(elapsedMs);
    // Rebuilding mid-reveal restores the pose of that exact moment, not the start and not the end.
    expect(scene.scale.x).toBeCloseTo(0.86 + 0.14 * easeTastingCamera(500 / 1350), 5);
    [...listeners][0]!({ deltaMS: 50 } as Ticker);
    expect(second.elapsedMs).toBe(550);
    second.dispose();
  });

  it("shows the settled camera frame without an active ticker in the result phase", () => {
    const add = vi.fn();
    const remove = vi.fn();
    const app = { screen: { width: 800, height: 600 }, ticker: { add, remove } } as unknown as Application;
    const scene = new Container();
    scene.position.set(10, 20);

    const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.55 }], false, 0, { phase: "result" });

    expect(add).not.toHaveBeenCalled();
    expect(scene.scale.x).toBeCloseTo(1);
    expect(scene.position.y).toBeLessThan(20);
    reveal.dispose();
    expect(remove).not.toHaveBeenCalled();
    expect(scene.position).toMatchObject({ x: 10, y: 20 });
  });

  it("keeps the scene and steam static when reduced motion is enabled", () => {
    const add = vi.fn();
    const remove = vi.fn();
    const app = { screen: { width: 400, height: 300 }, ticker: { add, remove } } as unknown as Application;
    const scene = new Container();
    scene.position.set(12, 24);
    scene.scale.set(2, 2);
    const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.5 }], true);
    expect(add).not.toHaveBeenCalled();
    expect(scene.position).toMatchObject({ x: 12, y: 24 });
    expect(scene.scale).toMatchObject({ x: 2, y: 2 });
    const steamLayer = scene.children[0] as Container;
    const particle = steamLayer.children[0] as Container;
    expect(particle).toMatchObject({ position: { x: 200, y: 130 }, alpha: 0.11 });
    expect(particle.children).toHaveLength(1);
    reveal.dispose();
    expect(remove).not.toHaveBeenCalled();
    expect(scene.children).toHaveLength(0);
  });

  it("pauses its ticker while the browser tab is hidden and removes the visibility listener on dispose", () => {
    let hidden = false;
    const visibilityListeners = new Set<() => void>();
    const pageVisibility = {
      get hidden() { return hidden; },
      addEventListener: vi.fn((_type: string, listener: () => void) => visibilityListeners.add(listener)),
      removeEventListener: vi.fn((_type: string, listener: () => void) => visibilityListeners.delete(listener)),
    };
    vi.stubGlobal("document", pageVisibility);
    try {
      const activeTickers = new Set<(ticker: Ticker) => void>();
      const app = {
        screen: { width: 800, height: 600 },
        ticker: {
          add: (listener: (ticker: Ticker) => void) => activeTickers.add(listener),
          remove: (listener: (ticker: Ticker) => void) => activeTickers.delete(listener),
        },
      } as unknown as Application;
      const scene = new Container();
      const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.5 }], false);
      expect(activeTickers.size).toBe(1);
      hidden = true;
      for (const listener of visibilityListeners) listener();
      expect(activeTickers.size).toBe(0);
      hidden = false;
      for (const listener of visibilityListeners) listener();
      expect(activeTickers.size).toBe(1);
      reveal.dispose();
      expect(activeTickers.size).toBe(0);
      expect(visibilityListeners.size).toBe(0);
      expect(pageVisibility.removeEventListener).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not start the reveal ticker when mounted in an already-hidden tab", () => {
    const visibilityListeners = new Set<() => void>();
    const pageVisibility = {
      hidden: true,
      addEventListener: vi.fn((_type: string, listener: () => void) => visibilityListeners.add(listener)),
      removeEventListener: vi.fn((_type: string, listener: () => void) => visibilityListeners.delete(listener)),
    };
    vi.stubGlobal("document", pageVisibility);
    try {
      const activeTickers = new Set<(ticker: Ticker) => void>();
      const app = {
        screen: { width: 800, height: 600 },
        ticker: {
          add: (listener: (ticker: Ticker) => void) => activeTickers.add(listener),
          remove: (listener: (ticker: Ticker) => void) => activeTickers.delete(listener),
        },
      } as unknown as Application;
      const scene = new Container();
      const reveal = startTastingReveal(app, scene, [{ x: 0.5, y: 0.55 }], false);
      expect(activeTickers.size).toBe(0);
      expect(visibilityListeners.size).toBe(1);

      pageVisibility.hidden = false;
      for (const listener of visibilityListeners) listener();
      expect(activeTickers.size).toBe(1);

      reveal.dispose();
      expect(activeTickers.size).toBe(0);
      expect(visibilityListeners.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
