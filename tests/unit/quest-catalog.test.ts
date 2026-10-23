import { expect, it } from "vitest";
import questDocument from "../../data/quests/quests.prototype.json" with { type: "json" };
import ja from "../../locales/ja/quests.json" with { type: "json" };
import en from "../../locales/en/quests.json" with { type: "json" };
import { loadQuestCatalog } from "../../src/systems/quests/quest-catalog.js";

it("loads localized draft quests for five regions, prologue, cooking and contest entry", () => {
  const quests = loadQuestCatalog(questDocument, { ja, en });
  expect(quests.map(({ id }) => id)).toEqual([
    "quest.main.prologue",
    "quest.main.five_regions",
    "quest.cooking.roast_onion",
    "quest.main.five_land_entry",
  ]);
  expect(quests[1]?.conditions).toHaveLength(5);
});

it("rejects malformed catalog metadata, missing locale keys and invalid quest dependencies", () => {
  expect(() => loadQuestCatalog({ ...questDocument, status: "approved" }, { ja, en })).toThrow("invalid_quest_catalog_document");
  expect(() => loadQuestCatalog(questDocument, { ja: {}, en })).toThrow("missing_quest_translation:ja:");
  expect(() => loadQuestCatalog(questDocument, { ja, en }, { eventIds: [] })).toThrow("invalid_quest_reference:eventComplete:PRO001");
  expect(() => loadQuestCatalog(questDocument, undefined as never)).toThrow("invalid_quest_translations");

  const invalid = structuredClone(questDocument);
  invalid.quests[1]!.prerequisiteIds = ["quest.missing"];
  expect(() => loadQuestCatalog(invalid, { ja, en })).toThrow("invalid_quest_catalog");
});
