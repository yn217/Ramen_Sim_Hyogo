import { AUDIO_CUES, type AudioBus, type AudioCue } from "./audio-catalog.js";
import { AudioMixer, normalizeVolume, type VolumeBus, type VolumeSnapshot } from "./audio-mixer.js";

/**
 * AUDIO01 AudioService.
 *
 * Engine-independent. Real playback goes through AudioPlaybackPort (injected adapter).
 * All state transitions are driven by the injected clock, never by frame/animation callbacks.
 * Calls never throw because of playback failures; a failed start yields a silent handle.
 * Call update() periodically (or rely on any public call) so finished crossfades are released.
 */

export interface PlaybackRequest {
  readonly assetId: string;
  readonly bus: AudioBus;
  readonly loop: boolean;
  readonly gain: number;
}

export interface PlaybackHandle {
  setGain(gain: number): void;
  stop(): void;
  setOnEnded?(listener: () => void): void;
  /** Reports asynchronous start failures such as a browser autoplay denial. */
  setOnFailure?(listener: () => void): void;
}

/** May throw (for example, a browser autoplay block). The service treats a throw as a silent cue. */
export interface AudioPlaybackPort {
  start(request: PlaybackRequest): PlaybackHandle;
}

export interface AudioClock {
  now(): number;
}

export interface PlayOptions {
  readonly ownerScene?: string;
  readonly onceToken?: string;
}

export interface BgmOptions {
  readonly ownerScene?: string;
}

export interface PlayHandle {
  stop(): void;
}

export interface AudioServiceOptions {
  readonly port: AudioPlaybackPort;
  readonly clock: AudioClock;
  readonly cues?: readonly AudioCue[];
  /** Asset gate. Defaults to "nothing is playable" so the service is silent until an asset is confirmed. */
  readonly isPlayable?: (assetId: string) => boolean;
  /** Safe concurrent SFX/voice voice cap. */
  readonly maxConcurrentSfx?: number;
  readonly volumes?: Partial<VolumeSnapshot>;
}

export interface AudioServiceSnapshot {
  readonly bgm: { readonly cueId: string; readonly ownerScene: string | null } | null;
  readonly fadingBgm: readonly string[];
  readonly activeSfx: readonly string[];
  readonly background: boolean;
  readonly volumes: VolumeSnapshot;
}

const SILENT_HANDLE: PlayHandle = Object.freeze({ stop: () => undefined });
const DEFAULT_MAX_CONCURRENT_SFX = 8;

interface SfxEntry {
  readonly seq: number;
  readonly cueId: string;
  readonly bus: AudioBus;
  readonly priority: number;
  readonly ownerScene: string | undefined;
  readonly handle: PlaybackHandle;
  live: boolean;
}

interface Fade {
  readonly kind: "in" | "out";
  readonly start: number;
  readonly end: number;
}

interface BgmTrack {
  readonly cueId: string;
  ownerScene: string | undefined;
  handle: PlaybackHandle | null;
  fade: Fade | null;
  live: boolean;
}

interface BgmStackEntry {
  readonly cueId: string;
  readonly ownerScene: string | undefined;
}

function safeSetGain(handle: PlaybackHandle, gain: number): void {
  try {
    handle.setGain(gain);
  } catch {
    // A failing adapter must not break game state.
  }
}

function safeStop(handle: PlaybackHandle): void {
  try {
    handle.stop();
  } catch {
    // Stopping a dead handle is a no-op.
  }
}

function fadeFactor(fade: Fade | null, now: number): number {
  if (fade === null) return 1;
  const duration = fade.end - fade.start;
  const progress = duration <= 0 ? 1 : Math.min(1, Math.max(0, (now - fade.start) / duration));
  return fade.kind === "in" ? progress : 1 - progress;
}

