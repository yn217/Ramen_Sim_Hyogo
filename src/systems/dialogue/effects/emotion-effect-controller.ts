import { AnchorResolver, type AnchorOffset, type AnchorResolution, type AnchorViewport, type EmotionAnchor, type LocalAnchorMap } from "../../animation/anchors/anchor-resolver.js";
import { SpriteSequencePlayer, type SpriteSequenceDefinition } from "../../animation/sprite-sequence-player.js";
import { EffectPolicy, type EffectRequest } from "../../animation/policy/effect-policy.js";

export interface AnimationHandle {
  stop(): void;
  isRunning(): boolean;
}

export interface EmotionEffectAsset {
  sequence: SpriteSequenceDefinition;
  anchor: EmotionAnchor;
  offset?: AnchorOffset;
  /** Chosen from reviewed asset metadata; never guessed from frame order. */
  staticFallbackFrame?: number;
}

export interface EmotionEffectAssetPort {
  load(assetId: string, signal: AbortSignal): Promise<EmotionEffectAsset>;
}

export interface EmotionAnchorPort {
  current(targetId: string): { viewport: AnchorViewport; localAnchors: LocalAnchorMap } | null;
}

export interface EmotionEffectPresentation {
  request: EffectRequest;
  player: SpriteSequencePlayer;
  resolveAnchor(): AnchorResolution | null;
  /** This presentation is decorative and must not intercept pointer input. */
  blocksPointer: false;
}

export interface EmotionEffectSurface {
  present(presentation: EmotionEffectPresentation): AnimationHandle;
}

export interface MonotonicClockPort { nowSeconds(): number }

export interface EmotionEffectControllerOptions {
  assets: EmotionEffectAssetPort;
  anchors: EmotionAnchorPort;
  surface: EmotionEffectSurface;
  clock: MonotonicClockPort;
  reducedMotion?: boolean;
}

interface ActivePlayback {
  requestId: string;
  request: EffectRequest;
  abort: AbortController;
  handle: ManagedAnimationHandle;
  asset?: EmotionEffectAsset;
  player?: SpriteSequencePlayer;
}

const stoppedHandle: AnimationHandle = Object.freeze({ stop() {}, isRunning: () => false });

class ManagedAnimationHandle implements AnimationHandle {
  private inner: AnimationHandle | null = null;
  private closed = false;

  constructor(private readonly onStop: () => void, private readonly onFinish: () => void) {}

  bind(inner: AnimationHandle): void {
    if (this.closed) inner.stop();
    else this.inner = inner;
  }

  stop(): void {
    if (this.closed) return;
    this.closed = true;
    this.inner?.stop();
    this.inner = null;
    this.onStop();
  }

  isRunning(): boolean {
    if (this.closed) return false;
    if (!this.inner) return true;
    if (this.inner.isRunning()) return true;
    this.inner = null;
    this.closed = true;
    this.onFinish();
    return false;
  }

  replace(inner: AnimationHandle): void {
    if (this.closed) { inner.stop(); return; }
    this.inner?.stop();
    this.inner = inner;
  }

  stopForUpdate(): void {
    if (this.closed) return;
    this.inner?.stop();
    this.inner = null;
  }

  closeWithoutCallback(): void {
    if (this.closed) return;
    this.closed = true;
    this.inner?.stop();
    this.inner = null;
  }
}

/** Coordinates FX01/FX02/FX03 without owning a renderer, timer, or game state. */
export class EmotionEffectController {
  private readonly policy: EffectPolicy;
  private readonly anchorResolver = new AnchorResolver();
  private readonly active = new Map<string, ActivePlayback>();

  constructor(private readonly options: EmotionEffectControllerOptions) {
    this.policy = new EffectPolicy(options.reducedMotion ?? false);
  }

