import { validateGameData } from "./schema/index.js";
import {
  GAME_DATA_SCHEMA_VERSION,
  TOPPING_SLOT_LIMIT,
  type DataIssue,
  type DataRecord,
  type EventRecord,
  type GameDataBundle,
  type RecipeRecord,
} from "./types.js";

/** Injected read port. Browser fetch and Node fs adapters both fit this shape. */
export interface DataPort {
  readJson(path: string): Promise<unknown>;
}

export interface DataLoadSpec {
  /** Content version every file must declare. */
  readonly contentVersion: string;
  readonly files: {
    readonly ingredients: string;
    readonly techniques: string;
    readonly recipes: string;
    readonly events: string;
    readonly assetManifest: string;
    readonly ja: string;
    readonly en: string;
  };
  /** Defaults to the project's 12-slot rule. */
  readonly toppingSlots?: number;
}

export type DataLoadResult =
  | { readonly ok: true; readonly bundle: GameDataBundle; readonly warnings: readonly DataIssue[] }
  | { readonly ok: false; readonly issues: readonly DataIssue[] };

type Envelope = Readonly<Record<string, unknown>>;

/**
 * Loads content through an injected port, checks each file's envelope (schemaVersion, contentVersion),
 * and runs the semantic checks from validateGameData. Never throws for bad content: problems come back as issues.
 *
 * Expected envelope for record files: { "schemaVersion": 1, "contentVersion": "...", "records": [ { "id": ... } ] }
 * Expected envelope for locale files: { "schemaVersion": 1, "contentVersion": "...", "entries": { nested: "text" } }
 * The asset manifest uses its own envelope: { "schemaVersion": 1, "assets": [ { "id": ... } ] }.
 */
export class DataLoader {
  constructor(private readonly port: DataPort) {}

  async load(spec: DataLoadSpec): Promise<DataLoadResult> {
    const issues: DataIssue[] = [];
    const reads = await Promise.all([
      this.read(spec.files.ingredients, "ingredients"),
      this.read(spec.files.techniques, "techniques"),
      this.read(spec.files.recipes, "recipes"),
      this.read(spec.files.events, "events"),
      this.read(spec.files.assetManifest, "assetManifest"),
      this.read(spec.files.ja, "ja"),
      this.read(spec.files.en, "en"),
    ]);
    issues.push(...reads.flatMap((result) => result.issues));
    const [ingredients, techniques, recipes, events, assets, ja, en] = reads.map((result) => result.value) as [
      unknown, unknown, unknown, unknown, unknown, unknown, unknown,
    ];
    if (issues.length > 0) return { ok: false, issues };

    const ingredientRecords = recordsOf(ingredients, "ingredients", spec.contentVersion, issues);
    const techniqueRecords = recordsOf(techniques, "techniques", spec.contentVersion, issues);
    const recipeRecords = recordsOf(recipes, "recipes", spec.contentVersion, issues);
    const eventRecords = recordsOf(events, "events", spec.contentVersion, issues);
    const assetEnvelope = checkEnvelope(assets, "assetManifest", null, issues);
    const assetList = assetEnvelope ? arrayOf(assetEnvelope, "assets", "assetManifest", issues) : [];
    const jaEntries = entriesOf(ja, "ja", spec.contentVersion, issues);
    const enEntries = entriesOf(en, "en", spec.contentVersion, issues);
    if (issues.length > 0) return { ok: false, issues };

    const assetIds: string[] = [];
    assetList.forEach((item, index) => {
      if (!isObject(item)) {
        issues.push(error("record_malformed", `assetManifest.assets[${index}]`, "asset entry must be an object"));
        return;
      }
      assetIds.push(typeof item["id"] === "string" ? item["id"] : String(item["id"]));
    });

    const bundle: GameDataBundle = {
      contentVersion: spec.contentVersion,
      toppingSlots: spec.toppingSlots ?? TOPPING_SLOT_LIMIT,
      assetIds,
      ingredients: ingredientRecords as readonly DataRecord[],
      techniques: techniqueRecords as readonly DataRecord[],
      recipes: recipeRecords as readonly RecipeRecord[],
      events: eventRecords as readonly EventRecord[],
      translations: { ja: jaEntries, en: enEntries },
    };

    const semantic = validateGameData(bundle);
    issues.push(...semantic);
    const errors = issues.filter((issue) => issue.severity === "error");
    if (errors.length > 0) return { ok: false, issues };
    return { ok: true, bundle, warnings: issues };
  }

  private async read(path: string, label: string): Promise<{ value: unknown; issues: readonly DataIssue[] }> {
    try {
      return { value: await this.port.readJson(path), issues: [] };
    } catch (cause) {
      return {
        value: undefined,
        issues: [error("read_failed", label, `could not read ${path}: ${describe(cause)}`)],
      };
    }
  }
}

function checkEnvelope(raw: unknown, label: string, contentVersion: string | null, issues: DataIssue[]): Envelope | null {
  if (!isObject(raw)) {
    issues.push(error("malformed_envelope", label, "file must contain a JSON object"));
    return null;
  }
  if (raw["schemaVersion"] !== GAME_DATA_SCHEMA_VERSION) {
    issues.push(error("version_mismatch", label, `schemaVersion ${String(raw["schemaVersion"])} is not ${GAME_DATA_SCHEMA_VERSION}`));
    return null;
  }
  if (contentVersion !== null && raw["contentVersion"] !== contentVersion) {
    issues.push(error("version_mismatch", label, `contentVersion ${String(raw["contentVersion"])} is not ${contentVersion}`));
    return null;
  }
  return raw;
}

function recordsOf(raw: unknown, label: string, contentVersion: string, issues: DataIssue[]): DataRecord[] {
  const envelope = checkEnvelope(raw, label, contentVersion, issues);
  if (!envelope) return [];
  return arrayOf(envelope, "records", label, issues).flatMap((item, index) => {
    if (!isObject(item) || typeof item["id"] !== "string") {
      issues.push(error("record_malformed", `${label}.records[${index}]`, "record must be an object with a string id"));
      return [];
    }
    return [item as DataRecord];
  });
}

function entriesOf(raw: unknown, label: string, contentVersion: string, issues: DataIssue[]): Record<string, string> {
  const envelope = checkEnvelope(raw, label, contentVersion, issues);
  if (!envelope) return {};
  const entries = envelope["entries"];
  if (!isObject(entries)) {
    issues.push(error("malformed_envelope", `${label}.entries`, "entries must be an object"));
    return {};
  }
  const flat: Record<string, string> = {};
  flatten(entries, "", flat, label, issues);
  return flat;
}

function flatten(node: Envelope, prefix: string, out: Record<string, string>, label: string, issues: DataIssue[]): void {
  for (const [key, value] of Object.entries(node)) {
    const full = prefix === "" ? key : `${prefix}.${key}`;
    if (typeof value === "string") out[full] = value;
    else if (isObject(value)) flatten(value, full, out, label, issues);
    else issues.push(error("invalid_translation", `${label}.${full}`, "translation leaf must be a string"));
  }
}

function arrayOf(source: unknown, key: string, label: string, issues: DataIssue[]): unknown[] {
  const value = isObject(source) ? source[key] : undefined;
  if (!Array.isArray(value)) {
    issues.push(error("malformed_envelope", `${label}.${key}`, `${key} must be an array`));
    return [];
  }
  return value;
}

function isObject(value: unknown): value is Envelope {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function error(code: string, path: string, message: string): DataIssue {
  return { code, severity: "error", path, message };
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
