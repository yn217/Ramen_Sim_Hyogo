export type SequencePlaybackMode = "play_once" | "loop";

export interface SpriteSequenceDefinition {
  frameCount: number;
  frameRate: number;
  durationSeconds: number;
  playback: SequencePlaybackMode;
}

export interface SpriteSequenceOptions {
  reducedMotion?: boolean;
  /** Must be selected from reviewed content metadata; the player never guesses a readable pose. */
  staticFallbackFrame?: number;
}

export interface SpriteSequenceSample {
  frameIndex: number;
  elapsedSeconds: number;
  isPlaying: boolean;
  completed: boolean;
}

function validateDefinition(definition: SpriteSequenceDefinition): void {
  if (!definition || !Number.isSafeInteger(definition.frameCount) || definition.frameCount <= 0 ||
    !Number.isFinite(definition.frameRate) || definition.frameRate <= 0 ||
    !Number.isFinite(definition.durationSeconds) || definition.durationSeconds <= 0 ||
    !["play_once", "loop"].includes(definition.playback)) throw new Error("invalid_sprite_sequence_definition");
  const expectedDuration = definition.frameCount / definition.frameRate;
  if (Math.abs(expectedDuration - definition.durationSeconds) > Math.max(0.001, definition.durationSeconds * 0.001)) {
    throw new Error("sprite_sequence_timing_mismatch");
  }
}

/**
 * Renderer-independent frame selection. Call sample() with a monotonic time in seconds;
 * no timer, renderer object, or game state is owned or modified by this player.
 */
export class SpriteSequencePlayer {
  private readonly definition: SpriteSequenceDefinition;
  private readonly reducedMotion: boolean;
  private readonly staticFallbackFrame: number | undefined;
  private startedAt: number | null = null;
  private cancelled = false;

  constructor(definition: SpriteSequenceDefinition, options: SpriteSequenceOptions = {}) {
    validateDefinition(definition);
    this.definition = { ...definition };
    this.reducedMotion = options.reducedMotion ?? false;
    this.staticFallbackFrame = options.staticFallbackFrame;
    if (options.staticFallbackFrame !== undefined && (!Number.isInteger(options.staticFallbackFrame) ||
      options.staticFallbackFrame < 0 || options.staticFallbackFrame >= definition.frameCount)) {
      throw new Error("invalid_static_fallback_frame");
    }
    if (this.reducedMotion && this.staticFallbackFrame === undefined) throw new Error("static_fallback_frame_required");
  }

  start(monotonicTimeSeconds: number): void {
    if (!Number.isFinite(monotonicTimeSeconds) || monotonicTimeSeconds < 0) throw new Error("invalid_monotonic_time");
    this.startedAt = monotonicTimeSeconds;
    this.cancelled = false;
  }

  /** Returns null after cancellation, so a renderer can remove the overlay immediately. */
  sample(monotonicTimeSeconds: number): SpriteSequenceSample | null {
    if (this.cancelled) return null;
    if (this.startedAt === null) throw new Error("sprite_sequence_not_started");
    if (!Number.isFinite(monotonicTimeSeconds) || monotonicTimeSeconds < 0) throw new Error("invalid_monotonic_time");

    const elapsedSeconds = Math.max(0, monotonicTimeSeconds - this.startedAt);
    if (this.reducedMotion) {
      return { frameIndex: this.staticFallbackFrame!, elapsedSeconds, isPlaying: false, completed: true };
    }
    if (this.definition.playback === "play_once" && elapsedSeconds >= this.definition.durationSeconds) {
      return { frameIndex: this.definition.frameCount - 1, elapsedSeconds: this.definition.durationSeconds, isPlaying: false, completed: true };
    }

    const sequenceTime = this.definition.playback === "loop"
      ? elapsedSeconds % this.definition.durationSeconds
      : elapsedSeconds;
    const frameIndex = Math.min(this.definition.frameCount - 1, Math.floor(sequenceTime * this.definition.frameRate));
    return { frameIndex, elapsedSeconds, isPlaying: true, completed: false };
  }

  cancel(): void { this.cancelled = true; }
}
