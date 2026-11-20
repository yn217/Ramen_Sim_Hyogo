import { describe, expect, it } from "vitest";
import { StoryMapSession, checkStoredStoryState, createLocalStoragePort, STORY_MAP_SAVE_KEY, type StoryMapSessionEvent, type StoryProgress, type StoryProgressPort } from "../../src/ui/screens/story-map-session.js";
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import eventFile from "../../data/events/story-events.json" with { type: "json" };

const regions = (regionFile as { regions: { id: string }[] }).regions;
const events = (eventFile as { events: StoryMapSessionEvent[] }).events;
// Most StoryMapSession tests exercise generic event/persistence behavior, not acquisition grants.
const eventsWithoutIngredientAcquisitions = events.map((event) => {
  const { rewards, ...rest } = event;
  return { ...rest, ...(rewards ? { rewards: rewards.filter((reward) => reward.kind !== "unlockIngredient") } : {}) };
});
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const session = (port: StoryProgressPort, day = 1, extra = {}) => new StoryMapSession(eventsWithoutIngredientAcquisitions, regions, port, { gameDay: day, ...extra });

describe("story map session: commands", () => {
  it("applies a visit once and persists it; a reload restores it", () => {
    const storage = memory();
    const a = session(createLocalStoragePort(storage), 3);
    expect(a.visit("region.aoko").applied).toBe(true);
    expect(a.visit("region.aoko")).toMatchObject({ applied: false, reason: "already_applied" });
    const b = session(createLocalStoragePort(storage), 5);
    expect(Object.keys(b.state().visitedRegions ?? {})).toEqual(["region.aoko"]);
    expect(b.state().visitedRegions!["region.aoko"]!.firstVisitedGameDay).toBe(3);
  });

  it("starts a new campaign from a valid save and persists the reset", () => {
    const storage = memory();
    const existing = session(createLocalStoragePort(storage), 3, { initialMoney: 250 });
    existing.playEvent("PRO001");
    existing.visit("region.aoko");

    expect(existing.startNewGame()).toEqual({ ok: true });
    expect(existing.state()).toMatchObject({ completedEventIds: [], unlockedIngredientIds: [], visitedRegions: {}, money: 250 });
    expect(session(createLocalStoragePort(storage)).state()).toMatchObject({ completedEventIds: [], visitedRegions: {}, money: 250 });
  });

  it("keeps the current campaign when the new-game reset fails", () => {
    const base = createLocalStoragePort(memory());
    const port: StoryProgressPort = { ...base, reset: () => ({ ok: false, reason: "quota_exceeded" }) };
    const s = session(port);
    s.playEvent("PRO001");
    expect(s.startNewGame()).toEqual({ ok: false, reason: "quota_exceeded" });
    expect(s.state().completedEventIds).toEqual(["PRO001"]);
    expect(s.status).toBe("ready");
  });

  it("completes events through the engine: prerequisites enforced, rewards granted once", () => {
    const s = session(createLocalStoragePort(memory()), 2);
    expect(s.playEvent("PRO002").reason).toBe("requirements_not_met");
    expect(s.playEvent("PRO001").applied).toBe(true);
    expect(s.playEvent("PRO001")).toMatchObject({ applied: false, reason: "already_applied" });
    expect(s.playEvent("PRO002").applied).toBe(true);
    expect(s.state().unlockedTechniqueIds).toContain("tech.clear_stock");
    expect(s.playEvent("NOPE").reason).toBe("unknown_event");
  });

  it("completes the prologue and unlocks the next story without requiring the optional acquisition game", () => {
    const storage = memory();
    const s = new StoryMapSession(events, regions, createLocalStoragePort(storage));
    expect(s.playEvent("PRO001")).toMatchObject({ applied: true });
    expect(s.state().completedEventIds).toContain("PRO001");
    expect(s.state().unlockedIngredientIds).not.toContain("ingredient.chicken_bones");
    expect(s.playEvent("PRO002")).toMatchObject({ applied: true });
    expect(s.playEvent("PRO003")).toMatchObject({ applied: true });
    expect(s.state().flags).toContain("flag.regions_open");
    expect(session(createLocalStoragePort(storage)).state().completedEventIds).toContain("PRO003");
  });

  it("any region can be visited first (free order, no soft-lock)", () => {
    const s = session(createLocalStoragePort(memory()));
    for (const id of [...regions.map((r) => r.id)].reverse()) expect(s.visit(id).applied).toBe(true);
    expect(Object.keys(s.state().visitedRegions ?? {})).toHaveLength(5);
  });

  it("reports every applied change to the owner via onChange (external state mirror)", () => {
    const seen: StoryProgress[] = [];
    const s = session(createLocalStoragePort(memory()), 1, { onChange: (state: StoryProgress) => seen.push(state) });
    s.playEvent("PRO001");
    s.visit("region.suishin");
    s.visit("region.suishin");
    expect(seen).toHaveLength(2);
    expect(seen[1]!.completedEventIds).toContain("PRO001");
  });
});

