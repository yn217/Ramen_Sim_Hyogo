import { describe, expect, it } from "vitest";
import { SpriteSequencePlayer, type SpriteSequenceDefinition } from "../../src/systems/animation/sprite-sequence-player.js";

const once: SpriteSequenceDefinition = { frameCount: 4, frameRate: 4, durationSeconds: 1, playback: "play_once" };
const loop: SpriteSequenceDefinition = { ...once, playback: "loop" };

describe("SpriteSequencePlayer", () => {
  it("selects frames from monotonic time and holds the final frame after play_once", () => {
    const player = new SpriteSequencePlayer(once);
    player.start(20);
    expect(player.sample(20)?.frameIndex).toBe(0);
    expect(player.sample(20.26)?.frameIndex).toBe(1);
    expect(player.sample(21)).toMatchObject({ frameIndex: 3, isPlaying: false, completed: true, elapsedSeconds: 1 });
    expect(player.sample(24)?.frameIndex).toBe(3);
  });

  it("loops deterministically across long frame delays without accumulating timer drift", () => {
    const player = new SpriteSequencePlayer(loop);
    player.start(5);
    expect(player.sample(5.99)?.frameIndex).toBe(3);
    expect(player.sample(6)?.frameIndex).toBe(0);
    expect(player.sample(106.5)?.frameIndex).toBe(2);
  });

  it("uses only an explicitly supplied static pose for reduced motion", () => {
    expect(() => new SpriteSequencePlayer(once, { reducedMotion: true })).toThrow("static_fallback_frame_required");
    const player = new SpriteSequencePlayer(once, { reducedMotion: true, staticFallbackFrame: 2 });
    player.start(10);
    expect(player.sample(10)).toMatchObject({ frameIndex: 2, isPlaying: false, completed: true });
    expect(player.sample(100)?.frameIndex).toBe(2);
  });

  it("cancels presentation without retaining a renderable frame or touching caller state", () => {
    const state = { score: 76, revision: 8 };
    const before = structuredClone(state);
    const player = new SpriteSequencePlayer(loop);
    player.start(0);
    expect(player.sample(0.5)?.frameIndex).toBe(2);
    player.cancel();
    expect(player.sample(0.75)).toBeNull();
    expect(state).toEqual(before);
  });

  it("rejects malformed timing and invalid fallback indices", () => {
    expect(() => new SpriteSequencePlayer({ ...once, durationSeconds: 2 })).toThrow("sprite_sequence_timing_mismatch");
    expect(() => new SpriteSequencePlayer(once, { reducedMotion: true, staticFallbackFrame: 4 })).toThrow("invalid_static_fallback_frame");
    const player = new SpriteSequencePlayer(once);
    expect(() => player.start(Number.NaN)).toThrow("invalid_monotonic_time");
    expect(() => player.sample(0)).toThrow("sprite_sequence_not_started");
  });
});
