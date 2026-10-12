import { describe, expect, it } from "vitest";
import { AssetCache, buildAssetRegistry, isSafeRelativePath } from "../../src/core/assets/index.js";

const manifest = {
  schemaVersion: 1,
  assets: [
    {
      id: "CH001",
      group: "characters",
      status: "planned",
      deliverable: "assets/characters/portraits/ch001/",
      priority: "P0",
      depends_on: [],
    },
    {
      id: "EFX001",
      group: "expression-effects",
      status: "approved",
      deliverable: "assets/effects/expression/efx001/",
      alphaMask: "assets/effects/expression/efx001-mask.json",
      licenseStatus: "approved",
      releaseAllowed: true,
      depends_on: ["CH001"],
    },
    { id: "CH015", group: "characters", status: "planned", deliverable: "assets/characters/ch015.png", licenseStatus: "unverified", releaseAllowed: false },
  ],
};

describe("buildAssetRegistry", () => {
  it("resolves known IDs and reports missing ones", () => {
    const { registry } = buildAssetRegistry(manifest);
    expect(registry.resolve("CH001")).toMatchObject({ ok: true, asset: { id: "CH001", deliverableKind: "directory" } });
    expect(registry.resolve("NOPE")).toEqual({ ok: false, code: "missing_asset", id: "NOPE" });
  });

  it("marks only approved status with approved rights and releaseAllowed as releaseReady", () => {
    const { registry } = buildAssetRegistry(manifest);
    expect(registry.get("EFX001")?.releaseReady).toBe(true);
    expect(registry.get("EFX001")?.alphaMask).toBe("assets/effects/expression/efx001-mask.json");
    expect(registry.get("CH001")?.releaseReady).toBe(false);
    expect(registry.get("CH015")?.rights).toBe("not_approved");
  });

  it("explains release blockers per asset", () => {
    const { registry } = buildAssetRegistry(manifest);
    expect(registry.releaseBlockers("CH001")).toEqual(["status_not_release_ready", "rights_not_approved", "release_not_allowed"]);
    expect(registry.releaseBlockers("EFX001")).toEqual([]);
    expect(registry.releaseBlockers("NOPE")).toEqual(["missing_asset"]);
  });

  it("reports duplicate IDs and keeps the first entry", () => {
    const { registry, issues } = buildAssetRegistry({
      assets: [manifest.assets[0], manifest.assets[0]],
    });
    expect(registry.size).toBe(1);
    expect(issues).toContainEqual(expect.objectContaining({ code: "duplicate_id", severity: "error", assetId: "CH001", index: 1 }));
    expect(issues.filter((issue) => issue.code === "duplicate_id")).toHaveLength(1);
  });

  it("rejects invalid status, unsafe deliverables, and malformed entries without dropping the rest", () => {
    const { registry, issues } = buildAssetRegistry({
      assets: [
        { id: "BAD1", status: "shipped", deliverable: "a.png" },
        { id: "BAD2", status: "planned", deliverable: "../outside.png" },
        { id: "BAD3", status: "planned", deliverable: "C:/abs.png" },
        { id: "bad id", status: "planned", deliverable: "x.png" },
        42,
        manifest.assets[0],
      ],
    });
    expect(registry.ids()).toEqual(["CH001"]);
    expect(issues.map((issue) => issue.code)).toEqual([
      "invalid_status",
      "invalid_deliverable",
      "invalid_deliverable",
      "invalid_id",
      "invalid_entry",
      "status_not_release_ready",
      "rights_not_approved",
      "release_not_allowed",
    ]);
  });

  it("returns a fatal issue when the manifest has no assets array", () => {
    const { registry, issues } = buildAssetRegistry({ schemaVersion: 1 });
    expect(registry.size).toBe(0);
    expect(issues).toEqual([expect.objectContaining({ code: "invalid_manifest", severity: "error" })]);
  });

  it("warns about dependencies on undefined assets", () => {
    const { issues } = buildAssetRegistry({ assets: [{ id: "A1", status: "planned", deliverable: "a.png", depends_on: ["MISSING"] }] });
    expect(issues).toContainEqual(expect.objectContaining({ code: "unknown_dependency", severity: "warning", assetId: "A1" }));
  });

  it("does not treat the frame-name static_fallback field as an asset reference", () => {
    const { registry, issues } = buildAssetRegistry({
      assets: [{ id: "EFX002", status: "planned", deliverable: "a/", static_fallback: "frame_of_maximum_readability" }],
    });
    expect(registry.size).toBe(1);
    expect(issues.some((issue) => issue.code === "unknown_dependency")).toBe(false);
  });
});

describe("isSafeRelativePath", () => {
  it("accepts repository-relative paths and rejects escapes", () => {
    expect(isSafeRelativePath("assets/a/b.png")).toBe(true);
    expect(isSafeRelativePath("assets/../secret")).toBe(false);
    expect(isSafeRelativePath("/etc/passwd")).toBe(false);
    expect(isSafeRelativePath("C:/x")).toBe(false);
    expect(isSafeRelativePath("a\\b")).toBe(false);
    expect(isSafeRelativePath("")).toBe(false);
  });
});

describe("AssetCache", () => {
  it("shares one in-flight load per ID and caches the result", async () => {
    const { registry } = buildAssetRegistry(manifest);
    let calls = 0;
    const cache = new AssetCache(registry, async (asset) => {
      calls += 1;
      return `handle:${asset.id}`;
    });
    const [a, b] = await Promise.all([cache.acquire("CH001"), cache.acquire("CH001")]);
    expect([a, b]).toEqual(["handle:CH001", "handle:CH001"]);
    expect(await cache.acquire("CH001")).toBe("handle:CH001");
    expect(calls).toBe(1);
  });

  it("rejects unknown IDs and retries after a failed load", async () => {
    const { registry } = buildAssetRegistry(manifest);
    let attempt = 0;
    const cache = new AssetCache(registry, async () => {
      attempt += 1;
      if (attempt === 1) throw new Error("decode failed");
      return "ok";
    });
    await expect(cache.acquire("NOPE")).rejects.toThrow("missing_asset:NOPE");
    await expect(cache.acquire("CH001")).rejects.toThrow("decode failed");
    expect(cache.has("CH001")).toBe(false);
    expect(await cache.acquire("CH001")).toBe("ok");
  });
});