  async play(request: EffectRequest): Promise<AnimationHandle> {
    const decision = this.policy.request(request);
    for (const cancelledId of decision.cancelledRequestIds) this.stopEntry(cancelledId);
    if (!decision.accepted) return stoppedHandle;

    const abort = new AbortController();
    let entry!: ActivePlayback;
    const handle = new ManagedAnimationHandle(
      () => this.cancelEntry(entry.requestId),
      () => this.finishEntry(entry.requestId),
    );
    entry = { requestId: decision.requestId, request: structuredClone(request), abort, handle };
    this.active.set(entry.requestId, entry);

    try {
      const asset = await this.options.assets.load(request.assetId, abort.signal);
      if (abort.signal.aborted || !this.policy.isActive(entry.requestId)) return handle;
      entry.asset = structuredClone(asset);
      this.present(entry);
      return handle;
    } catch (error) {
      if (abort.signal.aborted || !this.policy.isActive(entry.requestId)) return handle;
      this.policy.cancelRequest(entry.requestId);
      this.stopEntry(entry.requestId);
      throw error;
    }
  }

  cancelTarget(targetId: string): void {
    for (const requestId of this.policy.cancelTarget(targetId)) this.stopEntry(requestId);
  }

  cancelSession(sessionId: string): void {
    for (const requestId of this.policy.cancelSession(sessionId)) this.stopEntry(requestId);
  }

  setReducedMotion(enabled: boolean): void {
    if (enabled) {
      for (const entry of this.active.values()) {
        if (entry.asset && (!Number.isInteger(entry.asset.staticFallbackFrame) ||
          entry.asset.staticFallbackFrame! < 0 || entry.asset.staticFallbackFrame! >= entry.asset.sequence.frameCount)) {
          throw new Error("static_fallback_frame_required");
        }
      }
    }
    const requestIds = this.policy.setReducedMotion(enabled);
    const errors: unknown[] = [];
    for (const requestId of requestIds) {
      const entry = this.active.get(requestId);
      if (entry?.asset) {
        entry.handle.stopForUpdate();
        try { this.present(entry); }
        catch (error) {
          this.policy.cancelRequest(requestId);
          this.stopEntry(requestId);
          errors.push(error);
        }
      }
    }
    if (errors.length) throw new AggregateError(errors, "effect_motion_update_failed");
  }

  private present(entry: ActivePlayback): void {
    const asset = entry.asset;
    if (!asset) throw new Error("effect_asset_not_loaded");
    const current = this.options.anchors.current(entry.request.targetId);
    if (!current) throw new Error("effect_target_anchor_unavailable");
    const offset = asset.offset ?? { x: 0, y: 0 };
    const resolveAnchor = () => {
      const layout = this.options.anchors.current(entry.request.targetId);
      return layout ? this.anchorResolver.resolve(asset.anchor, layout.viewport, layout.localAnchors, offset) : null;
    };
    if (!resolveAnchor()) throw new Error("effect_anchor_unavailable");

    const sequence: SpriteSequenceDefinition = {
      ...asset.sequence,
      ...(entry.request.playback ? { playback: entry.request.playback } : {}),
    };
    const player = new SpriteSequencePlayer(sequence, {
      reducedMotion: this.policy.reducedMotion,
      ...(asset.staticFallbackFrame !== undefined ? { staticFallbackFrame: asset.staticFallbackFrame } : {}),
    });
    player.start(this.options.clock.nowSeconds());
    entry.player = player;
    const surfaceHandle = this.options.surface.present({
      request: structuredClone(entry.request),
      player,
      resolveAnchor,
      blocksPointer: false,
    });
    if (!this.policy.isActive(entry.requestId)) surfaceHandle.stop();
    else entry.handle.bind(surfaceHandle);
  }

  private cancelEntry(requestId: string): void {
    this.policy.cancelRequest(requestId);
    this.stopEntry(requestId);
  }

  private finishEntry(requestId: string): void {
    this.policy.complete(requestId);
    this.active.delete(requestId);
  }

  private stopEntry(requestId: string): void {
    const entry = this.active.get(requestId);
    if (!entry) return;
    this.active.delete(requestId);
    entry.abort.abort();
    entry.handle.closeWithoutCallback();
  }
}
