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

export interface QuestCatalogReferences {
  eventIds?: readonly string[];
  regionIds?: readonly string[];
  techniqueIds?: readonly string[];
  contestIds?: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Validates prototype quest content and all displayed text before it reaches the application composition root. */
export function loadQuestCatalog(value: unknown, translations: QuestTranslations, references: QuestCatalogReferences = {}): QuestDefinition[] {
  if (!isRecord(value) || value.schemaVersion !== 1 || value.status !== "draft_content" || !Array.isArray(value.quests)) {
    throw new Error("invalid_quest_catalog_document");
  }
  if (!isRecord(translations) || !isRecord(translations.ja) || !isRecord(translations.en)) throw new Error("invalid_quest_translations");
  const quests = value.quests as QuestDefinition[];
  try {
    new QuestService(quests);
  } catch (error) {
    throw new Error("invalid_quest_catalog", { cause: error });
  }

  validateReferences(quests, references);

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

function validateReferences(quests: readonly QuestDefinition[], references: QuestCatalogReferences): void {
  const known = {
    eventComplete: references.eventIds ? new Set(references.eventIds) : undefined,
    regionVisit: references.regionIds ? new Set(references.regionIds) : undefined,
    recipeAction: references.techniqueIds ? new Set(references.techniqueIds) : undefined,
    contestSubmitted: references.contestIds ? new Set(references.contestIds) : undefined,
  };
  for (const quest of quests) for (const condition of quest.conditions) {
    const target = condition.kind === "eventComplete" ? condition.eventId
      : condition.kind === "regionVisit" ? condition.regionId
      : condition.kind === "recipeAction" ? condition.techniqueId
      : condition.kind === "contestSubmitted" ? condition.contestId
      : undefined;
    const valid = known[condition.kind];
    if (target !== undefined && valid && !valid.has(target)) throw new Error(`invalid_quest_reference:${condition.kind}:${target}`);
  }
}

function resolveKey(dictionary: Readonly<Record<string, unknown>>, key: string): unknown {
  return key.split(".").reduce<unknown>((value, part) => isRecord(value) ? value[part] : undefined, dictionary);
}
