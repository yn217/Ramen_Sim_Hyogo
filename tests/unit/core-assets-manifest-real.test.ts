import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildAssetRegistry } from "../../src/core/assets/index.js";

const manifestUrl = new URL("../../data/assets/asset-manifest.json", import.meta.url);
const raw: unknown = JSON.parse(readFileSync(manifestUrl, "utf8"));

describe("AssetRegistry against the real asset manifest", () => {
  const { registry, issues } = buildAssetRegistry(raw);

  it("loads every manifest entry without error-severity issues", () => {
    const errors = issues.filter((issue) => issue.severity === "error");
    expect(errors).toEqual([]);
    expect(registry.size).toBe((raw as { assets: unknown[] }).assets.length);
  });

  it("never marks a real asset as release-ready", () => {
    const ready = registry.all().filter((asset) => asset.releaseReady);
    expect(ready.map((asset) => asset.id)).toEqual([]);
  });

  it("resolves the unverified-license entries as not approved", () => {
    const unverified = (raw as { assets: { id: string; licenseStatus?: string }[] }).assets.filter((asset) => asset.licenseStatus === "unverified");
    expect(unverified.length).toBeGreaterThan(0);
    for (const entry of unverified) {
      expect(registry.get(entry.id)?.rights).toBe("not_approved");
      expect(registry.releaseBlockers(entry.id)).toContain("rights_not_approved");
    }
  });
});
