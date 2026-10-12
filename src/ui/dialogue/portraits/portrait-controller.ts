/**
 * DIA02 PortraitController. Decides which character stands on which side, which
 * expression is shown, and who is speaking. It does not draw anything.
 *
 * Expression changes use generation tokens. A change requested with setExpression
 * is applied only by commitExpression, and only while its generation is still the
 * newest for that character. Any later speak, setExpression, cancelExpression or hide
 * makes older tickets stale, so a slow asset load can never bring back an old
 * expression. Cancelling never changes the committed state.
 *
 * Anchors are resolved in logical px through the shared AnchorResolver. Frames are
 * logical rectangles (the rendered sprite box), so after a window resize the same
 * logical point maps to the same place on the sprite through GameViewport.
 */

import {
  AnchorResolver,
  type AnchorOffset,
  type AnchorResolution,
  type EmotionAnchor,
  type LocalAnchorMap,
} from "../../../systems/animation/anchors/anchor-resolver.js";
import type { LogicalRect } from "../../layout/game-viewport.js";
import type { PortraitCatalog } from "./portrait-catalog.js";

export type PortraitSide = "left" | "right";

export interface PortraitSlot {
  readonly characterId: string;
  readonly side: PortraitSide;
  readonly portraitId: string;
  readonly expressionId: string;
  readonly speaking: boolean;
  readonly mirrored: boolean;
  readonly frame: LogicalRect;
}

export interface PortraitControllerOptions {
  readonly catalog: PortraitCatalog;
  /** Rendered sprite box per side, in logical px. */
  readonly frames: Readonly<Record<PortraitSide, LogicalRect>>;
  /** Horizontal flip per side. Default: left faces right (not mirrored), right is mirrored. */
  readonly mirrored?: Readonly<Record<PortraitSide, boolean>>;
  /** Normalized local anchor markers for each portrait asset. Missing entries mean the effect has no anchor. */
  readonly localAnchors?: (portraitId: string) => LocalAnchorMap | undefined;
}

export type SpeakResult =
  | { readonly ok: true; readonly kind: "narration" }
  | { readonly ok: true; readonly kind: "character"; readonly slot: PortraitSlot; readonly expressionFallback: boolean }
  | { readonly ok: false; readonly reason: "unknown_speaker" | "legacy_speaker_id"; readonly replacementId?: string };

export interface ExpressionTicket {
  readonly characterId: string;
  readonly generation: number;
  readonly expressionId: string;
  readonly expressionFallback: boolean;
}

interface VisibleState {
  side: PortraitSide;
  portraitId: string;
  expressionId: string;
  speaking: boolean;
}

/** Default frames for a 1920x1080 canvas. Both sprites sit above the dialogue panel. */
export function defaultPortraitFrames(logicalWidth = 1920, logicalHeight = 1080): Record<PortraitSide, LogicalRect> {
  const top = logicalHeight * 0.08;
  const height = logicalHeight * 0.64;
  const width = logicalWidth * 0.34;
  return {
    left: { x: logicalWidth * 0.03, y: top, width, height },
    right: { x: logicalWidth * 0.63, y: top, width, height },
  };
}

export class PortraitController {
  private readonly catalog: PortraitCatalog;
  private readonly frames: Readonly<Record<PortraitSide, LogicalRect>>;
  private readonly mirrored: Readonly<Record<PortraitSide, boolean>>;
  private readonly localAnchors: (portraitId: string) => LocalAnchorMap | undefined;
  private readonly anchorResolver = new AnchorResolver();
  private readonly visible = new Map<string, VisibleState>();
  private readonly generations = new Map<string, number>();

  constructor(options: PortraitControllerOptions) {
    this.catalog = options.catalog;
    this.frames = options.frames;
    this.mirrored = options.mirrored ?? { left: false, right: true };
    this.localAnchors = options.localAnchors ?? (() => undefined);
    for (const side of ["left", "right"] as const) {
      const frame = this.frames[side];
      if (![frame.x, frame.y, frame.width, frame.height].every(Number.isFinite) || frame.width <= 0 || frame.height <= 0) {
        throw new RangeError("invalid_portrait_frame");
      }
    }
  }

