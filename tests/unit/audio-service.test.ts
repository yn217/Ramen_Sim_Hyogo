import { describe, expect, it } from "vitest";
import { AudioService, type AudioPlaybackPort, type PlaybackHandle, type PlaybackRequest } from "../../src/systems/audio/audio-service.js";
import type { AudioCue } from "../../src/systems/audio/audio-catalog.js";

class FakeClock {
  t = 0;
  now(): number { return this.t; }
  advance(ms: number): void { this.t += ms; }
}

interface Started {
  readonly request: PlaybackRequest;
  gains: number[];
  stopped: number;
  ended?: () => void;
  failed?: () => void;
}

class FakePort implements AudioPlaybackPort {
  readonly started: Started[] = [];
  failNext = 0;
  start(request: PlaybackRequest): PlaybackHandle {
    if (this.failNext > 0) {
      this.failNext -= 1;
      throw new Error("NotAllowedError: autoplay blocked");
    }
    const record: Started = { request, gains: [request.gain], stopped: 0 };
    this.started.push(record);
    return {
      setGain: (gain: number) => { record.gains.push(gain); },
      stop: () => { record.stopped += 1; },
      setOnEnded: (listener: () => void) => { record.ended = listener; },
      setOnFailure: (listener: () => void) => { record.failed = listener; },
    };
  }
  /** Tracks that were started and never stopped. */
  live(): Started[] { return this.started.filter((s) => s.stopped === 0); }
}

const CUES: AudioCue[] = [
  { id: "bgm.a", kind: "bgm", assetId: "BGM_A", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.b", kind: "bgm", assetId: "BGM_B", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.event", kind: "bgm", assetId: "BGM_E", bus: "bgm", priority: 9, loop: true },
  { id: "bgm.silent", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },
  { id: "sfx.confirm", kind: "sfx", assetId: "SFX_C", bus: "sfx", priority: 5, cooldownMs: 100 },
  { id: "sfx.drop", kind: "sfx", assetId: "SFX_D", bus: "sfx", priority: 6, cooldownMs: 0 },
  { id: "sfx.high", kind: "sfx", assetId: "SFX_H", bus: "sfx", priority: 9, cooldownMs: 0 },
  { id: "sfx.bubble", kind: "sfx", assetId: "SFX_B", bus: "sfx", priority: 2, cooldownMs: 0, loop: true },
  { id: "sfx.unmapped", kind: "sfx", assetId: null, bus: "sfx", priority: 5 },
];

function makeService(overrides: { maxConcurrentSfx?: number; playable?: string[] } = {}) {
  const clock = new FakeClock();
  const port = new FakePort();
  const playable = new Set(overrides.playable ?? ["BGM_A", "BGM_B", "BGM_E", "SFX_C", "SFX_D", "SFX_H", "SFX_B"]);
  const options = {
    port,
    clock,
    cues: CUES,
    isPlayable: (id: string) => playable.has(id),
    ...(overrides.maxConcurrentSfx === undefined ? {} : { maxConcurrentSfx: overrides.maxConcurrentSfx }),
  };
  return { clock, port, service: new AudioService(options) };
}

