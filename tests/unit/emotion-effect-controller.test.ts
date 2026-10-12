import { describe, expect, it } from "vitest";
import {
  EmotionEffectController,
  type AnimationHandle,
  type EmotionEffectAsset,
  type EmotionEffectPresentation,
} from "../../src/systems/dialogue/effects/emotion-effect-controller.js";
import type { AnchorViewport } from "../../src/systems/animation/anchors/anchor-resolver.js";
import type { EffectRequest } from "../../src/systems/animation/policy/effect-policy.js";

const asset: EmotionEffectAsset = {
  sequence: { frameCount: 4, frameRate: 4, durationSeconds: 1, playback: "loop" },
  anchor: "head_top",
  staticFallbackFrame: 2,
};
const request = (overrides: Partial<EffectRequest> = {}): EffectRequest => ({
  assetId: "EFX001", targetId: "koharu", sessionId: "dialogue-1", lineId: "line-1", priority: 1, playback: "loop", ...overrides,
});

function harness(load: (id: string, signal: AbortSignal) => Promise<EmotionEffectAsset> = async () => asset) {
  let now = 10;
  let viewport: AnchorViewport = { x: 0, y: 0, width: 100, height: 200, mirrored: false };
  const presentations: EmotionEffectPresentation[] = [];
  const surfaceHandles: Array<{ stopCount: number; running: boolean }> = [];
  const controller = new EmotionEffectController({
    assets: { load },
    anchors: { current: () => ({ viewport, localAnchors: { head_top: { x: 0.5, y: 0.1 } } }) },
    surface: {
      present(presentation) {
        presentations.push(presentation);
        const state = { stopCount: 0, running: true };
        surfaceHandles.push(state);
        return {
          stop() { state.stopCount += 1; state.running = false; },
          isRunning() { return state.running; },
        } satisfies AnimationHandle;
      },
    },
    clock: { nowSeconds: () => now },
  });
  return {
    controller, presentations, surfaceHandles,
    setTime(value: number) { now = value; },
    setViewport(value: typeof viewport) { viewport = value; },
  };
}

describe("EmotionEffectController", () => {
  it("composes sequence timing with a live anchor provider and non-blocking renderer port", async () => {
    const h = harness();
    const handle = await h.controller.play(request());
    expect(h.presentations).toHaveLength(1);
    expect(h.presentations[0]!.blocksPointer).toBe(false);
    expect(h.presentations[0]!.player.sample(10.3)?.frameIndex).toBe(1);
    expect(h.presentations[0]!.resolveAnchor()).toEqual({ x: 50, y: 20 });
    h.setViewport({ x: 20, y: 30, width: 200, height: 400, mirrored: true });
    expect(h.presentations[0]!.resolveAnchor()).toEqual({ x: 120, y: 70 });
    expect(handle.isRunning()).toBe(true);
    handle.stop();
    expect(handle.isRunning()).toBe(false);
    expect(h.surfaceHandles[0]!.stopCount).toBe(1);
  });

  it("does not resurrect a delayed asset after session cancellation", async () => {
    let resolveAsset!: (value: EmotionEffectAsset) => void;
    const loading = new Promise<EmotionEffectAsset>((resolve) => { resolveAsset = resolve; });
    const h = harness(() => loading);
    const pending = h.controller.play(request());
    h.controller.cancelSession("dialogue-1");
    resolveAsset(asset);
    const handle = await pending;
    expect(h.presentations).toHaveLength(0);
    expect(handle.isRunning()).toBe(false);
  });

  it("stops the superseded target effect before presenting a stronger primary effect", async () => {
    const h = harness();
    const first = await h.controller.play(request());
    const stronger = await h.controller.play(request({ assetId: "EFX004", lineId: "line-2", priority: 2 }));
    expect(first.isRunning()).toBe(false);
    expect(h.surfaceHandles[0]!.stopCount).toBe(1);
    expect(stronger.isRunning()).toBe(true);
    expect(h.presentations).toHaveLength(2);
  });

  it("deduplicates same-line localization refresh and permits playback again after explicit cancellation", async () => {
    const h = harness();
    const first = await h.controller.play(request());
    const duplicate = await h.controller.play(request());
    expect(duplicate.isRunning()).toBe(false);
    expect(h.presentations).toHaveLength(1);
    h.controller.cancelSession("dialogue-1");
    await h.controller.play(request());
    expect(h.presentations).toHaveLength(2);
    expect(first.isRunning()).toBe(false);
  });

  it("switches an active sequence to its declared static frame and back without replacing its handle", async () => {
    const h = harness();
    const handle = await h.controller.play(request());
    h.controller.setReducedMotion(true);
    expect(h.surfaceHandles[0]!.stopCount).toBe(1);
    expect(h.presentations[1]!.player.sample(10)).toMatchObject({ frameIndex: 2, isPlaying: false });
    expect(h.presentations[1]!.blocksPointer).toBe(false);
    h.setTime(20);
    h.controller.setReducedMotion(false);
    expect(h.presentations[2]!.player.sample(20)?.frameIndex).toBe(0);
    expect(handle.isRunning()).toBe(true);
    handle.stop();
  });

  it("releases completed one-shot handles but keeps line deduplication until session cancellation", async () => {
    const h = harness();
    const once = request({ playback: "play_once" });
    const handle = await h.controller.play(once);
    h.surfaceHandles[0]!.running = false;
    expect(handle.isRunning()).toBe(false);
    expect((await h.controller.play(once)).isRunning()).toBe(false);
    h.controller.cancelSession("dialogue-1");
    expect((await h.controller.play(once)).isRunning()).toBe(true);
  });

  it("cleans policy state after loader failure so the same line can retry", async () => {
    let attempts = 0;
    const h = harness(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("asset_missing");
      return asset;
    });
    await expect(h.controller.play(request())).rejects.toThrow("asset_missing");
    expect((await h.controller.play(request())).isRunning()).toBe(true);
    expect(h.presentations).toHaveLength(1);
  });

  it("requires an authored static fallback before enabling reduced motion for a loaded effect", async () => {
    const h = harness(async () => ({ sequence: asset.sequence, anchor: asset.anchor }));
    await h.controller.play(request());
    expect(() => h.controller.setReducedMotion(true)).toThrow("static_fallback_frame_required");
    expect(h.presentations).toHaveLength(1);
  });
});
