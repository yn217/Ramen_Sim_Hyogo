import { expect, it } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import { TutorialService, type TutorialStep } from "../../src/systems/tutorial/tutorial-service.js";

const onion = { id: "onion", price: 2, flavor: { umami: 2, salt: 0, aroma: 3, texture: 2 }, compatibleTechniques: ["roast"] };
const catalog = { offers: { onion: { id: "onion", ingredientId: "onion", unitPrice: 2 } }, ingredients: { onion }, techniques: {} };
const steps: TutorialStep[] = [
  { id: "prologue", version: 1, contextScene: "story", promptTextKey: "tutorial.prologue", completion: { type: "event_completed", key: "PRO001" }, skippable: false, prerequisites: [] },
  { id: "first-topping", version: 1, contextScene: "cooking", promptTextKey: "tutorial.first_topping", completion: { type: "command_observed", key: "ADD_TOPPING" }, skippable: true, prerequisites: ["prologue"] },
];

it("advances from committed story and recipe operations and restores pending facts after save/load", () => {
  const port = new MemorySavePort();
  let scene = "story";
  const factory = new GameSessionFactory({ savePort: port, initialMoney: 10, tutorialSteps: steps, tutorialOptions: { selectContextScene: () => scene } });
  const session = factory.start("new_game", catalog);

  expect(session.nextTutorialStep()?.id).toBe("prologue");
  expect(() => session.completeTutorialStep("prologue")).toThrow("tutorial_completion_condition_not_met");
  expect(session.completeEvent({ id: "PRO001" }, "prologue-once").applied).toBe(true);
  expect(session.nextTutorialStep()?.id).toBe("prologue");
  session.completeTutorialStep("prologue");

  scene = "cooking";
  expect(session.nextTutorialStep()?.id).toBe("first-topping");
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  session.save("tutorial-slot");

  const loaded = factory.start("continue", catalog, "tutorial-slot");
  expect(loaded.snapshot.tutorialProgress?.completedStepIds).toEqual(["prologue"]);
  expect(loaded.snapshot.tutorialProgress?.observedFacts).toContain("command_observed\0ADD_TOPPING");
  expect(loaded.nextTutorialStep()?.id).toBe("first-topping");
  loaded.completeTutorialStep("first-topping");
  expect(loaded.snapshot.tutorialProgress?.completedStepIds).toEqual(["prologue", "first-topping"]);
  expect(loaded.snapshot.tutorialProgress?.observedFacts).toEqual([]);

  loaded.save("tutorial-slot");
  const restored = factory.start("continue", catalog, "tutorial-slot");
  expect(restored.nextTutorialStep()).toBeNull();
  expect(restored.snapshot.recipe.toppings[0]).toBe("onion");
});

it("does not mark a failed command as a committed tutorial action", () => {
  let scene = "cooking";
  const service = new TutorialService([
    { ...steps[1]!, prerequisites: [] },
  ], undefined, { selectContextScene: () => scene });
  const session = new GameSession(createNewGame(catalog, 10), new MemorySavePort(), undefined, undefined, service);
  const result = session.dispatch({ type: "CONFIRM_TASTING", transactionId: "stale-recipe", recipeId: "draft", recipeRevision: session.snapshot.recipeRevision + 1 });
  expect(result.ok).toBe(false);
  expect(session.snapshot.tutorialProgress?.observedFacts).toEqual([]);
  expect(session.nextTutorialStep()?.id).toBe("first-topping");
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "onion" });
  expect(session.snapshot.tutorialProgress?.observedFacts).toContain("command_observed\0ADD_TOPPING");
  scene = "elsewhere";
  expect(session.nextTutorialStep()).toBeNull();
});
