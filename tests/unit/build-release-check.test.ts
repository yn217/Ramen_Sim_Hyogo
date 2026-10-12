import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { auditManifest } from "../../tools/assets/audit-manifest.mjs";
import {
  BuildReleasePipeline,
  collectReleaseInputs,
  evaluateRelease,
  flattenLocale,
  REQUIRED_RELEASE_DOCUMENTS,
  writeReleaseReports,
} from "../../tools/build-release/check-release.mjs";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(assets: unknown[], voices: unknown[] = []) {
  const root = await mkdtemp(path.join(os.tmpdir(), "build-release-"));
  temporaryRoots.push(root);
  await mkdir(path.join(root, "data/assets"), { recursive: true });
  const manifest = { statusDefinitions: ["planned", "draft", "review", "approved", "integrated"], assets };
  await writeFile(path.join(root, "data/assets/asset-manifest.json"), JSON.stringify(manifest));
  const audit = await auditManifest({ manifestPath: path.join(root, "data/assets/asset-manifest.json"), repositoryRoot: root });
  return {
    root,
    audit,
    manifest,
    casting: { voices },
  };
}

const healthyVoice = { id: "voice.test", rightsStatus: "approved", softwareProductName: "Product", assetState: "generated" };

function healthyInput(base: Awaited<ReturnType<typeof fixture>>) {
  return {
    manifest: base.manifest,
    audit: base.audit,
    casting: base.casting,
    existingPaths: [...REQUIRED_RELEASE_DOCUMENTS],
    licenseNotices: [{ path: "LICENSE", content: "MIT text" }],
    packageJson: { version: "1.0.0" },
    locales: [{ file: "ui.json", ja: { "a.b": "はい" }, en: { "a.b": "Yes" } }],
  };
}

