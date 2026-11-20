import { expect, it } from "vitest";
import configSource from "../../data/minigames/harvest-timing.json" with { type: "json" };
import { createHarvestTimingDefinition, harvestPhaseAt, loadHarvestTimingConfig } from "../../src/systems/minigames/harvest-timing.js";
import { replaySession } from "../../src/systems/minigames/domain.js";

const config = loadHarvestTimingConfig(configSource);
const definition = createHarvestTimingDefinition(config);

it("uses the approved standard difficulty and a full out-and-back trip", () => {
  expect(config).toMatchObject({ requiredHits: 3, roundTripMs: 2500, successWindow: { start: 0.375, end: 0.625 } });
  expect([0, 625, 1250, 1875, 2500].map((ms) => harvestPhaseAt(ms, config.roundTripMs))).toEqual([0, 0.5, 1, 0.5, 0]);
});

it("replays three timed hits deterministically, independently of rendering", () => {
  const inputs = [625, 1250, 1875].map((value, index) => ({ seq: index + 1, kind: "harvest", value }));
  expect(replaySession(definition, "harvest-1", inputs)).toEqual({ ok: true,
    value: { sessionId: "harvest-1", gameId: config.gameId, completed: true, score: 3 } });
});

it("a miss or repeated click at the same instant cannot earn success", () => {
  for (const values of [[0], [625, 625, 625], [625, 800, 1250]]) {
    expect(replaySession(definition, "harvest-fail", values.map((value, index) => ({ seq: index + 1, kind: "harvest", value }))))
      .toEqual({ ok: false, code: "not_complete" });
  }
});

it("rejects invalid content configuration before a game starts", () => {
  expect(() => loadHarvestTimingConfig({ ...config, roundTripMs: 0 })).toThrow("invalid_harvest_config");
  expect(() => loadHarvestTimingConfig({ ...config, successWindow: { start: 0.7, end: 0.6 } })).toThrow("invalid_harvest_config");
});
