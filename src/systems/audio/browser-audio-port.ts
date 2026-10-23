import type { AudioPlaybackPort, PlaybackHandle, PlaybackRequest } from "./audio-service.js";

export interface AudioElementPort {
  src: string;
  loop: boolean;
  volume: number;
  currentTime: number;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: "ended" | "error", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "ended" | "error", listener: () => void): void;
}

export type AudioElementFactory = () => AudioElementPort;
export type AudioUrlResolver = (assetId: string) => string | undefined;

/** HTML audio adapter. Asset availability and rights/status policy remain with the caller. */
export class BrowserAudioPlaybackPort implements AudioPlaybackPort {
  constructor(
    private readonly resolveUrl: AudioUrlResolver,
    private readonly createAudio: AudioElementFactory = () => new Audio(),
  ) {}

  start(request: PlaybackRequest): PlaybackHandle {
    const url = this.resolveUrl(request.assetId);
    if (!url) throw new Error("audio_asset_unavailable");

    const element = this.createAudio();
    element.src = url;
    element.loop = request.loop;
    element.volume = normalizeGain(request.gain);
    let stopped = false;
    let endedListener: (() => void) | undefined;
    let failureListener: (() => void) | undefined;
    let failed = false;
    const notifyEnded = (): void => endedListener?.();
    const notifyFailure = (): void => failureListener?.();
    element.addEventListener("ended", notifyEnded, { once: true });

    const stop = (): void => {
      if (stopped) return;
      stopped = true;
      element.removeEventListener("ended", notifyEnded);
      element.removeEventListener("error", fail);
      endedListener = undefined;
      failureListener = undefined;
      try { element.pause(); } catch { /* a detached media element is already silent */ }
      try { element.currentTime = 0; } catch { /* metadata may not have loaded */ }
    };

    const fail = (): void => {
      if (stopped || failed) return;
      failed = true;
      notifyFailure();
      notifyEnded();
      stop();
    };
    element.addEventListener("error", fail, { once: true });

    try {
      const result = element.play();
      if (result && typeof result.then === "function") void result.catch(fail);
    } catch (error) {
      stop();
      throw error;
    }

    return {
      setGain(gain) { if (!stopped) element.volume = normalizeGain(gain); },
      stop,
      setOnEnded(listener) { endedListener = listener; },
      setOnFailure(listener) { failureListener = listener; },
    };
  }
}

function normalizeGain(gain: number): number {
  return Number.isFinite(gain) ? Math.min(1, Math.max(0, gain)) : 0;
}