export class AudioService {
  private readonly port: AudioPlaybackPort;
  private readonly clock: AudioClock;
  private readonly cues: ReadonlyMap<string, AudioCue>;
  private readonly isPlayable: (assetId: string) => boolean;
  private readonly maxConcurrentSfx: number;
  private readonly mixer: AudioMixer;
  private readonly sfxEntries: SfxEntry[] = [];
  private readonly lastStarted = new Map<string, number>();
  private readonly consumedTokens = new Set<string>();
  private readonly bgmStack: BgmStackEntry[] = [];
  private bgmCurrent: BgmTrack | null = null;
  private bgmFading: BgmTrack[] = [];
  private background = false;
  private disposed = false;
  private seq = 0;

  constructor(options: AudioServiceOptions) {
    this.port = options.port;
    this.clock = options.clock;
    this.cues = new Map((options.cues ?? AUDIO_CUES).map((cue) => [cue.id, cue] as const));
    this.isPlayable = options.isPlayable ?? (() => false);
    const max = options.maxConcurrentSfx ?? DEFAULT_MAX_CONCURRENT_SFX;
    this.maxConcurrentSfx = Number.isInteger(max) && max > 0 ? max : DEFAULT_MAX_CONCURRENT_SFX;
    this.mixer = new AudioMixer(options.volumes ?? {});
  }

  /** Plays a one-shot SFX/voice cue. BGM cues must go through transitionBgm. Never throws. */
  play(cueId: string, options: PlayOptions = {}): PlayHandle {
    if (this.disposed) return SILENT_HANDLE;
    this.reconcile();
    const cue = this.cues.get(cueId);
    if (!cue || cue.kind === "bgm" || this.background) return SILENT_HANDLE;
    const assetId = cue.assetId;
    if (assetId === null || !this.isPlayable(assetId)) return SILENT_HANDLE;

    const token = options.onceToken;
    if (token !== undefined && this.consumedTokens.has(token)) return SILENT_HANDLE;

    const now = this.clock.now();
    const cooldown = cue.cooldownMs ?? 0;
    const last = this.lastStarted.get(cue.id);
    if (last !== undefined && cooldown > 0 && now - last < cooldown) return SILENT_HANDLE;

    const victim = this.findEvictionVictim();
    const atCapacity = this.sfxEntries.length >= this.maxConcurrentSfx;
    if (atCapacity && (victim === undefined || cue.priority <= victim.priority)) return SILENT_HANDLE;

    let handle: PlaybackHandle;
    try {
      handle = this.port.start({ assetId, bus: cue.bus, loop: cue.loop === true, gain: this.gainFor(cue.bus) });
    } catch {
      return SILENT_HANDLE;
    }

    if (atCapacity && victim !== undefined) this.releaseSfx(victim);

    const entry: SfxEntry = {
      seq: ++this.seq,
      cueId: cue.id,
      bus: cue.bus,
      priority: cue.priority,
      ownerScene: options.ownerScene,
      handle,
      live: true,
    };
    this.sfxEntries.push(entry);
    handle.setOnEnded?.(() => this.releaseSfx(entry));
    this.lastStarted.set(cue.id, now);
    if (token !== undefined) this.consumedTokens.add(token);
    return { stop: () => this.releaseSfx(entry) };
  }

  /**
   * Crossfades to a new BGM. Requesting the current cue again is a no-op (no restart).
   * At most two BGM tracks are live: the new one plus the single outgoing one, which is released when its fade ends.
   * With an ownerScene, the previous track is remembered so disposeScene can return to it.
   */
  transitionBgm(nextCueId: string, durationMs: number, options: BgmOptions = {}): void {
    if (this.disposed) return;
    this.reconcile();
    const current = this.bgmCurrent;
    if (current !== null && current.cueId === nextCueId) {
      const owner = options.ownerScene;
      if (current.ownerScene !== owner) {
        if (owner === undefined) {
          // A global request takes ownership away from any scene and invalidates its return path.
          this.bgmStack.length = 0;
        } else {
          // Remember the previous owner even though the cue itself need not restart. This lets
          // an overlay using the same music return ownership to the scene beneath it.
          this.bgmStack.push({ cueId: current.cueId, ownerScene: current.ownerScene });
        }
        current.ownerScene = owner;
      }
      // Browsers may reject play() asynchronously after the logical transition. Keep the
      // current owner, but let the next user-driven request retry the same BGM.
      if (current.handle === null) {
        current.handle = this.startBgmHandle(nextCueId);
        this.observeBgmFailure(current);
        this.applyBgmGains(this.clock.now());
      }
      return;
    }

    const owner = options.ownerScene;
    if (owner !== undefined) {
      if (current !== null) this.bgmStack.push({ cueId: current.cueId, ownerScene: current.ownerScene });
    } else {
      this.bgmStack.length = 0;
    }
    const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
    this.switchBgm(nextCueId, duration, owner);
  }