describe("BUILD01 release pre-check (pure evaluation)", () => {
  it("reports releasable only when every gate passes", async () => {
    const base = await fixture([]);
    const report = evaluateRelease(healthyInput(base));
    expect(report.releasable).toBe(true);
    expect(report.verdict).toBe("releasable");
    expect(report.checks.filter((check) => check.status === "fail")).toEqual([]);
  });

  it("blocks a release when an asset is not approved, is placeholder, or has unverified third-party rights", async () => {
    const base = await fixture([
      { id: "CH900", status: "planned", deliverable: "assets/none/", characterId: "yukari", production_method: "rights_gated_third_party_character" },
      { id: "BG900", status: "approved", deliverable: "assets/none-2/", releaseAllowed: true, placeholder: true },
    ]);
    const report = evaluateRelease(healthyInput(base));
    expect(report.releasable).toBe(false);
    const byId = Object.fromEntries(report.checks.map((check) => [check.id, check]));
    expect(byId["asset:rights:third_party_unverified"]?.items).toEqual(["CH900"]);
    expect(byId["asset:blocker:status_not_release_ready"]?.items).toEqual(["CH900"]);
    expect(byId["asset:blocker:placeholder_not_release_ready"]?.items).toEqual(["BG900"]);
    expect(byId["asset:blocker:deliverable_not_present"]?.items).toEqual(["BG900", "CH900"]);
  });

  it("does not let an approved asset pass when its license is merely absent but rights-gated", async () => {
    const base = await fixture([
      { id: "CH901", status: "approved", deliverable: "assets/none/", releaseAllowed: true, characterId: "akari" },
    ]);
    const report = evaluateRelease(healthyInput(base));
    expect(report.checks.find((check) => check.id === "asset:rights:third_party_unverified")?.items).toEqual(["CH901"]);
    expect(report.releasable).toBe(false);
  });

  it("blocks unapproved voice rights and unrecorded voice software", async () => {
    const base = await fixture([], [{ ...healthyVoice, rightsStatus: "unverified", softwareProductName: null }]);
    const report = evaluateRelease(healthyInput(base));
    expect(report.releasable).toBe(false);
    expect(report.checks.find((check) => check.id === "voice:rights")?.items).toEqual(["voice.test"]);
    expect(report.checks.find((check) => check.id === "voice:product-recorded")?.items).toEqual(["voice.test"]);
  });

  it("treats not-generated voice files as informational rather than a blocker", async () => {
    const base = await fixture([], [{ ...healthyVoice, assetState: "not_generated" }]);
    const report = evaluateRelease(healthyInput(base));
    expect(report.releasable).toBe(true);
    expect(report.checks.find((check) => check.id === "voice:generated")?.status).toBe("info");
  });

  it("requires required documents, a non-empty license notice, and a semver version", async () => {
    const base = await fixture([]);
    const input = healthyInput(base);
    const missingDocs = evaluateRelease({ ...input, existingPaths: [], licenseNotices: [{ path: "LICENSE", content: "   " }], packageJson: { version: "1.0" } });
    expect(missingDocs.releasable).toBe(false);
    expect(missingDocs.checks.find((check) => check.id === "docs:required")?.items).toEqual([...REQUIRED_RELEASE_DOCUMENTS]);
    expect(missingDocs.checks.find((check) => check.id === "license:notice")?.status).toBe("fail");
    expect(missingDocs.checks.find((check) => check.id === "version:package")?.status).toBe("fail");
    const noVersion = evaluateRelease({ ...input, packageJson: {} });
    expect(noVersion.checks.find((check) => check.id === "version:package")?.items[0]).toContain("missing");
  });

  it("blocks asymmetric or empty locale keys", async () => {
    const base = await fixture([]);
    const report = evaluateRelease({
      ...healthyInput(base),
      locales: [
        { file: "ui.json", ja: { "a.b": "はい", "only.ja": "x" }, en: { "a.b": "", "only.en": "y" } },
        { file: "story.json", ja: { "k": "v" }, en: null },
      ],
    });
    const items = report.checks.find((check) => check.id === "locale:symmetry")?.items ?? [];
    expect(items).toEqual(expect.arrayContaining([
      "ui.json: only.ja missing en",
      "ui.json: a.b empty en",
      "ui.json: only.en missing ja",
      "story.json: missing en file",
    ]));
    expect(report.releasable).toBe(false);
  });

  it("flattens nested locale objects into dotted keys", () => {
    expect(flattenLocale({ menu: { start: "Start", deep: { x: "y" } }, top: "t" })).toEqual({
      "menu.start": "Start",
      "menu.deep.x": "y",
      top: "t",
    });
  });

  it("renders a Markdown summary listing failing checks", async () => {
    const base = await fixture([{ id: "CH902", status: "planned", deliverable: "assets/none/" }]);
    const markdown = BuildReleasePipeline.renderReleaseMarkdown(evaluateRelease(healthyInput(base)));
    expect(markdown).toContain("Verdict: **blocked**");
    expect(markdown).toContain("- CH902");
  });
});

describe("BUILD01 release pre-check on the current repository ledger", () => {
  it("does not declare the current ledger releasable", async () => {
    const inputs = await collectReleaseInputs({
      repositoryRoot: repoRoot,
      manifestPath: "data/assets/asset-manifest.json",
      castingPath: "data/voices/casting.json",
    });
    const report = evaluateRelease(inputs);
    expect(report.releasable).toBe(false);
    const failing = report.checks.filter((check) => check.status === "fail").map((check) => check.id);
    expect(failing).toEqual(expect.arrayContaining([
      "asset:blocker:status_not_release_ready",
      "asset:rights:third_party_unverified",
      "voice:rights",
      "license:notice",
      "version:package",
    ]));
  });
});

describe("BUILD01 report output", () => {
  it("refuses an output directory outside the repository", async () => {
    const base = await fixture([]);
    const report = evaluateRelease(healthyInput(base));
    await expect(writeReleaseReports({ repositoryRoot: base.root, outputDirectory: "../escape", report })).rejects.toThrow(
      "Output directory must be inside the repository",
    );
  });

  it("writes JSON and Markdown reports inside the repository", async () => {
    const base = await fixture([]);
    const report = evaluateRelease(healthyInput(base));
    const written = await writeReleaseReports({ repositoryRoot: base.root, outputDirectory: "build/release", report });
    expect(written).toEqual(["build/release/release-check.json", "build/release/release-check.md"]);
  });
});