  /**
   * Makes a speaker the active one: shows them on `side`, and clears the speaking flag
   * from everyone else. A character already visible on the other side moves. A character
   * already on that side is replaced. Narration only clears the speaking flag.
   */
  speak(speakerId: string, side: PortraitSide, expressionId?: string): SpeakResult {
    const resolved = this.catalog.resolveSpeaker(speakerId);
    if (resolved.kind === "narration") {
      this.clearSpeaking();
      return { ok: true, kind: "narration" };
    }
    if (resolved.kind === "unknown") {
      return resolved.replacementId !== undefined
        ? { ok: false, reason: resolved.reason, replacementId: resolved.replacementId }
        : { ok: false, reason: resolved.reason };
    }

    const portrait = this.catalog.resolvePortrait(speakerId, expressionId);
    if (!portrait) return { ok: false, reason: "unknown_speaker" };
    const characterId = portrait.characterId;

    for (const [otherId, state] of this.visible) {
      if (otherId !== characterId && state.side === side) this.hideInternal(otherId);
    }
    this.bumpGeneration(characterId);
    this.clearSpeaking();
    this.visible.set(characterId, {
      side,
      portraitId: portrait.portraitId,
      expressionId: portrait.expressionId,
      speaking: true,
    });
    return {
      ok: true,
      kind: "character",
      slot: this.slotOf(characterId)!,
      expressionFallback: portrait.expressionFallback,
    };
  }

  /**
   * Requests an expression change for a visible character. The change is not applied
   * until commitExpression is called with the returned ticket. Returns undefined when
   * the character is not visible.
   */
  setExpression(characterId: string, expressionId: string): ExpressionTicket | undefined {
    const state = this.visible.get(characterId);
    if (!state) return undefined;
    // Character IDs are the speaker IDs in story-characters.json, so the lookup goes by character ID.
    const portrait = this.catalog.resolvePortrait(characterId, expressionId);
    if (!portrait) return undefined;
    const generation = this.bumpGeneration(characterId);
    return { characterId, generation, expressionId: portrait.expressionId, expressionFallback: portrait.expressionFallback };
  }

  /** Applies a ticket only if it is still the newest request and the character is still visible. */
  commitExpression(ticket: ExpressionTicket): boolean {
    const state = this.visible.get(ticket.characterId);
    if (!state) return false;
    if (this.generations.get(ticket.characterId) !== ticket.generation) return false;
    this.visible.set(ticket.characterId, { ...state, expressionId: ticket.expressionId });
    return true;
  }

  /** Invalidates pending expression tickets for a character. The committed expression stays. */
  cancelExpression(characterId: string): void {
    this.bumpGeneration(characterId);
  }

  hide(characterId: string): void {
    this.hideInternal(characterId);
  }

  hideAll(): void {
    for (const id of [...this.visible.keys()]) this.hideInternal(id);
  }

  slot(characterId: string): PortraitSlot | undefined {
    return this.slotOf(characterId);
  }

  /** Visible slots, left side before right side. */
  slots(): readonly PortraitSlot[] {
    return ([...this.visible.keys()].map((id) => this.slotOf(id)!)).sort((a, b) => (a.side === b.side ? 0 : a.side === "left" ? -1 : 1));
  }

  generationOf(characterId: string): number {
    return this.generations.get(characterId) ?? 0;
  }

  /** Anchor point in logical px for a visible character, or null if the character or marker is missing. */
  anchorPoint(characterId: string, anchor: EmotionAnchor, offset: AnchorOffset = { x: 0, y: 0 }): AnchorResolution | null {
    const slot = this.slotOf(characterId);
    if (!slot) return null;
    const local = this.localAnchors(slot.portraitId) ?? {};
    return this.anchorResolver.resolve(anchor, {
      x: slot.frame.x,
      y: slot.frame.y,
      width: slot.frame.width,
      height: slot.frame.height,
      mirrored: slot.mirrored,
    }, local, offset);
  }

  private slotOf(characterId: string): PortraitSlot | undefined {
    const state = this.visible.get(characterId);
    if (!state) return undefined;
    return {
      characterId,
      side: state.side,
      portraitId: state.portraitId,
      expressionId: state.expressionId,
      speaking: state.speaking,
      mirrored: this.mirrored[state.side],
      frame: this.frames[state.side],
    };
  }

  private clearSpeaking(): void {
    for (const state of this.visible.values()) state.speaking = false;
  }

  private hideInternal(characterId: string): void {
    if (!this.visible.delete(characterId)) return;
    this.bumpGeneration(characterId);
  }

  private bumpGeneration(characterId: string): number {
    const next = (this.generations.get(characterId) ?? 0) + 1;
    this.generations.set(characterId, next);
    return next;
  }
}
