import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// Imported from the new modules directly: src/core/bootstrap/index.ts is shared and not modified here.
import { AppBootstrap, type BootPorts } from "../../src/core/bootstrap/app-bootstrap.js";
import { createBrowserDataPort } from "../../src/core/bootstrap/browser-data-port.js";
import { createNodeDataPort } from "../../src/core/bootstrap/node-data-port.js";
import {
  REPO_CONTENT_VERSION,
  REPO_DATA_SPEC,
  REPO_LOCALE_FILES,
  REPO_SOURCE_PATHS,
  createRepoDataPort,
  normalizeRepoData,
  type RepoFileRead,
} from "../../src/core/bootstrap/repo-data-adapter.js";
import type { DataPort, GameDataBundle } from "../../src/core/data/index.js";
import type { GameState } from "../../src/core/state/types.js";
import { MemorySavePort } from "../../src/systems/save/save.js";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const CATALOG = { offers: {}, ingredients: {}, techniques: {} } as unknown as GameState["catalog"];

function ok(value: unknown): RepoFileRead {
  return { ok: true, value };
}

function fail(message: string): RepoFileRead {
  return { ok: false, message };
}

/** Raw inputs for every source, shaped like the repository files. */
function rawSet(overrides: Record<string, RepoFileRead> = {}): Record<string, RepoFileRead> {
  const base: Record<string, RepoFileRead> = {
    "data/ingredients/catalog.prototype.json": ok({ schemaVersion: 1, ingredients: [{ id: "ingredient.onion", visualAssetId: "ING001" }] }),
    "data/ingredients/story-unlock-ingredients.json": ok({
      schemaVersion: 1,
      items: [{ id: "ingredient.onion", nameKey: "story.item.ingredient.onion", nameJa: "玉ねぎ", nameEn: "Onion", visualAssetId: "ING001" }],
    }),
    "data/techniques/catalog.prototype.json": ok({ schemaVersion: 1, techniques: [{ id: "tech.roast_onion", visualAssetId: null }] }),
    "data/techniques/story-unlock-techniques.json": ok({ schemaVersion: 1, techniques: [] }),
    "data/recipes/examples.prototype.json": ok({ schemaVersion: 1, recipes: [{ id: "recipe.a", slots: ["ingredient.onion"] }] }),
    "data/events/story-events.json": ok({
      schemaVersion: 1,
      events: [
        { id: "PRO001", requiresCompleted: [] },
        { id: "PRO002", requiresCompleted: ["PRO001"] },
      ],
    }),
    "data/assets/asset-manifest.json": ok({ schemaVersion: 1, assets: [{ id: "ING001", status: "planned" }] }),
    "locales/ja/ui.json": ok({ "ui.title": "タイトル" }),
    "locales/en/ui.json": ok({ "ui.title": "Title" }),
  };
  for (const name of REPO_LOCALE_FILES.filter((n) => n !== "ui")) {
    base[`locales/ja/${name}.json`] = ok({});
    base[`locales/en/${name}.json`] = ok({});
  }
  return { ...base, ...overrides };
}

function portOf(files: Record<string, unknown>): DataPort {
  return {
    async readJson(path: string) {
      if (!(path in files)) throw new Error(`file not readable: ${path}`);
      return structuredClone(files[path]);
    },
  };
}

function fileMapOf(raw: Record<string, RepoFileRead>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, read] of Object.entries(raw)) if (read.ok) out[path] = read.value;
  return out;
}

function memorySettings() {
  let stored: string | undefined;
  return { read: () => stored, write: (value: string) => { stored = value; } };
}

function bootPorts(data: DataPort): BootPorts<string> {
  return {
    settings: memorySettings(),
    data,
    dataSpec: REPO_DATA_SPEC,
    createCatalog: () => CATALOG,
    saves: new MemorySavePort(),
    assetLoader: { load: async (asset) => `handle:${asset.id}` },
    assetPlaceholder: (id) => `placeholder:${id}`,
  };
}

// ---- real repository --------------------------------------------------------

