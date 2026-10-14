import questDocument from "../../../data/quests/quests.prototype.json" with { type: "json" };
import ja from "../../../locales/ja/quests.json" with { type: "json" };
import en from "../../../locales/en/quests.json" with { type: "json" };
import { loadQuestCatalog } from "./quest-catalog.js";

export const PROTOTYPE_QUEST_DEFINITIONS = loadQuestCatalog(questDocument, { ja, en });