describe("story map session: persistence failures", () => {
  const failingPort = (inner: StoryProgressPort, failing: { on: boolean }): StoryProgressPort => ({
    load: () => inner.load(),
    save: (state) => (failing.on ? { ok: false, reason: "quota_exceeded" } : inner.save(state)),
  });

  it("rolls back and notifies when saving fails, so memory and storage never disagree", () => {
    const storage = memory();
    const failing = { on: false };
    const errors: string[] = [];
    const s = session(failingPort(createLocalStoragePort(storage), failing), 1, { onSaveError: (r: string) => errors.push(r) });
    expect(s.playEvent("PRO001").applied).toBe(true);
    failing.on = true;
    const result = s.visit("region.aoko");
    expect(result).toMatchObject({ applied: false, reason: "save_failed" });
    expect(errors).toEqual(["quota_exceeded"]);
    expect(s.lastSaveError).toBe("quota_exceeded");
    expect(Object.keys(s.state().visitedRegions ?? {})).toEqual([]);
    failing.on = false;
    expect(s.visit("region.aoko").applied).toBe(true);
    expect(s.lastSaveError).toBeUndefined();
    expect(session(createLocalStoragePort(storage)).state().completedEventIds).toEqual(["PRO001"]);
  });

  it("does not grant event rewards when the save fails", () => {
    const failing = { on: true };
    const s = session(failingPort(createLocalStoragePort(memory()), failing));
    expect(s.playEvent("PRO001")).toMatchObject({ applied: false, reason: "save_failed" });
    expect(s.state().unlockedIngredientIds).toEqual([]);
    expect(s.state().completedEventIds).toEqual([]);
  });
});