describe("repo data adapter on the real repository", () => {
  const nodePort = createNodeDataPort({ root: REPO_ROOT });

  it("locale file table matches the locales directories exactly", () => {
    for (const lang of ["ja", "en"] as const) {
      const onDisk = readdirSync(`${REPO_ROOT}/locales/${lang}`).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort();
      expect([...REPO_LOCALE_FILES].sort()).toEqual(onDisk);
    }
  });

  it("every raw source path exists and is readable through the Node port", async () => {
    for (const path of REPO_SOURCE_PATHS) {
      await expect(nodePort.readJson(path), path).resolves.toBeDefined();
    }
  });

  it("normalizes the real data without any failed read", async () => {
    const port = createRepoDataPort(nodePort);
    const warnings = await port.warnings();
    const codes = [...new Set(warnings.map((w) => w.code))].sort();
    // Expected advisory codes are recorded here so a change in real data shows up as a test diff.
    // content_version_missing: no repo source declares a contentVersion (the adapter stamps one).
    // narrative_only_record: 7 ingredients and 9 techniques have no balance record.
    expect(codes).toEqual(["content_version_missing", "narrative_only_record"]);
    expect(warnings.filter((w) => w.code === "narrative_only_record")).toHaveLength(16);
    for (const name of ["ingredients", "techniques", "recipes", "events", "assetManifest", "ja", "en"] as const) {
      await expect(port.readJson(REPO_DATA_SPEC.files[name]), name).resolves.toBeDefined();
    }
  });

  it("AppBootstrap reaches ready on the real data", async () => {
    const bootstrap = new AppBootstrap({ ports: bootPorts(createRepoDataPort(nodePort)) });
    const result = await bootstrap.start();
    if (result.status !== "ready") {
      throw new Error(`boot did not reach ready: ${JSON.stringify(result, null, 2).slice(0, 4000)}`);
    }
    expect(result.bundle.contentVersion).toBe(REPO_CONTENT_VERSION);
    expect(result.bundle.toppingSlots).toBe(12);
    expect(result.bundle.recipes.length).toBeGreaterThan(0);
    expect(result.bundle.events.length).toBe(36);
    expect(result.bundle.assetIds.length).toBeGreaterThan(0);
    const bundle: GameDataBundle = result.bundle;
    expect(bundle.translations.ja["story.PRO001.title"]).toBeTruthy();
    expect(bundle.translations.en["story.PRO001.title"]).toBeTruthy();
  });
});

// ---- pure normalization -----------------------------------------------------

describe("normalizeRepoData", () => {
  it("builds the envelopes DataLoader expects from the repository shapes", () => {
    const { files, warnings } = normalizeRepoData(rawSet());
    expect(warnings.map((w) => w.code)).toEqual(["content_version_missing"]);
    expect(files.recipes).toEqual(ok({ schemaVersion: 1, contentVersion: REPO_CONTENT_VERSION, records: [{ id: "recipe.a", slots: ["ingredient.onion"] }] }));
    expect(files.ja).toEqual(ok({ schemaVersion: 1, contentVersion: REPO_CONTENT_VERSION, entries: { "ui.title": "タイトル" } }));
  });

  it("merges narrative fields into the balance record without overriding it", () => {
    const { files, warnings } = normalizeRepoData(
      rawSet({
        "data/ingredients/story-unlock-ingredients.json": ok({
          schemaVersion: 1,
          items: [{ id: "ingredient.onion", nameKey: "story.item.ingredient.onion", visualAssetId: "ING999" }],
        }),
      }),
    );
    const onion = (files.ingredients as { value: { records: Record<string, unknown>[] } }).value.records[0];
    expect(onion).toEqual({ id: "ingredient.onion", visualAssetId: "ING001", nameKey: "story.item.ingredient.onion" });
    expect(warnings).toContainEqual(expect.objectContaining({ code: "merge_conflict", severity: "warning" }));
  });

  it("keeps narrative-only records with a warning instead of dropping them", () => {
    const { files, warnings } = normalizeRepoData(
      rawSet({
        "data/techniques/story-unlock-techniques.json": ok({ schemaVersion: 1, techniques: [{ id: "tech.sea_stock", nameKey: "story.technique.tech.sea_stock" }] }),
      }),
    );
    const records = (files.techniques as { value: { records: { id: string }[] } }).value.records;
    expect(records.map((r) => r.id)).toEqual(["tech.roast_onion", "tech.sea_stock"]);
    expect(warnings).toContainEqual(expect.objectContaining({ code: "narrative_only_record" }));
  });

  it("copies requiresCompleted to requires for event prerequisite checks", () => {
    const { files } = normalizeRepoData(rawSet());
    const events = (files.events as { value: { records: { id: string; requires?: string[] }[] } }).value.records;
    expect(events[1]).toMatchObject({ id: "PRO002", requires: ["PRO001"] });
  });

  it("treats a missing optional narrative source as a warning and still normalizes", () => {
    const { files, warnings } = normalizeRepoData(rawSet({ "data/ingredients/story-unlock-ingredients.json": fail("file not readable") }));
    expect(files.ingredients.ok).toBe(true);
    expect(warnings).toContainEqual(expect.objectContaining({ code: "narrative_source_unavailable" }));
  });

  it("fails a required balance source explicitly", () => {
    const { files } = normalizeRepoData(rawSet({ "data/recipes/examples.prototype.json": fail("HTTP 404 for x") }));
    expect(files.recipes).toEqual(fail("HTTP 404 for x"));
  });

  it("rejects a balance file whose record array is missing", () => {
    const { files } = normalizeRepoData(rawSet({ "data/events/story-events.json": ok({ schemaVersion: 1, status: "x" }) }));
    expect(files.events.ok).toBe(false);
  });

  it("keeps the first definition of a duplicated translation key and reports it", () => {
    // Locale files are read in REPO_LOCALE_FILES order, so story.json is seen before ui.json.
    const { files, warnings } = normalizeRepoData(rawSet({ "locales/en/story.json": ok({ "ui.title": "Other" }) }));
    expect(files.en).toEqual(ok({ schemaVersion: 1, contentVersion: REPO_CONTENT_VERSION, entries: { "ui.title": "Other" } }));
    expect(warnings).toContainEqual(expect.objectContaining({ code: "duplicate_translation_key" }));
  });
});

