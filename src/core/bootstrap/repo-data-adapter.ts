/**
 * Repository data adapter.
 *
 * The real content in `data/` and `locales/` does not use the DataLoader envelope
 * (`{ schemaVersion, contentVersion, records }`). This module converts those files into the
 * envelopes that DataLoader expects. It is a pure transform over raw JSON that was already read,
 * plus a DataPort wrapper that reads the raw files through an injected raw port (Node fs, fetch, ...).
 *
 * DataLoader and validateGameData are not modified here. Anything the adapter cannot map cleanly is
 * reported as a warning (never fatal) unless the required source itself is unreadable or malformed.
 *
 * Mapping table (virtual name -> source files):
 *   ingredients : data/ingredients/catalog.prototype.json (`ingredients`, balance)
 *                 + data/ingredients/story-unlock-ingredients.json (`items`, narrative; optional)
 *   techniques  : data/techniques/catalog.prototype.json (`techniques`, balance)
 *                 + data/techniques/story-unlock-techniques.json (`techniques`, narrative; optional)
 *   recipes     : data/recipes/examples.prototype.json (`recipes`)
 *   events      : data/events/story-events.json (`events`; `requiresCompleted` copied to `requires`)
 *   assetManifest: data/assets/asset-manifest.json (passed through; already has schemaVersion + assets)
 *   ja / en     : every locales/<lang>/*.json file in REPO_LOCALE_FILES, merged into one `entries` map
 *
 * Merge rule for ingredients/techniques: the balance record is authoritative. Narrative fields are
 * added only when the balance record does not define them; a differing value keeps the balance
 * value and reports `merge_conflict`. Narrative-only records are appended with `narrative_only_record`.
 */
import type { DataIssue, DataLoadSpec, DataPort } from "../data/index.js";

/** Source files carry no content version, so the adapter stamps this one into every envelope. */
export const REPO_CONTENT_VERSION = "repo-unversioned-1";

/** Prefix of the virtual paths that DataLoadSpec.files points at. */
export const REPO_VIRTUAL_PREFIX = "repo:";

export const REPO_VIRTUAL_NAMES = ["ingredients", "techniques", "recipes", "events", "assetManifest", "ja", "en"] as const;
export type RepoVirtualName = (typeof REPO_VIRTUAL_NAMES)[number];

/** Locale files merged into each language. Keep in sync with locales/<lang>/; a test checks this. */
export const REPO_LOCALE_FILES = [
  "contest",
  "cooking-prototype",
  "harvest-minigame",
  "shared-ui",
  "shop-names",
  "shop-screen",
  "shop",
  "story",
  "quests",
  "title",
  "title-errors",
  "ui",
] as const;

export const REPO_SOURCES = {
  ingredientsBalance: "data/ingredients/catalog.prototype.json",
  ingredientsNarrative: "data/ingredients/story-unlock-ingredients.json",
  techniquesBalance: "data/techniques/catalog.prototype.json",
  techniquesNarrative: "data/techniques/story-unlock-techniques.json",
  recipes: "data/recipes/examples.prototype.json",
  events: "data/events/story-events.json",
  assetManifest: "data/assets/asset-manifest.json",
} as const;

export const REPO_LOCALE_SOURCES: Readonly<Record<"ja" | "en", readonly string[]>> = {
  ja: REPO_LOCALE_FILES.map((name) => `locales/ja/${name}.json`),
  en: REPO_LOCALE_FILES.map((name) => `locales/en/${name}.json`),
};

/** Every raw file the adapter needs, in a stable order. */
export const REPO_SOURCE_PATHS: readonly string[] = [
  ...Object.values(REPO_SOURCES),
  ...REPO_LOCALE_SOURCES.ja,
  ...REPO_LOCALE_SOURCES.en,
];

/** Spec to pass to AppBootstrap / DataLoader. Paths are virtual names served by createRepoDataPort. */
export const REPO_DATA_SPEC: DataLoadSpec = {
  contentVersion: REPO_CONTENT_VERSION,
  files: {
    ingredients: `${REPO_VIRTUAL_PREFIX}ingredients`,
    techniques: `${REPO_VIRTUAL_PREFIX}techniques`,
    recipes: `${REPO_VIRTUAL_PREFIX}recipes`,
    events: `${REPO_VIRTUAL_PREFIX}events`,
    assetManifest: `${REPO_VIRTUAL_PREFIX}assetManifest`,
    ja: `${REPO_VIRTUAL_PREFIX}ja`,
    en: `${REPO_VIRTUAL_PREFIX}en`,
  },
};

/** Outcome of reading one raw file. Failures are kept as data so the normalizer can decide. */
export type RepoFileRead = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly message: string };

export interface NormalizedRepoData {
  /** One result per virtual name. A failed entry makes DataLoader report `read_failed` for it. */
  readonly files: Readonly<Record<RepoVirtualName, RepoFileRead>>;
  readonly warnings: readonly DataIssue[];
}

type Json = Record<string, unknown>;

/**
 * Pure normalization. `raw` is keyed by repo-relative source path (see REPO_SOURCE_PATHS).
 * A path missing from `raw` is treated as an unreadable source. Never throws for bad content.
 */
