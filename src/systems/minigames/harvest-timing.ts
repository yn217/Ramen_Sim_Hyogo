import type { MiniGameDefinition } from "./domain.js";

/** User-selected initial game: three hits, 2.5-second round trip, centered 25% band. */
export interface HarvestTimingConfig {
  schemaVersion: 1;
  gameId: string;
  roundTripMs: number;
  requiredHits: number;
  successWindow: { start: number; end: number };
}

export interface HarvestTimingState {
  hits: number;
  attempts: number;
  failed: boolean;
  /** Global attempt elapsed time of the last hit; each successful round restarts its meter. */
  roundStartedAtMs: number;
}

export function loadHarvestTimingConfig(raw: unknown): HarvestTimingConfig {
  if (!raw || typeof raw !== "object") throw new Error("invalid_harvest_config");
  const config = raw as HarvestTimingConfig;
  if (config.schemaVersion !== 1 || typeof config.gameId !== "string" || !/^[A-Za-z][A-Za-z0-9._-]*$/.test(config.gameId)
    || !Number.isFinite(config.roundTripMs) || config.roundTripMs <= 0
    || !Number.isSafeInteger(config.requiredHits) || config.requiredHits <= 0
    || !config.successWindow || ![config.successWindow.start, config.successWindow.end].every(Number.isFinite)
    || config.successWindow.start < 0 || config.successWindow.end > 1 || config.successWindow.start >= config.successWindow.end) {
    throw new Error("invalid_harvest_config");
  }
  return structuredClone(config);
}

/** Triangular round trip. Input elapsed time, not renderer frame count, owns timing. */
export function harvestPhaseAt(elapsedMs: number, roundTripMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || !Number.isFinite(roundTripMs) || roundTripMs <= 0) throw new Error("invalid_harvest_time");
  const cycle = (elapsedMs % roundTripMs) / roundTripMs;
  return cycle <= 0.5 ? cycle * 2 : (1 - cycle) * 2;
}

/** Input value is monotonic elapsed milliseconds since attempt start. A miss ends the attempt. */
export function createHarvestTimingDefinition(raw: HarvestTimingConfig): MiniGameDefinition<HarvestTimingState> {
  const config = loadHarvestTimingConfig(raw);
  return {
    gameId: config.gameId,
    inputKinds: ["harvest"],
    maxInputs: config.requiredHits,
    initialState: () => ({ hits: 0, attempts: 0, failed: false, roundStartedAtMs: 0 }),
    reduce: (state, input) => {
      if (state.failed || state.hits === config.requiredHits) return { ...state };
      const elapsed = input.value;
      if (elapsed === undefined || elapsed < state.roundStartedAtMs || !Number.isFinite(elapsed)) {
        return { ...state, attempts: state.attempts + 1, failed: true };
      }
      const phase = harvestPhaseAt(elapsed - state.roundStartedAtMs, config.roundTripMs);
      const hit = phase >= config.successWindow.start && phase <= config.successWindow.end;
      return { hits: state.hits + (hit ? 1 : 0), attempts: state.attempts + 1,
        failed: !hit, roundStartedAtMs: hit ? elapsed : state.roundStartedAtMs };
    },
    isComplete: (state) => !state.failed && state.hits === config.requiredHits,
    score: (state) => state.hits,
  };
}