describe("story map session: corrupt saves", () => {
  it("never overwrites a corrupt save silently: commands are blocked and the data is untouched", () => {
    const storage = memory();
    storage.setItem(STORY_MAP_SAVE_KEY, "{not json");
    const s = session(createLocalStoragePort(storage));
    expect(s.status).toBe("corrupt");
    expect(s.corruptionReason).toBe("invalid_json");
    expect(s.visit("region.aoko")).toMatchObject({ applied: false, reason: "save_corrupt" });
    expect(s.playEvent("PRO001")).toMatchObject({ applied: false, reason: "save_corrupt" });
    expect(storage.getItem(STORY_MAP_SAVE_KEY)).toBe("{not json");
  });

  it("startFresh keeps a copy of the bad data, then begins an empty story", () => {
    const storage = memory();
    storage.setItem(STORY_MAP_SAVE_KEY, JSON.stringify({ schemaVersion: 99, state: {} }));
    const s = session(createLocalStoragePort(storage));
    expect(s.status).toBe("corrupt");
    expect(s.corruptionReason).toBe("unsupported_schema_version");
    expect(s.startFresh()).toEqual({ ok: true });
    expect(s.status).toBe("ready");
    expect(storage.getItem(`${STORY_MAP_SAVE_KEY}.corrupt`)).toBe(JSON.stringify({ schemaVersion: 99, state: {} }));
    expect(s.playEvent("PRO001").applied).toBe(true);
  });

  it("classifies bad blobs by reason", () => {
    expect(checkStoredStoryState(null)).toEqual({ reason: "not_an_object" });
    expect(checkStoredStoryState({ schemaVersion: 1 })).toEqual({ reason: "missing_state" });
    expect(checkStoredStoryState({ schemaVersion: 1, state: { completedEventIds: [1], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0 } })).toEqual({ reason: "invalid_lists" });
    expect(checkStoredStoryState({ schemaVersion: 1, state: { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: -1 } })).toEqual({ reason: "invalid_money" });
    expect(checkStoredStoryState({ schemaVersion: 1, state: { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 1.5 } })).toEqual({ reason: "invalid_money" });
    expect(checkStoredStoryState({ schemaVersion: 1, state: { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0, visitedRegions: { x: { firstVisitedGameDay: 0.5, visitIds: [] } } } })).toEqual({ reason: "invalid_visits" });
  });

  it("an empty store is a normal first run, not corruption", () => {
    expect(session(createLocalStoragePort(memory())).status).toBe("ready");
  });

  it("uses the owning GameSession wallet for first-run and recovered progress", () => {
    const firstRun = new StoryMapSession(events, regions, createLocalStoragePort(memory()), { initialMoney: 100 });
    expect(firstRun.state().money).toBe(100);
    const storage = memory();
    storage.setItem(STORY_MAP_SAVE_KEY, "{bad");
    const recovered = new StoryMapSession(events, regions, createLocalStoragePort(storage), { initialMoney: 100 });
    expect(recovered.startFresh()).toEqual({ ok: true });
    expect(recovered.state().money).toBe(100);
  });

  it("reports a failed quarantine without crashing or replacing corrupt data", () => {
    const errors: string[] = [];
    const port: StoryProgressPort = { load: () => ({ status: "corrupt", reason: "bad" }), save: () => ({ ok: false, reason: "should_not_write" }), quarantine: () => { throw new Error("backup_failed"); } };
    const s = session(port, 1, { onSaveError: (reason: string) => errors.push(reason) });
    expect(s.startFresh()).toEqual({ ok: false, reason: "backup_failed" });
    expect(s.status).toBe("corrupt");
    expect(errors).toEqual(["backup_failed"]);
  });
});

describe("story map session: external ownership", () => {
  it("adopts a state handed in by the owner and keeps saving through the port", () => {
    const saved: StoryProgress[] = [];
    const port: StoryProgressPort = { load: () => ({ status: "empty" }), save: (state) => { saved.push(state); return { ok: true }; } };
    const s = session(port);
    s.adopt({ completedEventIds: ["PRO001"], unlockedIngredientIds: ["ingredient.chicken_bones"], unlockedTechniqueIds: [], flags: [], money: 0, visitedRegions: {} });
    expect(s.playEvent("PRO002").applied).toBe(true);
    expect(saved).toHaveLength(1);
    expect(saved[0]!.completedEventIds).toEqual(["PRO001", "PRO002"]);
  });

  it("never persists map geometry or selection (the saved state has only story fields)", () => {
    const storage = memory();
    const s = session(createLocalStoragePort(storage));
    s.visit("region.aoko");
    const blob = JSON.parse(storage.getItem(STORY_MAP_SAVE_KEY)!) as { state: Record<string, unknown> };
    expect(Object.keys(blob.state).sort()).toEqual(["completedEventIds", "flags", "ingredientUnlockGameDays", "money", "occurrenceHistory", "techniqueUnlockGameDays", "unlockedIngredientIds", "unlockedTechniqueIds", "visitedRegions"]);
  });
});