export function normalizeRepoData(
  raw: Readonly<Record<string, RepoFileRead>>,
  contentVersion: string = REPO_CONTENT_VERSION,
): NormalizedRepoData {
  const warnings: DataIssue[] = [];
  const read = (path: string): RepoFileRead => raw[path] ?? { ok: false, message: `source ${path} was not provided` };

  // The sources declare no contentVersion, so the stamped one is not a real version check. Say so once.
  const unversioned = REPO_SOURCE_PATHS.filter((path) => {
    const file = raw[path];
    return file?.ok === true && isJson(file.value) && file.value["contentVersion"] === undefined;
  });
  if (unversioned.length > 0) {
    warnings.push(
      warning(
        "content_version_missing",
        "repo",
        `${unversioned.length} source file(s) declare no contentVersion; ${contentVersion} is stamped instead: ${unversioned.join(", ")}`,
      ),
    );
  }

  const files: Record<RepoVirtualName, RepoFileRead> = {
    ingredients: mergeBalanceAndNarrative({
      label: "ingredients",
      balance: read(REPO_SOURCES.ingredientsBalance),
      balanceKey: "ingredients",
      narrative: read(REPO_SOURCES.ingredientsNarrative),
      narrativeKey: "items",
      narrativePath: REPO_SOURCES.ingredientsNarrative,
      contentVersion,
      warnings,
    }),
    techniques: mergeBalanceAndNarrative({
      label: "techniques",
      balance: read(REPO_SOURCES.techniquesBalance),
      balanceKey: "techniques",
      narrative: read(REPO_SOURCES.techniquesNarrative),
      narrativeKey: "techniques",
      narrativePath: REPO_SOURCES.techniquesNarrative,
      contentVersion,
      warnings,
    }),
    recipes: mapRecipes(recordsEnvelope(read(REPO_SOURCES.recipes), "recipes", "recipes", contentVersion)),
    events: mapEvents(recordsEnvelope(read(REPO_SOURCES.events), "events", "events", contentVersion)),
    assetManifest: read(REPO_SOURCES.assetManifest),
    ja: localeEnvelope("ja", REPO_LOCALE_SOURCES.ja, read, contentVersion, warnings),
    en: localeEnvelope("en", REPO_LOCALE_SOURCES.en, read, contentVersion, warnings),
  };

  return { files, warnings };
}

/** Port over raw repo files: reads every source once, normalizes, and serves virtual names. */
export interface RepoDataPort extends DataPort {
  /** Normalization warnings. They are not part of DataLoader's result, so callers must read them here. */
  warnings(): Promise<readonly DataIssue[]>;
}

/**
 * Wraps a raw DataPort (paths relative to the repository root) into the virtual-name port that
 * DataLoader and AppBootstrap consume. Each source is read at most once per port instance.
 */
export function createRepoDataPort(raw: DataPort, contentVersion: string = REPO_CONTENT_VERSION): RepoDataPort {
  let loaded: Promise<NormalizedRepoData> | undefined;
  const load = (): Promise<NormalizedRepoData> => {
    loaded ??= (async () => {
      const results = await Promise.all(REPO_SOURCE_PATHS.map(async (path) => [path, await readRaw(raw, path)] as const));
      return normalizeRepoData(Object.fromEntries(results), contentVersion);
    })();
    return loaded;
  };

  return {
    async readJson(path: string): Promise<unknown> {
      if (!path.startsWith(REPO_VIRTUAL_PREFIX)) throw new Error(`not a repo data path: ${path}`);
      const name = path.slice(REPO_VIRTUAL_PREFIX.length);
      if (!isVirtualName(name)) throw new Error(`unknown repo data name: ${name}`);
      const file = (await load()).files[name];
      if (!file.ok) throw new Error(file.message);
      return structuredClone(file.value);
    },
    async warnings(): Promise<readonly DataIssue[]> {
      return (await load()).warnings;
    },
  };
}

async function readRaw(raw: DataPort, path: string): Promise<RepoFileRead> {
  try {
    return { ok: true, value: await raw.readJson(path) };
  } catch (cause) {
    return { ok: false, message: `could not read ${path}: ${describe(cause)}` };
  }
}

function isVirtualName(name: string): name is RepoVirtualName {
  return (REPO_VIRTUAL_NAMES as readonly string[]).includes(name);
}

interface MergeInput {
  readonly label: string;
  readonly balance: RepoFileRead;
  readonly balanceKey: string;
  readonly narrative: RepoFileRead;
  readonly narrativeKey: string;
  readonly narrativePath: string;
  readonly contentVersion: string;
  readonly warnings: DataIssue[];
}