  setVolume(bus: VolumeBus, value: number): void {
    if (this.disposed) return;
    this.reconcile();
    if (normalizeVolume(value) === undefined) return;
    this.mixer.setVolume(bus, value);
    this.applyAllGains(this.clock.now());
  }

  setMuted(muted: boolean): void {
    if (this.disposed) return;
    this.reconcile();
    this.mixer.setMuted(muted);
    this.applyAllGains(this.clock.now());
  }

  /** Background: stops SFX/voice, suppresses BGM gain, and rejects new one-shots until foreground. */
  pauseForBackground(isBackground: boolean): void {
    if (this.disposed) return;
    this.reconcile();
    this.background = isBackground;
    if (isBackground) {
      for (const entry of [...this.sfxEntries]) this.releaseSfx(entry);
    }
    this.applyAllGains(this.clock.now());
  }

  /** Releases everything owned by a scene. If the owning scene held the BGM, returns to the previous track. */
  disposeScene(sceneId: string): void {
    if (this.disposed) return;
    this.reconcile();
    for (const entry of [...this.sfxEntries]) {
      if (entry.ownerScene === sceneId) this.releaseSfx(entry);
    }
    for (const track of this.bgmFading) {
      if (track.ownerScene === sceneId) this.killBgm(track);
    }
    this.bgmFading = this.bgmFading.filter((track) => track.live);
    for (let i = this.bgmStack.length - 1; i >= 0; i--) {
      if (this.bgmStack[i]?.ownerScene === sceneId) this.bgmStack.splice(i, 1);
    }
    const current = this.bgmCurrent;
    if (current !== null && current.ownerScene === sceneId) {
      const previous = this.bgmStack.pop();
      if (previous !== undefined) {
        if (previous.cueId === current.cueId) {
          // Same-cue scene ownership is logical only; keep the live handle to avoid a restart.
          current.ownerScene = previous.ownerScene;
        } else {
          this.switchBgm(previous.cueId, 0, previous.ownerScene);
        }
      } else {
        this.killBgm(current);
        this.bgmCurrent = null;
      }
    }
    this.applyAllGains(this.clock.now());
  }

  /** Stops every owned playback when the application/audio adapter is disposed. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of [...this.sfxEntries]) this.releaseSfx(entry);
    if (this.bgmCurrent !== null) this.killBgm(this.bgmCurrent);
    for (const track of this.bgmFading) this.killBgm(track);
    this.bgmCurrent = null;
    this.bgmFading = [];
    this.bgmStack.length = 0;
  }

  /** Advances clock-driven fades and releases finished outgoing tracks. Safe to call at any cadence. */
  update(): void {
    if (this.disposed) return;
    this.reconcile();
  }

  getVolumes(): VolumeSnapshot {
    return this.mixer.snapshot();
  }

  snapshot(): AudioServiceSnapshot {
    if (this.disposed) {
      return {
        bgm: null,
        fadingBgm: [],
        activeSfx: [],
        background: this.background,
        volumes: this.mixer.snapshot(),
      };
    }
    this.reconcile();
    const current = this.bgmCurrent;
    return {
      bgm: current === null ? null : { cueId: current.cueId, ownerScene: current.ownerScene ?? null },
      fadingBgm: this.bgmFading.map((track) => track.cueId),
      activeSfx: this.sfxEntries.map((entry) => entry.cueId),
      background: this.background,
      volumes: this.mixer.snapshot(),
    };
  }

