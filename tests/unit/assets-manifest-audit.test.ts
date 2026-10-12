import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { auditManifest } from "../../tools/assets/audit-manifest.mjs";

const temporaryRoots: string[] = [];
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "asset-audit-"));
  temporaryRoots.push(root);
  const manifestPath = path.join(root, "manifest.json");
  await writeFile(manifestPath, JSON.stringify({ statusDefinitions: ["planned", "draft", "review", "approved", "integrated"], assets: [] }));
  return { root, manifestPath };
}
async function putManifest(manifestPath: string, assets: unknown[]) {
  await writeFile(manifestPath, JSON.stringify({ statusDefinitions: ["planned", "draft", "review", "approved", "integrated"], assets }));
}
afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("ASSET03 read-only manifest audit", () => {
  it("reports declared state separately from missing physical deliverables and eligibility", async () => {
    const { root, manifestPath } = await fixture();
    await putManifest(manifestPath, [
      { id: "A", status: "planned", deliverable: "assets/planned/" },
      { id: "B", status: "approved", deliverable: "assets/not-yet-created/" },
    ]);
    const report = await auditManifest({ manifestPath, repositoryRoot: root });
    expect(report.assets).toMatchObject([
      { id: "A", declaredStatus: "planned", physical: { exists: false, files: [] }, releaseEligible: false },
      { id: "B", declaredStatus: "approved", physical: { exists: false }, releaseEligible: false },
    ]);
    expect(report.findings.map((item) => item.code)).toEqual(["missing_deliverable", "missing_deliverable"]);
  });

  it("finds duplicate IDs, invalid statuses, traversal, and lists files inside directory deliverables", async () => {
    const { root, manifestPath } = await fixture();
    await mkdir(path.join(root, "art"), { recursive: true });
    await writeFile(path.join(root, "art", "image.png"), "fixture");
    await putManifest(manifestPath, [
      { id: "DUP", status: "approved", deliverable: "art/" },
      { id: "DUP", status: "complete", deliverable: "../outside/" },
    ]);
    const report = await auditManifest({ manifestPath, repositoryRoot: root });
    expect(report.assets[0]).toMatchObject({ physical: { exists: true, files: ["art/image.png"] }, releaseEligible: false, issues: ["duplicate_id"] });
    expect(report.assets[1]!.issues).toEqual(expect.arrayContaining(["duplicate_id", "invalid_status", "path_traversal"]));
    expect(report.assets[1]!.physical.exists).toBe(false);
  });

  it("requires file deliverables to be files and refuses empty approved directories", async () => {
    const { root, manifestPath } = await fixture();
    await mkdir(path.join(root, "empty"));
    await mkdir(path.join(root, "folder"));
    await putManifest(manifestPath, [
      { id: "F", status: "integrated", deliverable: "folder" },
      { id: "E", status: "approved", deliverable: "empty/" },
    ]);
    const report = await auditManifest({ manifestPath, repositoryRoot: root });
    expect(report.assets[0]!.issues).toContain("deliverable_type_mismatch");
    expect(report.assets[0]!.releaseEligible).toBe(false);
    expect(report.assets[1]).toMatchObject({ physical: { exists: true, files: [] }, releaseEligible: false });
  });
});