describe("BGM transitions", () => {
  it("does not restart the same cue when it is requested again", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 500);
    service.transitionBgm("bgm.a", 500);
    expect(port.started.filter((s) => s.request.assetId === "BGM_A")).toHaveLength(1);
  });

  it("transfers same-cue ownership to the new scene so disposing the old scene keeps music alive", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0, { ownerScene: "map" });
    service.transitionBgm("bgm.a", 0, { ownerScene: "cooking" });

    service.disposeScene("map");

    expect(service.snapshot().bgm).toEqual({ cueId: "bgm.a", ownerScene: "cooking" });
    expect(port.started).toHaveLength(1);
    expect(port.live().map((sound) => sound.request.assetId)).toEqual(["BGM_A"]);
  });

  it("restores the underlying owner without restarting a same-cue scene overlay", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0, { ownerScene: "cooking" });
    service.transitionBgm("bgm.a", 0, { ownerScene: "dialogue" });

    service.disposeScene("dialogue");

    expect(service.snapshot().bgm).toEqual({ cueId: "bgm.a", ownerScene: "cooking" });
    expect(port.started).toHaveLength(1);
    expect(port.live().map((sound) => sound.request.assetId)).toEqual(["BGM_A"]);
  });

  it("retries the current BGM after an asynchronous browser start failure", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    port.started[0]?.failed?.();
    service.transitionBgm("bgm.a", 0);
    expect(port.started.filter((s) => s.request.assetId === "BGM_A")).toHaveLength(2);
    expect(service.snapshot().bgm?.cueId).toBe("bgm.a");
  });

  it("never keeps two songs at full volume after the crossfade ends", () => {
    const { service, port, clock } = makeService();
    service.transitionBgm("bgm.a", 0);
    clock.advance(1000);
    service.transitionBgm("bgm.b", 500);
    clock.advance(250);
    expect(port.live().map((s) => s.request.assetId).sort()).toEqual(["BGM_A", "BGM_B"]);
    clock.advance(250);
    service.update();
    expect(port.live().map((s) => s.request.assetId)).toEqual(["BGM_B"]);
    expect(service.snapshot().fadingBgm).toEqual([]);
  });

  it("releases the outgoing track immediately when a second transition happens mid-fade", () => {
    const { service, port, clock } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.transitionBgm("bgm.b", 1000);
    clock.advance(100);
    service.transitionBgm("bgm.event", 1000);
    // A was still fading out, so it is released now. B becomes the single outgoing track and E is the new current.
    expect(port.started[0]?.stopped).toBe(1);
    expect(port.live().map((s) => s.request.assetId).sort()).toEqual(["BGM_B", "BGM_E"]);
    expect(service.snapshot().fadingBgm).toEqual(["bgm.b"]);
  });

  it("with 0 ms duration the previous track stops at once and gains are restored", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.transitionBgm("bgm.b", 0);
    expect(port.started[0]?.stopped).toBe(1);
    expect(port.started[1]?.gains.at(-1)).toBe(1);
  });

  it("silent BGM cues (no asset) do not throw and still replace the previous track", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    expect(() => service.transitionBgm("bgm.silent", 0)).not.toThrow();
    expect(port.started[0]?.stopped).toBe(1);
    expect(service.snapshot().bgm?.cueId).toBe("bgm.silent");
  });

  it("returns to the previous BGM after the owning scene is disposed", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.transitionBgm("bgm.event", 0, { ownerScene: "festival" });
    expect(service.snapshot().bgm).toEqual({ cueId: "bgm.event", ownerScene: "festival" });
    service.disposeScene("festival");
    expect(service.snapshot().bgm).toEqual({ cueId: "bgm.a", ownerScene: null });
    expect(port.live().map((s) => s.request.assetId)).toEqual(["BGM_A"]);
  });

  it("a non-owned transition clears the return stack", () => {
    const { service } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.transitionBgm("bgm.event", 0, { ownerScene: "festival" });
    service.transitionBgm("bgm.b", 0);
    service.disposeScene("festival");
    expect(service.snapshot().bgm?.cueId).toBe("bgm.b");
  });

  it("stops a departed scene's outgoing BGM immediately and never restores it", () => {
    const { service, port, clock } = makeService();
    service.transitionBgm("bgm.a", 0, { ownerScene: "map" });
    service.transitionBgm("bgm.b", 0, { ownerScene: "cooking" });
    service.transitionBgm("bgm.event", 1000, { ownerScene: "festival" });
    clock.advance(100);
    expect(port.live().map((sound) => sound.request.assetId)).toEqual(["BGM_B", "BGM_E"]);

    service.disposeScene("cooking");
    service.disposeScene("cooking");

    expect(port.started[1]?.stopped).toBe(1);
    expect(port.live().map((sound) => sound.request.assetId)).toEqual(["BGM_E"]);
    expect(service.snapshot().fadingBgm).toEqual([]);
    expect(service.snapshot().bgm?.cueId).toBe("bgm.event");

    service.disposeScene("festival");
    expect(service.snapshot().bgm).toEqual({ cueId: "bgm.a", ownerScene: "map" });
    expect(port.live().map((sound) => sound.request.assetId)).toEqual(["BGM_A"]);
    expect(port.started[1]?.stopped).toBe(1);
  });
});

