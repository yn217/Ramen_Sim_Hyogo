import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GameSession } from "../../src/core/application/game-session.js";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { QuestService, type QuestDefinition } from "../../src/systems/quests/quest-service.js";
import { ExplorationService } from "../../src/systems/map/exploration-service.js";
import type { PrototypeRecipe, PrototypeRules } from "../../src/systems/cooking/prototype/index.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const quests: QuestDefinition[] = [
  {
    id: "quest.first-region",
    titleKey: "quest.first_region.title",
    descriptionKey: "quest.first_region.description",
    type: "regional",
    prerequisiteIds: [],
    conditions: [{ kind: "regionVisit", regionId: "region.aoko" }],
  },
  {
    id: "quest.prologue",
    titleKey: "quest.prologue.title",
    descriptionKey: "quest.prologue.description",
    type: "main",
    prerequisiteIds: [],
    conditions: [{ kind: "eventComplete", eventId: "PRO001" }],
  },
];
const exploration = new ExplorationService(["region.aoko", "region.shionagi", "region.shirashio", "region.setsurei", "region.suishin"].map((id) => ({ id })));
const prototypeCatalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const prototypeRules = JSON.parse(readFileSync("data/balance/cooking-prototype-rules.json", "utf8")) as PrototypeRules;
const roastedOnionRecipe = JSON.parse(readFileSync("data/recipes/examples.prototype.json", "utf8")).recipes[1] as PrototypeRecipe;

it("persists one optional tracked quest through the game session save/load boundary", () => {
  const savePort = new MemorySavePort();
  const factory = new GameSessionFactory({ savePort, questDefinitions: quests, exploration });
  const session = factory.start("new_game", catalog);

  session.trackQuest("quest.first-region");
  expect(session.snapshot.trackedQuestId).toBe("quest.first-region");
  expect(session.listQuests()[0]).toMatchObject({ status: "active", progress: 0, target: 1 });
  expect(() => session.trackQuest("quest.missing")).toThrow("unknown_quest_id");
  session.visitRegion("region.aoko", "visit-aoko-1");
  session.completeEvent({ id: "PRO001" }, "prologue-once");
  expect(session.listQuests()).toEqual([
    { id: "quest.first-region", titleKey: "quest.first_region.title", descriptionKey: "quest.first_region.description", type: "regional", regionId: "region.aoko", progress: 1, target: 1, status: "complete" },
    { id: "quest.prologue", titleKey: "quest.prologue.title", descriptionKey: "quest.prologue.description", type: "main", progress: 1, target: 1, status: "complete" },
  ]);

  session.save("quest-slot");
  const loaded = factory.start("continue", catalog, "quest-slot");
  expect(loaded.snapshot.trackedQuestId).toBe("quest.first-region");
  expect(loaded.listQuests()[0]).toMatchObject({ status: "complete", progress: 1 });

  loaded.trackQuest(null);
  expect(loaded.snapshot.trackedQuestId).toBeNull();
  expect(loaded.listQuests()[0]).toMatchObject({ status: "complete" });
});

it("composes the validated prototype quest catalog into a normal game session", () => {
  const session = new GameSessionFactory({ savePort: new MemorySavePort() }).start("new_game", catalog);
  expect(session.listQuests().map(({ id }) => id)).toEqual([
    "quest.main.prologue",
    "quest.main.five_regions",
    "quest.main.five_region_clears",
    "quest.cooking.roast_onion",
    "quest.main.five_land_entry",
  ]);
  expect(session.listQuests()[0]).toMatchObject({ id: "quest.main.prologue", progress: 0, status: "available" });
  expect(session.listQuests()[0]).toMatchObject({ titleKey: "quest.main.prologue.title", descriptionKey: "quest.main.prologue.description", type: "main" });
});

it("derives cooking and contest quest facts only from committed, unique tasting records", () => {
  const cookingQuests: QuestDefinition[] = [
    { id: "quest.roast-twice", titleKey: "q.roast", descriptionKey: "q.roast.description", type: "cooking", prerequisiteIds: [], conditions: [{ kind: "recipeAction", techniqueId: "tech.roast_onion", requiredCount: 2 }] },
    { id: "quest.contest", titleKey: "q.contest", descriptionKey: "q.contest.description", type: "festival", prerequisiteIds: [], conditions: [{ kind: "contestSubmitted", contestId: "contest.five_land" }] },
  ];
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);
  const kitchen = new PrototypeCookingSession(roastedOnionRecipe, {}, prototypeCatalogue, prototypeRules, unlocked, "unlimited");
  const onionSlot = kitchen.snapshot.recipe.slots.find((slot) => slot?.ingredientId === "ingredient.onion")!.slotId;
  kitchen.applyTechnique({ kind: "topping", slotId: onionSlot }, "tech.roast_onion");
  const makeSession = () => {
    const state = { ...createNewGame(catalog, 100), storyCooking: kitchen.snapshot };
    const savePort = new MemorySavePort();
    new GameSession(state, savePort, undefined, undefined, undefined, undefined, new QuestService(cookingQuests)).save("quest-facts");
    return GameSession.load(savePort, "quest-facts", undefined, undefined, undefined, undefined, new QuestService(cookingQuests));
  };
  expect(makeSession().listQuests()[0]).toMatchObject({ progress: 0, target: 2 });

  kitchen.confirmTasting("taste-once");
  expect(makeSession().listQuests()[0]).toMatchObject({ progress: 1, target: 2 });
  kitchen.confirmTasting("taste-once");
  expect(makeSession().listQuests()[0]).toMatchObject({ progress: 1, target: 2 });
  kitchen.confirmTasting("contest:contest.five_land:entry-1");
  expect(makeSession().listQuests()).toEqual([
    { id: "quest.roast-twice", titleKey: "q.roast", descriptionKey: "q.roast.description", type: "cooking", progress: 2, target: 2, status: "complete" },
    { id: "quest.contest", titleKey: "q.contest", descriptionKey: "q.contest.description", type: "festival", progress: 1, target: 1, status: "complete" },
  ]);
});