describe("story map session: events with a cooking / contest objective", () => {
  const withFacts = (facts: { completedRecipeExperiments: string[]; completedContestEntries: string[] }) =>
    new StoryMapSession(eventsWithoutIngredientAcquisitions, regions, createLocalStoragePort(memory()), { gameDay: 1, objectiveFacts: () => facts });
  const ready = (s: StoryMapSession) => { for (const id of ["PRO001", "PRO002"]) s.playEvent(id); };

  it("the dialogue alone cannot complete a recipe_experiment event; the cooking fact can", () => {
    const none = withFacts({ completedRecipeExperiments: [], completedContestEntries: [] });
    ready(none);
    expect(none.playEvent("COOK005")).toMatchObject({ applied: false, reason: "objective_not_met" });
    expect(none.state().completedEventIds).not.toContain("COOK005");
    const cooked = withFacts({ completedRecipeExperiments: ["tech.clear_stock"], completedContestEntries: [] });
    ready(cooked);
    expect(cooked.playEvent("COOK005").applied).toBe(true);
  });

  it("contest_entry events need the contest fact", () => {
    // Complete everything that can be completed (cooking facts supplied) except FIN002, then try FIN002.
    const recipeFacts = events.filter((e) => (e as { objective?: { type: string } }).objective?.type === "recipe_experiment").map((e) => (e as { objective: { techniqueId: string } }).objective.techniqueId);
    const play = (contest: string[]) => {
      const s = withFacts({ completedRecipeExperiments: recipeFacts, completedContestEntries: contest });
      for (let pass = 0; pass < 40; pass += 1) for (const e of events) if (e.id !== "FIN002") s.playEvent(e.id);
      return s;
    };
    const without = play([]);
    expect(without.state().completedEventIds).toContain("FIN001");
    expect(without.playEvent("FIN002")).toMatchObject({ applied: false, reason: "objective_not_met" });
    const entered = play(["contest.five_land"]);
    expect(entered.playEvent("FIN002").applied).toBe(true);
  });
});

describe("story map session: seasonal events", () => {
  const calendar = { provisional: true, order: ["spring", "summer", "autumn", "winter"] as const, seasonLengthDays: 30, firstDaySeason: "spring" as const };
  const make = (storage = memory(), day = 1) => new StoryMapSession(eventsWithoutIngredientAcquisitions, regions, createLocalStoragePort(storage), { gameDay: day, calendar, objectiveFacts: () => ({ completedRecipeExperiments: [], completedContestEntries: [] }) });
  /** Complete every ordinary dialogue event so SEA001's prerequisite (AW001) is met. */
  const prepare = (s: StoryMapSession) => {
    for (let pass = 0; pass < 40; pass += 1) for (const e of events) if (!(e as { repeat?: { mode?: string } }).repeat || (e as { repeat: { mode?: string } }).repeat.mode === "once") s.playEvent(e.id);
  };

  it("runs only in its season; the same occurrence cannot be repeated", () => {
    const s = make();
    prepare(s);
    expect(s.playEvent("SEA002")).toMatchObject({ applied: false, reason: "not_in_season" }); // summer event in spring
    expect(s.playEvent("SEA001").applied).toBe(true);
    expect(s.playEvent("SEA001")).toMatchObject({ applied: false, reason: "already_applied" });
  });

  it("an earlier year never blocks participation in the next year's occurrence", () => {
    const storage = memory();
    const y1 = make(storage, 1);
    prepare(y1);
    expect(y1.playEvent("SEA001").applied).toBe(true);
    const y2 = make(storage, 121);
    expect(y2.playEvent("SEA001").applied).toBe(true);
    expect(y2.state().occurrenceHistory).toEqual(expect.arrayContaining(["SEA001:SEA001:1:spring", "SEA001:SEA001:2:spring"]));
  });

  it("an any-season event is available in every season", () => {
    const s = make(memory(), 75);
    prepare(s);
    for (const e of events) if (e.id === "FIN001" || e.id.startsWith("COOK")) s.playEvent(e.id);
    expect(s.playEvent("SEA005").reason).not.toBe("not_in_season");
  });
});

