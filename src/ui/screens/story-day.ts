import { GameSession } from "../../core/application/game-session.js";
import { dayPhaseOf, nextDayPhase } from "../../core/state/shop-operations.js";
import type { SavePort } from "../../systems/save/save.js";
import { seasonForGameDay, yearForGameDay, type RegionalSeasonData, type Season } from "../../systems/map/regional-seasons.js";

/**
 * Story day/season hand-off. The one source of truth for the day is `GameState.gameDay` of the story GameSession; nothing
 * here keeps a counter. The season is derived from that day with the provisional MAP02 calendar and is display-only.
 */
export interface StoryDayView { gameDay: number; season: Season; year: number; dayOfSeason: number; seasonLengthDays: number }

export function describeStoryDay(calendar: RegionalSeasonData["calendar"], gameDay: number): StoryDayView {
  return {
    gameDay,
    season: seasonForGameDay(calendar, gameDay),
    year: yearForGameDay(calendar, gameDay),
    dayOfSeason: ((gameDay - 1) % calendar.seasonLengthDays) + 1,
    seasonLengthDays: calendar.seasonLengthDays,
  };
}

export type CloseStoryDayResult =
  | { ok: true; session: GameSession; closedDay: number; gameDay: number }
  | { ok: false; reason: string };

/**
 * Explicit "end the day" through the existing commands (ADVANCE_PHASE ... then CLOSE_DAY), on a trial copy of the session.
 * The day moves on only if every command applied AND the new state was written to the save; otherwise the live session is
 * untouched, so a failed write never advances the day. `expectedDay` guards against a stale press closing the following day.
 *
 * No shop service exists in story mode yet, so a closed day is recorded by CLOSE_DAY itself as serviceStatus "none"
 * (nothing is sold, no money or stock changes). COMMIT_SERVICE_DAY is deliberately not invoked here: once a real service
 * is connected it must run in the "service" phase before this closes the day.
 */
export function closeStoryDay(session: GameSession, savePort: SavePort, slotId: string, expectedDay: number): CloseStoryDayResult {
  const before = session.snapshot;
  if (before.gameDay !== expectedDay) return { ok: false, reason: "wrong_day" };
  const trial = new GameSession(before, savePort);
  const day = before.gameDay;
  for (let phase = dayPhaseOf(trial.snapshot); phase !== "result"; phase = dayPhaseOf(trial.snapshot)) {
    const to = nextDayPhase(phase);
    if (!to) return { ok: false, reason: "invalid_phase_transition" };
    const advanced = trial.dispatch({ type: "ADVANCE_PHASE", transactionId: `story-day-${day}:advance:${phase}`, from: phase, to });
    if (!advanced.ok) return { ok: false, reason: advanced.code };
  }
  const closed = trial.dispatch({ type: "CLOSE_DAY", transactionId: `story-day-${day}:close`, gameDay: day });
  if (!closed.ok) return { ok: false, reason: closed.code };
  try {
    trial.save(slotId);
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "save_write_failed" };
  }
  return { ok: true, session: trial, closedDay: day, gameDay: trial.snapshot.gameDay };
}