describe("SFX control", () => {
  it("suppresses a held button within the cooldown and does not call the port", () => {
    const { service, port, clock } = makeService();
    for (let i = 0; i < 50; i++) {
      service.play("sfx.confirm");
      clock.advance(16);
    }
    // 50 presses over 800 ms with a 100 ms cooldown: only the presses at 0,112,224,... play.
    expect(port.started.filter((s) => s.request.assetId === "SFX_C")).toHaveLength(8);
  });

  it("caps concurrent SFX, evicting the lowest priority for a higher-priority cue", () => {
    const { service, port } = makeService({ maxConcurrentSfx: 2 });
    service.play("sfx.bubble");
    service.play("sfx.drop");
    service.play("sfx.high");
    const liveIds = port.live().map((s) => s.request.assetId).sort();
    expect(liveIds).toEqual(["SFX_D", "SFX_H"]);
  });

  it("drops a lower-priority cue at capacity instead of evicting", () => {
    const { service, port } = makeService({ maxConcurrentSfx: 1 });
    service.play("sfx.high");
    const handle = service.play("sfx.drop");
    expect(port.started).toHaveLength(1);
    handle.stop();
    expect(port.started[0]?.stopped).toBe(0);
  });

  it("onceToken plays a cue only once", () => {
    const { service, port } = makeService();
    service.play("sfx.drop", { onceToken: "reward-1" });
    service.play("sfx.high", { onceToken: "reward-1" });
    expect(port.started.map((s) => s.request.assetId)).toEqual(["SFX_D"]);
  });

  it("stop() is idempotent and releases the slot", () => {
    const { service, port } = makeService({ maxConcurrentSfx: 1 });
    const handle = service.play("sfx.drop");
    handle.stop();
    handle.stop();
    expect(port.started[0]?.stopped).toBe(1);
    service.play("sfx.high");
    expect(port.started).toHaveLength(2);
  });

  it("unmapped or unplayable cues are silent with no port call", () => {
    const { service, port } = makeService({ playable: [] });
    service.play("sfx.drop");
    service.play("sfx.unmapped");
    service.play("does.not.exist");
    expect(port.started).toEqual([]);
  });

  it("releases the owning scene's SFX on disposeScene", () => {
    const { service, port } = makeService();
    service.play("sfx.bubble", { ownerScene: "cooking" });
    service.play("sfx.drop", { ownerScene: "map" });
    service.disposeScene("cooking");
    expect(service.snapshot().activeSfx).toEqual(["sfx.drop"]);
    expect(port.started[0]?.stopped).toBe(1);
  });
});

describe("failure tolerance and background", () => {
  it("a blocked autoplay does not throw and leaves no state behind", () => {
    const { service, port } = makeService();
    port.failNext = 1;
    expect(() => service.play("sfx.drop")).not.toThrow();
    expect(service.snapshot().activeSfx).toEqual([]);
    expect(() => service.transitionBgm("bgm.a", 0)).not.toThrow();
    expect(service.snapshot().bgm?.cueId).toBe("bgm.a");
  });

  it("a blocked BGM start still updates the logical track so game flow continues", () => {
    const { service, port } = makeService();
    port.failNext = 1;
    service.transitionBgm("bgm.a", 0);
    expect(service.snapshot().bgm).toEqual({ cueId: "bgm.a", ownerScene: null });
    expect(port.started).toEqual([]);
  });

  it("background stops SFX, rejects new one-shots, and resumes cleanly", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.play("sfx.bubble");
    service.pauseForBackground(true);
    expect(service.snapshot().activeSfx).toEqual([]);
    service.play("sfx.drop");
    expect(service.snapshot().activeSfx).toEqual([]);
    const bgm = port.started.find((s) => s.request.assetId === "BGM_A");
    expect(bgm?.gains.at(-1)).toBe(0);
    service.pauseForBackground(false);
    expect(bgm?.gains.at(-1)).toBe(1);
    service.play("sfx.drop");
    expect(service.snapshot().activeSfx).toEqual(["sfx.drop"]);
  });
});

