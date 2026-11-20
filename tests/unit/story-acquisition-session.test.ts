import { expect, it } from "vitest";
import { StoryAcquisitionSession } from "../../src/core/application/story-acquisition-session.js";
import { GameSession } from "../../src/core/application/game-session.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";

function setup(port = new MemorySavePort()) {
  const game = new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 10), port);
  const acquisition = new StoryAcquisitionSession(game, {
    definition: { gameId: "test.acquire", inputKinds: ["collect"], maxInputs: 2,
      initialState: () => ({ count: 0 }), reduce: (state) => ({ count: state.count + 1 }),
      isComplete: (state) => state.count === 2, score: (state) => state.count },
    context: { eventId: "PRO001", ingredientId: "ingredient.onion" },
    event: { id: "PRO001", rewards: [{ kind: "unlockIngredient", id: "ingredient.onion" }] },
    slotId: "story", occurrenceId: "first", rewardPolicy: () => [{ kind: "ingredient:ingredient.onion", amount: 2 }],
  });
  return { game, acquisition, port };
}

it("failure and cancellation leave Story untouched, and retry needs a fresh session id", () => {
  const { acquisition, game, port } = setup();
  const before = game.snapshot;
  expect(acquisition.commit("early")).toEqual({ ok: false, reason: "not_completed_result" });
  acquisition.start("attempt-1");
  acquisition.submit({ seq: 1, kind: "collect" });
  expect(acquisition.finish()).toEqual({ ok: false, code: "not_complete" });
  expect(acquisition.snapshot.phase).toBe("failed");
  expect(acquisition.snapshot.result?.completed).toBe(false);
  expect(acquisition.retry("attempt-1")).toEqual({ ok: false, code: "invalid_session_id" });
  acquisition.retry("attempt-2");
  expect(acquisition.snapshot.session?.inputs).toEqual([]);
  acquisition.cancel();
  expect(acquisition.snapshot.result?.completed).toBe(false);
  expect(game.snapshot).toEqual(before);
  expect(port.read("story")).toBeUndefined();
});

it("only internally verified success can unlock stock; repeat commits and reload do not double it", () => {
  const { acquisition, game, port } = setup();
  acquisition.start("attempt-success");
  const exposed = acquisition.snapshot;
  exposed.session!.state.count = 100;
  acquisition.submit({ seq: 1, kind: "collect" });
  expect(acquisition.submit({ seq: 1, kind: "collect" })).toEqual({ ok: false, code: "input_out_of_order" });
  acquisition.submit({ seq: 2, kind: "collect" });
  expect(acquisition.finish().ok).toBe(true);
  expect(game.snapshot.inventory.quantities["ingredient.onion"]).toBeUndefined();
  expect(acquisition.commit("reward-once")).toEqual({ ok: true, code: "applied" });
  expect(acquisition.commit("reward-once")).toEqual({ ok: true, code: "already_applied" });
  expect(acquisition.commit("different-id")).toEqual({ ok: false, reason: "transaction_conflict" });
  const loaded = GameSession.load(port, "story");
  expect(loaded.snapshot.inventory.quantities["ingredient.onion"]).toBe(2);
  expect(loaded.snapshot.storyProgress?.completedEventIds).toContain("PRO001");
});

it("retains a verified result after a failed save so commit can be retried without replaying", () => {
  class FailingPort extends MemorySavePort {
    fail = true;
    override write(...args: Parameters<MemorySavePort["write"]>) {
      if (this.fail) throw new Error("disk_full");
      super.write(...args);
    }
  }
  const port = new FailingPort();
  const { acquisition, game } = setup(port);
  acquisition.start("attempt-save");
  acquisition.submit({ seq: 1, kind: "collect" });
  acquisition.submit({ seq: 2, kind: "collect" });
  acquisition.finish();
  expect(acquisition.commit("save-retry")).toEqual({ ok: false, reason: "disk_full" });
  expect(acquisition.snapshot.phase).toBe("completed");
  expect(game.snapshot.inventory.quantities["ingredient.onion"]).toBeUndefined();
  port.fail = false;
  expect(acquisition.commit("save-retry")).toEqual({ ok: true, code: "applied" });
  expect(game.snapshot.inventory.quantities["ingredient.onion"]).toBe(2);
});
