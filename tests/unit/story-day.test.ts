import { describe, expect, it } from "vitest";
import seasonal from "../../data/map/region-seasonal-ingredients.json" with { type: "json" };
import { GameSessionStoryProgressPort, STORY_GAME_SAVE_SLOT } from "../../src/ui/screens/game-session-story-progress-port.js";
import { describeStoryDay } from "../../src/ui/screens/story-day.js";
import { MemorySavePort, type SavePort, type SaveRecord } from "../../src/systems/save/save.js";
import type { RegionalSeasonData } from "../../src/systems/map/regional-seasons.js";

const calendar = (seasonal as unknown as RegionalSeasonData).calendar;
const storage = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const open = (port: SavePort) => { const story = new GameSessionStoryProgressPort({ savePortFactory: () => port, legacyStorageFactory: storage }); story.load(); return story; };

describe("story day", () => {
  it("projects day and season from the provisional calendar (spring first, 30 days a season, 120 a year)", () => {
    expect(describeStoryDay(calendar, 1)).toMatchObject({ season: "spring", year: 1, dayOfSeason: 1 });
    expect(describeStoryDay(calendar, 30)).toMatchObject({ season: "spring", dayOfSeason: 30 });
    expect(describeStoryDay(calendar, 31)).toMatchObject({ season: "summer", dayOfSeason: 1 });
    expect(describeStoryDay(calendar, 121)).toMatchObject({ season: "spring", year: 2 });
  });

  it("ends the day through the existing commands, persists it, and resumes on the next day", () => {
    const port = new MemorySavePort();
    const story = open(port);
    expect(story.gameDay).toBe(1);
    expect(story.advanceDay(1)).toEqual({ ok: true, gameDay: 2 });
    expect(story.gameDay).toBe(2);
    const record = port.read(STORY_GAME_SAVE_SLOT)!;
    expect(record.state.gameDay).toBe(2);
    expect(record.state.shopOperations?.dayRecords?.[1]).toMatchObject({ serviceStatus: "none", revenue: 0 });
    expect(open(port).gameDay).toBe(2);
  });

  it("ignores a stale press for a day that is already closed (no double advance)", () => {
    const story = open(new MemorySavePort());
    expect(story.advanceDay(1).ok).toBe(true);
    expect(story.advanceDay(1)).toEqual({ ok: false, reason: "wrong_day" });
    expect(story.gameDay).toBe(2);
  });

  it("never advances the day when the save write fails", () => {
    const inner = new MemorySavePort();
    let failing = false;
    const port: SavePort = { read: (s) => inner.read(s), write: (s: string, r: SaveRecord) => { if (failing) throw new Error("disk_full"); inner.write(s, r); }, listSlots: () => inner.listSlots() };
    const story = open(port);
    expect(story.advanceDay(1).ok).toBe(true);
    failing = true;
    expect(story.advanceDay(2)).toEqual({ ok: false, reason: "disk_full" });
    expect(story.gameDay).toBe(2);
    failing = false;
    expect(story.advanceDay(2)).toEqual({ ok: true, gameDay: 3 });
    expect(open(port).gameDay).toBe(3);
  });

  it("keeps story progress and money untouched when the day ends", () => {
    const port = new MemorySavePort();
    const story = open(port);
    const money = story.money;
    story.advanceDay(1);
    expect(story.money).toBe(money);
  });
});