describe("one-shot lifecycle", () => {
  it("releases a sound effect when its playback naturally ends", () => {
    const { service, port } = makeService();
    service.play("sfx.drop");
    expect(service.snapshot().activeSfx).toEqual(["sfx.drop"]);
    port.started[0]?.ended?.();
    expect(service.snapshot().activeSfx).toEqual([]);
    expect(port.started[0]?.stopped).toBe(1);
  });
});

describe("service disposal", () => {
  it("is terminal and idempotent: no playback can restart after dispose", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    const sfx = service.play("sfx.drop");

    service.dispose();
    service.dispose();
    service.transitionBgm("bgm.b", 0);
    const lateSfx = service.play("sfx.bubble");
    lateSfx.stop();
    sfx.stop();
    service.update();

    expect(port.started).toHaveLength(2);
    expect(port.started.map((entry) => entry.stopped)).toEqual([1, 1]);
    expect(service.snapshot()).toMatchObject({ bgm: null, fadingBgm: [], activeSfx: [] });
  });
});

describe("volume and mute", () => {
  it("changing bus volume updates live handles and mute keeps the stored value", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.setVolume("bgm", 0.5);
    const bgm = port.started[0];
    expect(bgm?.gains.at(-1)).toBe(0.5);
    service.setMuted(true);
    expect(bgm?.gains.at(-1)).toBe(0);
    expect(service.getVolumes()).toMatchObject({ bgm: 0.5, muted: true });
    service.setMuted(false);
    expect(bgm?.gains.at(-1)).toBe(0.5);
  });

  it("master volume multiplies bus volume", () => {
    const { service, port } = makeService();
    service.transitionBgm("bgm.a", 0);
    service.setVolume("master", 0.5);
    service.setVolume("bgm", 0.5);
    expect(port.started[0]?.gains.at(-1)).toBeCloseTo(0.25);
  });

  it("non-finite volume is rejected and out-of-range values are clamped", () => {
    const { service } = makeService();
    service.setVolume("sfx", Number.NaN);
    expect(service.getVolumes().sfx).toBe(1);
    service.setVolume("sfx", 3);
    expect(service.getVolumes().sfx).toBe(1);
    service.setVolume("sfx", -1);
    expect(service.getVolumes().sfx).toBe(0);
  });
});

describe("clock-driven state (independent of frame cadence)", () => {
  it("the crossfade result is the same whether update() is called every ms or never", () => {
    const frameDriven = makeService();
    const sparse = makeService();
    for (const { service, clock } of [frameDriven, sparse]) {
      service.transitionBgm("bgm.a", 0);
      service.transitionBgm("bgm.b", 300);
      clock.advance(400);
    }
    for (let t = 0; t < 400; t++) frameDriven.service.update();
    expect(frameDriven.service.snapshot()).toEqual(sparse.service.snapshot());
    expect(frameDriven.port.live().map((s) => s.request.assetId)).toEqual(["BGM_B"]);
  });
});

describe("user operation: scene flow with muted audio still runs", () => {
  it("walks map -> cooking -> event -> return and leaves only the correct BGM audible", () => {
    const { service, port, clock } = makeService();
    service.transitionBgm("bgm.a", 300);
    clock.advance(500);
    service.transitionBgm("bgm.b", 300, { ownerScene: "cooking" });
    clock.advance(200);
    for (let i = 0; i < 20; i++) {
      service.play("sfx.drop", { ownerScene: "cooking" });
      service.play("sfx.bubble", { ownerScene: "cooking" });
      clock.advance(10);
    }
    service.disposeScene("cooking");
    clock.advance(1000);
    service.update();
    const audible = port.live().map((s) => s.request.assetId);
    expect(audible).toEqual(["BGM_A"]);
    expect(service.snapshot().activeSfx).toEqual([]);
  });
});