function mergeBalanceAndNarrative(input: MergeInput): RepoFileRead {
  const { label, warnings } = input;
  const balanceList = arrayFrom(input.balance, input.balanceKey, label);
  if (!balanceList.ok) return balanceList;

  const records: Json[] = balanceList.value.map((item) => ({ ...(isJson(item) ? item : {}) }));
  const indexById = new Map<string, number>();
  records.forEach((record, index) => {
    const id = record["id"];
    if (typeof id === "string" && !indexById.has(id)) indexById.set(id, index);
  });

  if (!input.narrative.ok) {
    warnings.push(warning("narrative_source_unavailable", label, `${input.narrativePath} not merged: ${input.narrative.message}`));
  } else {
    const narrativeList = arrayFrom(input.narrative, input.narrativeKey, label);
    if (!narrativeList.ok) {
      warnings.push(warning("narrative_source_malformed", label, narrativeList.message));
    } else {
      for (const item of narrativeList.value) {
        if (!isJson(item) || typeof item["id"] !== "string") {
          warnings.push(warning("record_malformed", label, `narrative entry without string id skipped in ${input.narrativePath}`));
          continue;
        }
        const id = item["id"];
        const existing = indexById.get(id);
        if (existing === undefined) {
          records.push({ ...item });
          indexById.set(id, records.length - 1);
          warnings.push(warning("narrative_only_record", label, `${id} has no balance record; kept without gameplay data`));
          continue;
        }
        const merged = records[existing] as Json;
        for (const [key, value] of Object.entries(item)) {
          if (!(key in merged)) {
            merged[key] = value;
          } else if (!sameValue(merged[key], value)) {
            warnings.push(warning("merge_conflict", label, `${id}.${key}: balance value kept over narrative value`));
          }
        }
      }
    }
  }

  return { ok: true, value: envelope(input.contentVersion, { records }) };
}

function recordsEnvelope(read: RepoFileRead, key: string, label: string, contentVersion: string): RepoFileRead {
  const list = arrayFrom(read, key, label);
  if (!list.ok) return list;
  return { ok: true, value: envelope(contentVersion, { records: list.value }) };
}

/**
 * Recipe slots in the repository are objects ({ slotId, ingredientId, quantityGrams, ... }) or null.
 * validateGameData checks `slots` as ingredient IDs or null, so `slots` is projected to the IDs and the
 * full slot objects are kept unchanged in `slotDetails`. A slot without a string ingredientId is left
 * as-is so the validator reports it.
 */
function mapRecipes(read: RepoFileRead): RepoFileRead {
  if (!read.ok) return read;
  const records = (read.value as { records: unknown[] }).records.map((item) => {
    if (!isJson(item) || !Array.isArray(item["slots"])) return item;
    const slots = item["slots"] as unknown[];
    if (!slots.some(isJson)) return item;
    const ids = slots.map((slot) => {
      if (slot === null) return null;
      if (isJson(slot) && typeof slot["ingredientId"] === "string") return slot["ingredientId"];
      if (isJson(slot) && slot["ingredientId"] === null) return null;
      return slot;
    });
    return { ...item, slots: ids, slotDetails: slots };
  });
  return { ok: true, value: { ...(read.value as Json), records } };
}

/** Event prerequisites are stored as `requiresCompleted`; DataLoader's cycle check reads `requires`. */
function mapEvents(read: RepoFileRead): RepoFileRead {
  if (!read.ok) return read;
  const records = (read.value as { records: unknown[] }).records.map((item) => {
    if (!isJson(item)) return item;
    if (item["requires"] !== undefined || !Array.isArray(item["requiresCompleted"])) return item;
    return { ...item, requires: [...(item["requiresCompleted"] as unknown[])] };
  });
  return { ok: true, value: { ...(read.value as Json), records } };
}

function localeEnvelope(
  lang: "ja" | "en",
  paths: readonly string[],
  read: (path: string) => RepoFileRead,
  contentVersion: string,
  warnings: DataIssue[],
): RepoFileRead {
  const entries: Json = {};
  for (const path of paths) {
    const file = read(path);
    if (!file.ok) return { ok: false, message: file.message };
    if (!isJson(file.value)) return { ok: false, message: `${path} must contain a JSON object` };
    // A locale file may be a bare key map (the repo's current form) or an envelope with `entries`.
    const source = "entries" in file.value && isJson(file.value["entries"]) ? file.value["entries"] : file.value;
    for (const [key, value] of Object.entries(source)) {
      if (key === "schemaVersion" || key === "contentVersion") continue;
      if (key in entries) {
        warnings.push(warning("duplicate_translation_key", `locales.${lang}`, `${key} defined again in ${path}; first definition kept`));
        continue;
      }
      entries[key] = value;
    }
  }
  return { ok: true, value: envelope(contentVersion, { entries }) };
}

function arrayFrom(read: RepoFileRead, key: string, label: string): { ok: true; value: unknown[] } | { ok: false; message: string } {
  if (!read.ok) return { ok: false, message: read.message };
  if (!isJson(read.value)) return { ok: false, message: `${label}: source must contain a JSON object` };
  const value = read.value[key];
  if (!Array.isArray(value)) return { ok: false, message: `${label}: "${key}" must be an array` };
  return { ok: true, value };
}

function envelope(contentVersion: string, body: Json): Json {
  return { schemaVersion: 1, contentVersion, ...body };
}

function warning(code: string, path: string, message: string): DataIssue {
  return { code, severity: "warning", path, message };
}

function isJson(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
