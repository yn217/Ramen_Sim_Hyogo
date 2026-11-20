import { Application, Container, Graphics, Rectangle, Sprite, Texture, type Ticker } from "pixi.js";
import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";

export interface TastingRevealViewport {
  width: number;
  height: number;
}

export interface TastingRevealCameraPose {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  progress: number;
}

export interface TastingSteamPose {
  x: number;
  y: number;
  alpha: number;
  progress: number;
}

export type TastingRevealPhase = "intro" | "reveal" | "result";

const CAMERA_DURATION_MS = 1_350;
/**
 * The dish is fitted to ~98% of the stage canvas, so the settled camera must not zoom beyond that fit (it cut the bowl and ran
 * under the result window). The push-in therefore starts pulled back and ends exactly at the fitted size.
 */
const CAMERA_START_ZOOM = 0.86;
const CAMERA_ZOOM = 1;
const CAMERA_PAN_Y_RATIO = 0.028;
const STEAM_CYCLE_MS = 1_900;
const STEAM_RISE_PX = 42;
const STEAM_DRIFT_PX = 9;
const MAX_TICK_MS = 50;
const STEAM_FRAME_SIZE = 512;
const STEAM_FRAME_MS = 260;

/** Maps a normalized bowl-local anchor into the logical coordinates used by sceneRoot. */
export function mapTastingSteamAnchor(anchor: Point2, viewport: TastingRevealViewport): Point2 {
  if (!Number.isFinite(anchor.x) || !Number.isFinite(anchor.y) || anchor.x < 0 || anchor.x > 1 || anchor.y < 0 || anchor.y > 1) {
    throw new Error("invalid_tasting_steam_anchor");
  }
  if (!Number.isFinite(viewport.width) || !Number.isFinite(viewport.height) || viewport.width <= 0 || viewport.height <= 0) {
    throw new Error("invalid_tasting_reveal_viewport");
  }
  return { x: anchor.x * viewport.width, y: anchor.y * viewport.height };
}

export function easeTastingCamera(progress: number): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  return clamped * clamped * (3 - 2 * clamped);
}

export function tastingCameraPanForViewport(height: number): Point2 {
  if (!Number.isFinite(height) || height <= 0) throw new Error("invalid_tasting_reveal_viewport");
  return { x: 0, y: -height * CAMERA_PAN_Y_RATIO };
}

/** Pure camera interpolation; all coordinates are in the parent/scene logical space. */
export function tastingCameraPoseAt(
  elapsedMs: number,
  durationMs: number,
  base: { x: number; y: number; scaleX: number; scaleY: number; pivotX: number; pivotY: number },
  focus: Point2,
  zoom: number,
  pan: Point2,
  /** Zoom at progress 0 (1 = the fitted base size). */
  startZoom = 1,
): TastingRevealCameraPose {
  const rawProgress = durationMs > 0 ? elapsedMs / durationMs : 1;
  const progress = easeTastingCamera(rawProgress);
  const currentZoom = startZoom + (zoom - startZoom) * progress;
  return {
    x: base.x + (focus.x - base.pivotX) * base.scaleX * (1 - currentZoom) + pan.x * progress,
    y: base.y + (focus.y - base.pivotY) * base.scaleY * (1 - currentZoom) + pan.y * progress,
    scaleX: base.scaleX * currentZoom,
    scaleY: base.scaleY * currentZoom,
    progress,
  };
}

/** Pure, frame-rate-independent steam cycle used by the Pixi ticker and focused tests. */
export function tastingSteamPoseAt(
  elapsedMs: number,
  phaseMs: number,
  cycleMs: number,
  risePx: number,
  driftPx: number,
): TastingSteamPose {
  if (!(cycleMs > 0) || !Number.isFinite(cycleMs)) throw new Error("invalid_tasting_steam_cycle");
  const progress = (((Math.max(0, elapsedMs) + phaseMs) % cycleMs) + cycleMs) % cycleMs / cycleMs;
  const envelope = Math.sin(Math.PI * progress);
  return {
    x: Math.sin(progress * Math.PI * 2) * driftPx,
    y: -progress * risePx,
    alpha: envelope * envelope * 0.22,
    progress,
  };
}