import { describeStoryRewards } from "../../src/ui/screens/story-map-session.js";
describe("story rewards summary", () => {
  it("reports only what the committed event newly granted", () => {
    const s = session(createLocalStoragePort(memory()), 1);
    const b1 = s.state();
    const first = describeStoryRewards(b1, { ...b1, unlockedIngredientIds: ["ingredient.chicken_bones", "ingredient.noodles"] });
    expect(first.ingredientIds).toEqual(["ingredient.chicken_bones", "ingredient.noodles"]);
    expect(first.moneyDelta).toBe(0);
    const b2 = { ...b1, unlockedIngredientIds: ["ingredient.chicken_bones", "ingredient.noodles"] };
    const second = describeStoryRewards(b2, { ...b2, unlockedIngredientIds: [...b2.unlockedIngredientIds, "ingredient.egg"], unlockedTechniqueIds: ["tech.clear_stock"] });
    expect(second.ingredientIds).not.toContain("ingredient.chicken_bones");
    expect(second.ingredientIds).toEqual(["ingredient.egg"]);
    expect(second.techniqueIds).toContain("tech.clear_stock");
    expect(describeStoryRewards(s.state(), s.state())).toEqual({ ingredientIds: [], techniqueIds: [], moneyDelta: 0 });
  });
});

import { recordObjectiveFact } from "../../src/ui/screens/story-map-session.js";
describe("recordObjectiveFact", () => {
  it("adds once, never mutates, and keeps the other list", () => {
    const base = { completedRecipeExperiments: [] as string[], completedContestEntries: ["c1"] };
    const a = recordObjectiveFact(base, "recipe_experiment", "t1");
    expect(a.completedRecipeExperiments).toEqual(["t1"]);
    expect(a.completedContestEntries).toEqual(["c1"]);
    expect(base.completedRecipeExperiments).toEqual([]);
    expect(recordObjectiveFact(a, "recipe_experiment", "t1")).toBe(a);
  });
});

import { createHostSlotPort } from "../../src/ui/screens/story-map-session.js";
describe("host slot port (the game's own save)", () => {
  const slotOf = (initial: unknown) => {
    const box = { value: initial as unknown, kept: [] as unknown[], failWrite: false };
    return { box, slot: { read: () => box.value, write: (v: unknown) => { if (box.failWrite) throw new Error("disk_full"); box.value = v; }, quarantine: (raw: unknown) => { box.kept.push(raw); } } };
  };
  it("starts empty, saves through the host, and reloads the same progress", () => {
    const { box, slot } = slotOf(undefined);
    const s = session(createHostSlotPort(slot), 1);
    expect(s.playEvent("PRO001").applied).toBe(true);
    expect(box.value).toBeDefined();
    expect(createHostSlotPort(slot).load().status).toBe("ok");
  });
  it("reports a failed host write and rolls back", () => {
    const { box, slot } = slotOf(undefined);
    box.failWrite = true;
    const s = session(createHostSlotPort(slot), 1);
    const r = s.playEvent("PRO001");
    expect(r.applied).toBe(false);
    expect(r.reason).toBe("save_failed");
    expect(s.state().completedEventIds).not.toContain("PRO001");
  });
  it("treats an unreadable value as corrupt, never overwrites it, and quarantines a copy on request", () => {
    const bad = { schemaVersion: 99 };
    const { box, slot } = slotOf(bad);
    const port = createHostSlotPort(slot);
    expect(port.load().status).toBe("corrupt");
    expect(box.value).toBe(bad);
    port.quarantine!();
    expect(box.kept).toEqual([bad]);
  });
});
