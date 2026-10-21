import { describe, expect, it } from "vitest";
import { DataLoader, type DataLoadSpec, type DataPort } from "../../src/core/data/index.js";

const spec: DataLoadSpec = {
  contentVersion: "0.1.0",
  files: {
    ingredients: "data/ingredients.json",
    techniques: "data/techniques.json",
    recipes: "data/recipes.json",
    events: "data/events.json",
    assetManifest: "data/asset-manifest.json",
    ja: "locales/ja.json",
    en: "locales/en.json",
  },
};

function port(files: Record<string, unknown>): DataPort {
  return {
    async readJson(path: string) {
      if (!(path in files)) throw new Error(`not found: ${path}`);
      return structuredClone(files[path]);
    },
  };
}

function validFiles(): Record<string, unknown> {
  return {
    "data/ingredients.json": {
      schemaVersion: 1,
      contentVersion: "0.1.0",
      records: [{ id: "ingredient.onion", imageId: "ING001", nameKey: "ingredient.onion.name" }],
    },
    "data/techniques.json": { schemaVersion: 1, contentVersion: "0.1.0", records: [] },
    "data/recipes.json": { schemaVersion: 1, contentVersion: "0.1.0", records: [{ id: "recipe.a", slots: ["ingredient.onion"] }] },
    "data/events.json": { schemaVersion: 1, contentVersion: "0.1.0", records: [] },
    "data/asset-manifest.json": { schemaVersion: 1, assets: [{ id: "ING001" }] },
    "locales/ja.json": { schemaVersion: 1, contentVersion: "0.1.0", entries: { ingredient: { onion: { name: "玉ねぎ" } } } },
    "locales/en.json": { schemaVersion: 1, contentVersion: "0.1.0", entries: { ingredient: { onion: { name: "Onion" } } } },
  };
}

describe("DataLoader", () => {
  it("loads a consistent set of files into a bundle", async () => {
    const result = await new DataLoader(port(validFiles())).load(spec);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.bundle.toppingSlots).toBe(12);
    expect(result.bundle.assetIds).toEqual(["ING001"]);
    expect(result.bundle.translations.en["ingredient.onion.name"]).toBe("Onion");
    expect(result.bundle.recipes).toHaveLength(1);
  });

  it("reports a missing file as read_failed without throwing", async () => {
    const files = validFiles();
    delete files["data/events.json"];
    const result = await new DataLoader(port(files)).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toEqual([expect.objectContaining({ code: "read_failed", path: "events" })]);
  });

  it("reports simultaneous read failures in the declared file order", async () => {
    const files = validFiles();
    delete files["data/ingredients.json"];
    delete files["data/events.json"];
    const portWithTiming: DataPort = {
      async readJson(path: string) {
        if (path === "data/ingredients.json") await new Promise((resolve) => setTimeout(resolve, 10));
        if (!(path in files)) throw new Error(`not found: ${path}`);
        return structuredClone(files[path]);
      },
    };
    const result = await new DataLoader(portWithTiming).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.path)).toEqual(["ingredients", "events"]);
  });

  it("rejects a schema version mismatch", async () => {
    const files = validFiles();
    files["data/ingredients.json"] = { schemaVersion: 2, contentVersion: "0.1.0", records: [] };
    const result = await new DataLoader(port(files)).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.code)).toContain("version_mismatch");
  });

  it("rejects a content version mismatch across files", async () => {
    const files = validFiles();
    files["data/recipes.json"] = { schemaVersion: 1, contentVersion: "0.0.9", records: [] };
    const result = await new DataLoader(port(files)).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toEqual([expect.objectContaining({ code: "version_mismatch", path: "recipes" })]);
  });

  it("fails closed on malformed records instead of silently dropping them", async () => {
    const files = validFiles();
    files["data/ingredients.json"] = { schemaVersion: 1, contentVersion: "0.1.0", records: [42] };
    const result = await new DataLoader(port(files)).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toEqual([expect.objectContaining({ code: "record_malformed", path: "ingredients.records[0]" })]);
  });

  it("returns semantic errors from validateGameData", async () => {
    const files = validFiles();
    files["data/ingredients.json"] = {
      schemaVersion: 1,
      contentVersion: "0.1.0",
      records: [{ id: "ingredient.onion", imageId: "ING404", nameKey: "ingredient.onion.name" }],
    };
    const result = await new DataLoader(port(files)).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.code)).toContain("orphan_reference");
  });

  it("flattens nested locale entries and rejects non-string leaves", async () => {
    const files = validFiles();
    files["locales/en.json"] = { schemaVersion: 1, contentVersion: "0.1.0", entries: { ingredient: { onion: { name: 3 } } } };
    const result = await new DataLoader(port(files)).load(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.code)).toContain("invalid_translation");
  });

  it("does not mutate the port's data", async () => {
    const files = validFiles();
    const before = JSON.stringify(files);
    await new DataLoader(port(files)).load(spec);
    expect(JSON.stringify(files)).toBe(before);
  });
});