/** Starts display-only camera and steam effects. Anchors are normalized within sceneRoot's logical viewport. */
export function startTastingReveal(
  app: Application,
  sceneRoot: Container,
  steamAnchors: readonly Point2[],
  reducedMotion: boolean,
  steamLayerIndex = sceneRoot.children.length,
  options: { phase?: TastingRevealPhase; onRevealComplete?: () => void; onProgress?: (elapsedMs: number) => void; elapsedMs?: number; steamSize?: number; steamTexture?: Texture } = {},
): { readonly elapsedMs: number; dispose(): void } {
  const phase = options.phase ?? "reveal";
  const viewport = { width: app.screen.width, height: app.screen.height };
  const anchors = steamAnchors.map((anchor) => mapTastingSteamAnchor(anchor, viewport));
  const steamSize = options.steamSize ?? Math.min(250, viewport.width * 0.23);
  if (!Number.isFinite(steamSize) || steamSize <= 0) throw new Error("invalid_tasting_steam_size");
  const base = {
    x: sceneRoot.position.x,
    y: sceneRoot.position.y,
    scaleX: sceneRoot.scale.x,
    scaleY: sceneRoot.scale.y,
    pivotX: sceneRoot.pivot.x,
    pivotY: sceneRoot.pivot.y,
  };
  const focus = anchors.length
    ? anchors.reduce((sum, point) => ({ x: sum.x + point.x / anchors.length, y: sum.y + point.y / anchors.length }), { x: 0, y: 0 })
    : { x: viewport.width / 2, y: viewport.height / 2 };
  const steamLayer = new Container();
  steamLayer.eventMode = "none";
  sceneRoot.addChildAt(steamLayer, Math.max(0, Math.min(sceneRoot.children.length, steamLayerIndex)));

  const steamFrames = options.steamTexture && options.steamTexture.width >= STEAM_FRAME_SIZE * 4 && options.steamTexture.height >= STEAM_FRAME_SIZE
    ? Array.from({ length: 4 }, (_, index) => new Texture({
      source: options.steamTexture!.source,
      frame: new Rectangle(index * STEAM_FRAME_SIZE, 0, STEAM_FRAME_SIZE, STEAM_FRAME_SIZE),
    }))
    : [];
  const particles = anchors.map((anchor, index) => createSteamParticle(steamLayer, anchor, index, anchors.length, steamFrames, steamSize));
  let disposed = false;
  let elapsedMs = Number.isFinite(options.elapsedMs) ? Math.max(0, options.elapsedMs ?? 0) : 0;
  let completionReported = false;
  let ticker: ((ticker: Ticker) => void) | null = null;
  let tickerAttached = false;
  const hasDocument = typeof document !== "undefined";
  const syncTickerVisibility = () => {
    if (!ticker || disposed) return;
    const shouldRun = !hasDocument || !document.hidden;
    if (shouldRun && !tickerAttached) {
      app.ticker.add(ticker);
      tickerAttached = true;
    } else if (!shouldRun && tickerAttached) {
      app.ticker.remove(ticker);
      tickerAttached = false;
    }
  };

  if (reducedMotion) {
    for (const particle of particles) {
      particle.node.position.set(particle.anchor.x, particle.anchor.y - 20);
      particle.node.alpha = steamFrames.length ? 0.9 : 0.11;
      if (particle.sprite && steamFrames.length) particle.sprite.texture = steamFrames[2]!;
    }
  } else if (phase === "result") {
    const camera = tastingCameraPoseAt(CAMERA_DURATION_MS, CAMERA_DURATION_MS, base, focus, CAMERA_ZOOM, tastingCameraPanForViewport(viewport.height), CAMERA_START_ZOOM);
    sceneRoot.position.set(camera.x, camera.y);
    sceneRoot.scale.set(camera.scaleX, camera.scaleY);
    for (const particle of particles) {
      particle.node.position.set(particle.anchor.x, particle.anchor.y - 20);
      particle.node.alpha = steamFrames.length ? 0.9 : 0.11;
      if (particle.sprite && steamFrames.length) particle.sprite.texture = steamFrames[2]!;
    }
  } else if (phase === "reveal") {
    ticker = (frame) => {
      elapsedMs += Math.min(MAX_TICK_MS, Math.max(0, frame.deltaMS || 0));
      options.onProgress?.(elapsedMs);
      const camera = tastingCameraPoseAt(elapsedMs, CAMERA_DURATION_MS, base, focus, CAMERA_ZOOM, tastingCameraPanForViewport(viewport.height), CAMERA_START_ZOOM);
      sceneRoot.position.set(camera.x, camera.y);
      sceneRoot.scale.set(camera.scaleX, camera.scaleY);
      for (const particle of particles) {
        const pose = tastingSteamPoseAt(elapsedMs, particle.phaseMs, STEAM_CYCLE_MS, STEAM_RISE_PX, STEAM_DRIFT_PX);
        particle.node.position.set(particle.anchor.x + pose.x, particle.anchor.y + pose.y);
        particle.node.alpha = steamFrames.length ? pose.alpha * 4 : pose.alpha;
        if (particle.sprite && steamFrames.length) {
          particle.sprite.texture = steamFrames[Math.floor((elapsedMs + particle.phaseMs) / STEAM_FRAME_MS) % steamFrames.length]!;
        }
      }
      if (!completionReported && elapsedMs >= CAMERA_DURATION_MS) {
        completionReported = true;
        options.onRevealComplete?.();
      }
    };
    if (hasDocument) document.addEventListener("visibilitychange", syncTickerVisibility);
    syncTickerVisibility();
    // Apply the preserved pose immediately after a resize/rebuild, rather than
    // flashing the unzoomed bowl until the next browser frame.
    ticker({ deltaMS: 0 } as Ticker);
  } else {
    // Intro: the dish waits pulled back, ready for the push-in.
    const camera = tastingCameraPoseAt(0, CAMERA_DURATION_MS, base, focus, CAMERA_ZOOM, tastingCameraPanForViewport(viewport.height), CAMERA_START_ZOOM);
    sceneRoot.position.set(camera.x, camera.y);
    sceneRoot.scale.set(camera.scaleX, camera.scaleY);
    for (const particle of particles) particle.node.alpha = 0;
  }

  return {
    get elapsedMs() { return elapsedMs; },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (hasDocument) document.removeEventListener("visibilitychange", syncTickerVisibility);
      if (ticker && tickerAttached) app.ticker.remove(ticker);
      tickerAttached = false;
      sceneRoot.position.set(base.x, base.y);
      sceneRoot.scale.set(base.scaleX, base.scaleY);
      if (steamLayer.parent) steamLayer.parent.removeChild(steamLayer);
      steamLayer.destroy({ children: true });
      for (const frame of steamFrames) frame.destroy(false);
    },
  };
}

