import { describe, expect, it } from "vitest";
import { BrowserAudioPlaybackPort, type AudioElementPort } from "../../src/systems/audio/browser-audio-port.js";
import type { PlaybackRequest } from "../../src/systems/audio/audio-service.js";

class FakeAudio implements AudioElementPort {
  src = "";
  loop = false;
  volume = 1;
  currentTime = 0;
  paused = false;
  ended: (() => void) | undefined;
  playCalls = 0;
  pauseCalls = 0;
  addEventListener(_type: "ended", listener: () => void): void { this.ended = listener; }
  play(): void { this.playCalls += 1; }
  pause(): void { this.pauseCalls += 1; this.paused = true; }
}

const request: PlaybackRequest = { assetId: "SFX001", bus: "sfx", loop: false, gain: 1.5 };

describe("BrowserAudioPlaybackPort", () => {
  it("starts the resolved asset, clamps gain, updates it, and stops idempotently", () => {
    const element = new FakeAudio();
    const port = new BrowserAudioPlaybackPort((id) => id === "SFX001" ? "/audio/click.ogg" : undefined, () => element);
    const handle = port.start(request);
    expect(element.src).toBe("/audio/click.ogg");
    expect(element.volume).toBe(1);
    expect(element.playCalls).toBe(1);
    handle.setGain(-0.5);
    expect(element.volume).toBe(0);
    handle.stop();
    handle.stop();
    expect(element.pauseCalls).toBe(1);
  });

  it("fails closed when no approved asset URL is resolved", () => {
    const port = new BrowserAudioPlaybackPort(() => undefined, () => new FakeAudio());
    expect(() => port.start(request)).toThrow("audio_asset_unavailable");
  });

  it("notifies the service when a one-shot naturally ends", () => {
    const element = new FakeAudio();
    const handle = new BrowserAudioPlaybackPort(() => "/audio/click.ogg", () => element).start(request);
    let ended = 0;
    handle.setOnEnded?.(() => { ended += 1; });
    element.ended?.();
    expect(ended).toBe(1);
  });
});
