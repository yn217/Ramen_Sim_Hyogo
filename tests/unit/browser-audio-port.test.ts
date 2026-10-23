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
  failed: (() => void) | undefined;
  removedListeners: Array<{ type: "ended" | "error"; listener: () => void }> = [];
  playCalls = 0;
  pauseCalls = 0;
  playResult: Promise<void> = Promise.resolve();
  addEventListener(type: "ended" | "error", listener: () => void): void {
    if (type === "ended") this.ended = listener;
    else this.failed = listener;
  }
  removeEventListener(type: "ended" | "error", listener: () => void): void {
    this.removedListeners.push({ type, listener });
    if (type === "ended" && this.ended === listener) this.ended = undefined;
    if (type === "error" && this.failed === listener) this.failed = undefined;
  }
  play(): Promise<void> { this.playCalls += 1; return this.playResult; }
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
    expect(element.removedListeners.map(({ type }) => type)).toEqual(["ended", "error"]);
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

  it("reports asynchronous play rejection so the service can retry after user input", async () => {
    const element = new FakeAudio();
    element.playResult = Promise.reject(new Error("NotAllowedError"));
    const handle = new BrowserAudioPlaybackPort(() => "/audio/theme.ogg", () => element).start({ ...request, bus: "bgm", loop: true });
    let failures = 0;
    let ended = 0;
    handle.setOnFailure?.(() => { failures += 1; });
    handle.setOnEnded?.(() => { ended += 1; });

    await Promise.resolve();
    await Promise.resolve();

    expect(failures).toBe(1);
    expect(ended).toBe(1);
    expect(element.pauseCalls).toBe(1);
  });

  it("reports asynchronous media load/decode errors and releases the element", () => {
    const element = new FakeAudio();
    const handle = new BrowserAudioPlaybackPort(() => "/audio/theme.ogg", () => element).start({ ...request, bus: "bgm", loop: true });
    let failures = 0;
    let ended = 0;
    handle.setOnFailure?.(() => { failures += 1; });
    handle.setOnEnded?.(() => { ended += 1; });

    element.failed?.();

    expect(failures).toBe(1);
    expect(ended).toBe(1);
    expect(element.pauseCalls).toBe(1);
    expect(element.currentTime).toBe(0);
  });

  it("ignores a late media error after an intentional stop", () => {
    const element = new FakeAudio();
    const handle = new BrowserAudioPlaybackPort(() => "/audio/theme.ogg", () => element).start({ ...request, bus: "bgm", loop: true });
    let failures = 0;
    handle.setOnFailure?.(() => { failures += 1; });
    handle.stop();
    element.failed?.();

    expect(failures).toBe(0);
    expect(element.pauseCalls).toBe(1);
    expect(element.failed).toBeUndefined();
  });

  it("releases ended and failure callbacks when stopped after natural completion", () => {
    const element = new FakeAudio();
    const handle = new BrowserAudioPlaybackPort(() => "/audio/click.ogg", () => element).start(request);
    let ended = 0;
    handle.setOnEnded?.(() => { ended += 1; });

    element.ended?.();
    expect(ended).toBe(1);
    handle.stop();

    expect(element.ended).toBeUndefined();
    expect(element.failed).toBeUndefined();
    expect(element.removedListeners.map(({ type }) => type)).toEqual(["ended", "error"]);
  });
});