type SteamParticle = { node: Container; anchor: Point2; phaseMs: number; sprite: Sprite | null };

function createSteamParticle(parent: Container, anchor: Point2, index: number, count: number, frames: readonly Texture[], size: number): SteamParticle {
  const node = new Container();
  let sprite: Sprite | null = null;
  if (frames.length) {
    sprite = new Sprite(frames[index % frames.length]!);
    sprite.anchor.set(0.5, 0.88);
    sprite.width = size;
    sprite.height = size;
    sprite.eventMode = "none";
    node.addChild(sprite);
  } else {
    const halfWidth = Math.max(4, size * 0.064);
    const halfHeight = Math.max(10, size * 0.16);
    const puff = new Graphics()
      .ellipse(0, 0, halfWidth, halfHeight).fill({ color: 0xfff5e6, alpha: 0.18 })
      .ellipse(-halfWidth * 0.12, -halfHeight * 0.25, halfWidth * 0.75, halfHeight * 0.7).fill({ color: 0xfff8ef, alpha: 0.18 })
      .ellipse(halfWidth * 0.12, halfHeight * 0.2, halfWidth * 0.62, halfHeight * 0.55).fill({ color: 0xfff8ef, alpha: 0.18 });
    node.addChild(puff);
  }
  parent.addChild(node);
  return { node, anchor, phaseMs: (index / Math.max(1, count)) * STEAM_CYCLE_MS, sprite };
}
