import { describe, expect, it } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import { MemorySavePort, type SavePort } from "../../src/systems/save/save.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { closeStoryDay } from "../../src/ui/screens/story-day.js";
import { commitStoryServiceDay, createStoryShopSimulation, storyMenuRecipe } from "../../src/ui/screens/story-service-day.js";
import recipesJson from "../../data/recipes/examples.prototype.json" with { type: "json" };
import type { PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";
import type { PrototypeCookingSnapshot } from "../../src/systems/cooking/prototype/session-state.js";

const recipe = recipesJson.recipes[0] as unknown as PrototypeRecipe;
const cooking = (tasted: boolean) => ({ recipe, tastingHistory: tasted ? [{ transactionId: "t1", recipe }] : [] }) as unknown as PrototypeCookingSnapshot;

function freshSession(save: SavePort = new MemorySavePort()) {
  const game = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 1000);
  const quantities: Record<string, number> = {};
  for (const id of ["chicken_bones", "salt", "noodles", "scallion", "onion", "octopus", "pork_bones", "soy_sauce", "seafood"]) quantities[id] = 50;
  return { session: new GameSession({ ...game, inventory: { ...game.inventory, quantities: { ...game.inventory.quantities, ...quantities } } }, save), save };
}

describe("#10 story service day", () => {
  it("menu is the story recipe only after a tasting", () => {
    expect(storyMenuRecipe(cooking(false))).toBeUndefined();
    expect(storyMenuRecipe(cooking(true))?.id).toBe(recipe.id);
    // An edited, untasted draft is not served: the menu stays the last tasted snapshot.
    const edited = { ...cooking(true), recipe: { ...recipe, id: "draft-edit" } } as PrototypeCookingSnapshot;
    expect(storyMenuRecipe(edited)?.id).toBe(recipe.id);
  });

  it("commits once, saves, and a second press is already_applied", () => {
    const { session } = freshSession();
    const sim = createStoryShopSimulation(recipe);
    const first = commitStoryServiceDay(session, new MemorySavePort(), "slot-1", 1, sim);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.code).toBe("applied");
    const again = commitStoryServiceDay(first.session, new MemorySavePort(), "slot-1", 1, sim);
    expect(again.ok && again.code).toBe("already_applied");
    expect(first.session.snapshot.inventory.money).toBe(1000 + first.sales.revenue);
  });

  it("closes a served day with the simulation and an unserved day without it", () => {
    const { session } = freshSession();
    const served = commitStoryServiceDay(session, new MemorySavePort(), "slot-1", 1, createStoryShopSimulation(recipe));
    if (!served.ok) throw new Error(served.reason);
    expect(closeStoryDay(served.session, new MemorySavePort(), "slot-1", 1).ok).toBe(false);
    const closed = closeStoryDay(served.session, new MemorySavePort(), "slot-1", 1, createStoryShopSimulation());
    expect(closed.ok).toBe(true);
    const plain = closeStoryDay(freshSession().session, new MemorySavePort(), "slot-1", 1);
    expect(plain.ok).toBe(true);
  });

  it("a failed save leaves the live session unchanged", () => {
    const { session } = freshSession();
    const failing = { read: () => undefined, write: () => { throw new Error("disk_full"); } } as unknown as SavePort;
    const before = session.snapshot;
    const result = commitStoryServiceDay(session, failing, "slot-1", 1, createStoryShopSimulation(recipe));
    expect(result.ok).toBe(false);
    expect(session.snapshot).toEqual(before);
  });
});
