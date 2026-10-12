import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import scenery from "../../data/map/region-scenery.json" with { type: "json" };
import manifest from "../../data/assets/asset-manifest.json" with { type: "json" };
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };

const assets = (manifest as { assets: { id: string; deliverable: string; status: string }[] }).assets;
const regionIds = (regionFile as { regions: { id: string }[] }).regions.map((r) => r.id);
const mapping = (scenery as { regions: Record<string, string> }).regions;

describe("region scenery mapping", () => {
  it("covers exactly the five regions", () => {
    expect(Object.keys(mapping).sort()).toEqual([...regionIds].sort());
  });

  it("points only at registered background assets whose files exist", () => {
    for (const assetId of Object.values(mapping)) {
      const asset = assets.find((a) => a.id === assetId);
      expect(asset, assetId).toBeDefined();
      expect(asset!.deliverable.startsWith("assets/backgrounds/"), assetId).toBe(true);
      expect(existsSync(asset!.deliverable), asset!.deliverable).toBe(true);
    }
  });

  it("does not approve any asset (mapping only)", () => {
    for (const assetId of Object.values(mapping)) expect(assets.find((a) => a.id === assetId)!.status).not.toBe("approved");
  });
});

import markerLabels from "../../data/map/region-marker-labels.json" with { type: "json" };
describe("region marker labels", () => {
  it("only names known regions and keeps short names short", () => {
    const entries = (markerLabels as { regions: Record<string, { en?: string; ja?: string }> }).regions;
    for (const [id, names] of Object.entries(entries)) {
      expect(regionIds, id).toContain(id);
      for (const text of Object.values(names)) expect((text as string).length).toBeLessThanOrEqual(14);
    }
  });
});
