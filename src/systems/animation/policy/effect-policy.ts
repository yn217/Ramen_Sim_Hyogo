export type EffectKind = "primary" | "overlay";
export type EffectPlayback = "play_once" | "loop";

export interface EffectRequest {
  assetId: string;
  targetId: string;
  priority: number;
  kind?: EffectKind;
  playback?: EffectPlayback;
  sessionId?: string;
  lineId?: string;
}

export interface EffectRequestDecision {
  accepted: boolean;
  requestId: string;
  cancelledRequestIds: string[];
  presentation: "animated" | "static";
  /** Decorator effects must never capture pointer input. */
  blocksPointer: false;
  reason?: "duplicate_line_effect" | "priority_not_higher";
}

interface ActiveEffect {
  requestId: string;
  dedupeKey?: string;
  request: EffectRequest;
}
interface SeenLineEffect { requestId: string; targetId: string; sessionId: string }

function validateRequest(request: EffectRequest): void {
  if (!request || typeof request.assetId !== "string" || !request.assetId.trim() ||
    typeof request.targetId !== "string" || !request.targetId.trim() ||
    !Number.isFinite(request.priority) ||
    (request.kind !== undefined && request.kind !== "primary" && request.kind !== "overlay") ||
    (request.playback !== undefined && request.playback !== "play_once" && request.playback !== "loop") ||
    (request.sessionId !== undefined && !request.sessionId.trim()) ||
    (request.lineId !== undefined && !request.lineId.trim())) throw new Error("invalid_effect_request");
}

/**
 * Engine-independent arbitration for decorative effects. It returns cancellation IDs;
 * the renderer/controller owns and stops the corresponding playback handles.
 */
export class EffectPolicy {
  private readonly active = new Map<string, ActiveEffect>();
  private readonly seenLineEffects = new Map<string, SeenLineEffect>();
  private sequence = 0;
  private motionReduced: boolean;

  constructor(reducedMotion = false) { this.motionReduced = reducedMotion; }

  get reducedMotion(): boolean { return this.motionReduced; }

  request(request: EffectRequest): EffectRequestDecision {
    validateRequest(request);
    const kind = request.kind ?? "primary";
    const dedupeKey = request.sessionId && request.lineId
      ? `${request.sessionId}\0${request.targetId}\0${request.lineId}\0${request.assetId}`
      : undefined;
    if (dedupeKey) {
      const previous = this.seenLineEffects.get(dedupeKey);
      if (previous) return this.decision(false, previous.requestId, [], "duplicate_line_effect");
    }

    const requestId = `effect-${++this.sequence}`;
    const cancelledRequestIds: string[] = [];
    if (kind === "primary") {
      const previousPrimary = [...this.active.values()].find((effect) =>
        effect.request.targetId === request.targetId && (effect.request.kind ?? "primary") === "primary");
      if (previousPrimary) {
        if (request.priority <= previousPrimary.request.priority) {
          return this.decision(false, requestId, [], "priority_not_higher");
        }
        this.active.delete(previousPrimary.requestId);
        cancelledRequestIds.push(previousPrimary.requestId);
      }
    }

    const storedRequest = structuredClone({ ...request, kind });
    this.active.set(requestId, { requestId, ...(dedupeKey ? { dedupeKey } : {}), request: storedRequest });
    if (dedupeKey && request.sessionId) this.seenLineEffects.set(dedupeKey, { requestId, targetId: request.targetId, sessionId: request.sessionId });
    return this.decision(true, requestId, cancelledRequestIds);
  }

  /** Marks a one-shot playback as finished but keeps its line identity to prevent language-switch replay. */
  complete(requestId: string): boolean { return this.active.delete(requestId); }

  /** Cancels one request and releases its line identity so an explicit replay may be requested. */
  cancelRequest(requestId: string): boolean {
    const effect = this.active.get(requestId);
    if (!effect) return false;
    this.active.delete(requestId);
    if (effect.dedupeKey && this.seenLineEffects.get(effect.dedupeKey)?.requestId === requestId) {
      this.seenLineEffects.delete(effect.dedupeKey);
    }
    return true;
  }

  isActive(requestId: string): boolean { return this.active.has(requestId); }

  cancelTarget(targetId: string): string[] {
    const cancelled: string[] = [];
    for (const [requestId, effect] of this.active) {
      if (effect.request.targetId === targetId) {
        this.active.delete(requestId);
        cancelled.push(requestId);
      }
    }
    for (const [key, seen] of this.seenLineEffects) {
      if (seen.targetId === targetId) this.seenLineEffects.delete(key);
    }
    return cancelled;
  }

  cancelSession(sessionId: string): string[] {
    if (!sessionId.trim()) throw new Error("invalid_effect_session_id");
    const cancelled: string[] = [];
    for (const [requestId, effect] of this.active) {
      if (effect.request.sessionId === sessionId) {
        this.active.delete(requestId);
        cancelled.push(requestId);
      }
    }
    for (const [key, seen] of this.seenLineEffects) if (seen.sessionId === sessionId) this.seenLineEffects.delete(key);
    return cancelled;
  }

  /** Returns active requests whose presentation must be updated after a preference change. */
  setReducedMotion(enabled: boolean): string[] {
    if (this.motionReduced === enabled) return [];
    this.motionReduced = enabled;
    return [...this.active.keys()];
  }

  activeRequests(): Array<{ requestId: string; request: EffectRequest }> {
    return [...this.active.values()].map(({ requestId, request }) => ({ requestId, request: structuredClone(request) }));
  }

  private decision(accepted: boolean, requestId: string, cancelledRequestIds: string[], reason?: EffectRequestDecision["reason"]): EffectRequestDecision {
    return {
      accepted,
      requestId,
      cancelledRequestIds,
      presentation: this.motionReduced ? "static" : "animated",
      blocksPointer: false,
      ...(reason ? { reason } : {}),
    };
  }
}