// ---- repo port failure propagation ------------------------------------------

describe("createRepoDataPort failure propagation", () => {
  it("throws for a failed required source with the reason", async () => {
    const files = fileMapOf(rawSet());
    delete files["data/recipes/examples.prototype.json"];
    const port = createRepoDataPort(portOf(files));
    await expect(port.readJson(REPO_DATA_SPEC.files.recipes)).rejects.toThrow(/examples\.prototype\.json/);
  });

  it("rejects paths that are not repo virtual names", async () => {
    const port = createRepoDataPort(portOf(fileMapOf(rawSet())));
    await expect(port.readJson("data/recipes/examples.prototype.json")).rejects.toThrow(/not a repo data path/);
    await expect(port.readJson("repo:unknown")).rejects.toThrow(/unknown repo data name/);
  });

  it("AppBootstrap reports data_error (not a crash) when a required source is missing", async () => {
    const files = fileMapOf(rawSet());
    delete files["data/events/story-events.json"];
    const bootstrap = new AppBootstrap({ ports: bootPorts(createRepoDataPort(portOf(files))) });
    const result = await bootstrap.start();
    expect(result.status).toBe("data_error");
    if (result.status === "data_error") {
      expect(result.issues).toContainEqual(expect.objectContaining({ code: "read_failed", path: "events" }));
    }
  });
});

// ---- browser fetch port -----------------------------------------------------

describe("createBrowserDataPort", () => {
  function response(status: number, body: string, statusText = "") {
    return { ok: status >= 200 && status < 300, status, statusText, text: async () => body };
  }

  it("fetches repository paths under the base URL and parses JSON", async () => {
    const requested: string[] = [];
    const port = createBrowserDataPort({
      baseUrl: "/content",
      fetchImpl: async (url) => {
        requested.push(url);
        return response(200, '{"schemaVersion":1}');
      },
    });
    await expect(port.readJson("data/events/story-events.json")).resolves.toEqual({ schemaVersion: 1 });
    expect(requested).toEqual(["/content/data/events/story-events.json"]);
  });

  it("reports HTTP 404 explicitly", async () => {
    const port = createBrowserDataPort({ fetchImpl: async () => response(404, "", "Not Found") });
    await expect(port.readJson("data/x.json")).rejects.toThrow("HTTP 404 Not Found for /data/x.json");
  });

  it("reports a network failure explicitly", async () => {
    const port = createBrowserDataPort({
      fetchImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await expect(port.readJson("data/x.json")).rejects.toThrow(/network error fetching \/data\/x\.json: Failed to fetch/);
  });

  it("reports malformed JSON explicitly, including an HTML fallback body", async () => {
    const port = createBrowserDataPort({ fetchImpl: async () => response(200, "<!doctype html><html></html>") });
    await expect(port.readJson("data/x.json")).rejects.toThrow(/invalid JSON at \/data\/x\.json/);
  });

  it("fails AppBootstrap with a data_error when the browser port hits a 404", async () => {
    const port = createBrowserDataPort({ fetchImpl: async () => response(404, "", "Not Found") });
    const result = await new AppBootstrap({ ports: bootPorts(createRepoDataPort(port)) }).start();
    expect(result.status).toBe("data_error");
    if (result.status === "data_error") {
      expect(result.issues.every((issue) => issue.code === "read_failed")).toBe(true);
      expect(result.issues.length).toBeGreaterThan(0);
    }
  });
});