  private gainFor(bus: AudioBus): number {
    return this.background ? 0 : this.mixer.gainFor(bus);
  }

  private switchBgm(nextCueId: string, duration: number, owner: string | undefined): void {
    const now = this.clock.now();
    const current = this.bgmCurrent;

    // Keep at most one outgoing track: anything already fading is released right now.
    const revivedIndex = this.bgmFading.findIndex((track) => track.cueId === nextCueId);
    const revived = revivedIndex >= 0 ? this.bgmFading.splice(revivedIndex, 1)[0] : undefined;
    for (const track of this.bgmFading) this.killBgm(track);
    this.bgmFading = [];

    if (current !== null) {
      if (duration > 0) {
        current.fade = { kind: "out", start: now, end: now + duration };
        this.bgmFading.push(current);
      } else {
        this.killBgm(current);
      }
    }

    let next: BgmTrack;
    if (revived !== undefined) {
      revived.ownerScene = owner;
      revived.fade = duration > 0 ? { kind: "in", start: now, end: now + duration } : null;
      if (revived.handle === null) revived.handle = this.startBgmHandle(nextCueId);
      next = revived;
    } else {
      next = {
        cueId: nextCueId,
        ownerScene: owner,
        handle: this.startBgmHandle(nextCueId),
        fade: duration > 0 ? { kind: "in", start: now, end: now + duration } : null,
        live: true,
      };
    }
    this.bgmCurrent = next;
    this.observeBgmFailure(next);
    this.applyAllGains(now);
  }

  private observeBgmFailure(track: BgmTrack): void {
    track.handle?.setOnFailure?.(() => {
      if (!track.live) return;
      track.handle = null;
      if (this.bgmCurrent === track) this.applyBgmGains(this.clock.now());
    });
  }

  private startBgmHandle(cueId: string): PlaybackHandle | null {
    const cue = this.cues.get(cueId);
    if (!cue || cue.kind !== "bgm") return null;
    const assetId = cue.assetId;
    if (assetId === null || !this.isPlayable(assetId)) return null;
    try {
      return this.port.start({ assetId, bus: "bgm", loop: cue.loop !== false, gain: 0 });
    } catch {
      return null;
    }
  }

  private reconcile(): void {
    const now = this.clock.now();
    const stillFading: BgmTrack[] = [];
    for (const track of this.bgmFading) {
      if (track.fade !== null && now >= track.fade.end) this.killBgm(track);
      else stillFading.push(track);
    }
    this.bgmFading = stillFading;
    const current = this.bgmCurrent;
    if (current !== null && current.fade !== null && now >= current.fade.end) current.fade = null;
    this.applyBgmGains(now);
  }

  private applyAllGains(now: number): void {
    this.applyBgmGains(now);
    for (const entry of this.sfxEntries) {
      if (entry.live) safeSetGain(entry.handle, this.gainFor(entry.bus));
    }
  }

  private applyBgmGains(now: number): void {
    const apply = (track: BgmTrack): void => {
      if (track.live && track.handle !== null) {
        safeSetGain(track.handle, this.gainFor("bgm") * fadeFactor(track.fade, now));
      }
    };
    if (this.bgmCurrent !== null) apply(this.bgmCurrent);
    for (const track of this.bgmFading) apply(track);
  }

  private killBgm(track: BgmTrack): void {
    if (!track.live) return;
    track.live = false;
    if (track.handle !== null) safeStop(track.handle);
  }

  private releaseSfx(entry: SfxEntry): void {
    if (!entry.live) return;
    entry.live = false;
    const index = this.sfxEntries.indexOf(entry);
    if (index >= 0) this.sfxEntries.splice(index, 1);
    safeStop(entry.handle);
  }

  /** Lowest priority first; ties go to the oldest entry. */
  private findEvictionVictim(): SfxEntry | undefined {
    let victim: SfxEntry | undefined;
    for (const entry of this.sfxEntries) {
      if (victim === undefined || entry.priority < victim.priority || (entry.priority === victim.priority && entry.seq < victim.seq)) {
        victim = entry;
      }
    }
    return victim;
  }
}
