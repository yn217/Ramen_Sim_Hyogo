import { QuestService, type QuestDefinition } from "./quest-service.js";

export interface QuestTranslations {
  ja: Readonly<Record<string, unknown>>;
  en: Readonly<Record<string, unknown>>;
}

export interface QuestCatalogDocument {
  schemaVersion: 1;
  status: "draft_content";
  quests: QuestDefinition[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Validates prototype quest content and all displayed text before it reaches the application composition root. */
export function loadQuestCatalog(value: unknown, translations: QuestTranslations): QuestDefinition[] {
  if (!isRecord(value) || value.schemaVersion !== 1 || value.status !== "draft_content" || !Array.isArray(value.quests)) {
    throw new Error("invalid_quest_catalog_document");
  }
  const quests = value.quests as QuestDefinition[];
  try {
    new QuestService(quests);
  } catch (error) {
    throw new Error("invalid_quest_catalog", { cause: error });
  }

  for (const quest of quests) {
    for (const key of [quest.titleKey, quest.descriptionKey]) {
      for (const locale of ["ja", "en"] as const) {
        const translated = resolveKey(translations[locale], key);
        if (typeof translated !== "string" || translated.trim() === "") throw new Error(`missing_quest_translation:${locale}:${key}`);
      }
    }
  }
  return structuredClone(quests);
}

function resolveKey(dictionary: Readonly<Record<string, unknown>>, key: string): unknown {
  return key.split(".").reduce<unknown>((value, part) => isRecord(value) ? value[part] : undefined, dictionary);
}
