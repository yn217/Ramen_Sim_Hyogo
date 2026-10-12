import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildAssetReport, writeAssetReport } from "../../tools/assets/report-manifest.mjs";

const temporaryRoots: string[] = [];
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "asset-report-"));
  temporaryRoots.push(root);
  await mkdir(path.join(root, "assets", "batch"), { recursive: true });
  await writeFile(path.join(root, "assets", "small.bin"), Buffer.from([1, 2, 3]));
  await writeFile(path.join(root, "assets", "batch", "b.bin"), "second");
  await writeFile(path.join(root, "assets", "batch", "a.bin"), "first");
  const manifestPath = path.join(root, "manifest.json");
  await writeFile(manifestPath, JSON.stringify({
    statusDefinitions: ["planned", "draft", "review", "approved", "integrated"],
    assets: [
      { id: "Z-MISSING", status: "draft", deliverable: "assets/missing.png" },
      { id: "C-DIRECTORY", status: "draft", deliverable: "assets/batch/" },
      { id: "B-PLACEHOLDER", status: "planned", deliverable: "assets/small.bin", placeholder: true },
      { id: "A-READY", status: "approved", deliverable: "assets/small.bin", releaseAllowed: true },
    ],
  }));
  return { root, manifestPath };
}
afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("ASSET03 deterministic report", () => {
  it("sorts assets and files, hashes bytes, classifies state, and leaves sources intact", async () => {
    const { root, manifestPath } = await fixture();
    const sourceBefore = await readFile(path.join(root, "assets", "small.bin"));
    const first = await buildAssetReport({ manifestPath, repositoryRoot: root });
    const second = await buildAssetReport({ manifestPath, repositoryRoot: root });

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(first.assets.map((asset) => [asset.id, asset.category])).toEqual([
      ["A-READY", "ready"],
      ["B-PLACEHOLDER", "placeholder"],
      ["C-DIRECTORY", "draft"],
      ["Z-MISSING", "missing"],
    ]);
    expect(first.assets[0]?.files).toEqual([{
      path: "assets/small.bin",
      bytes: 3,
      sha256: createHash("sha256").update(Buffer.from([1, 2, 3])).digest("hex"),
    }]);
    expect(first.assets[2]?.files.map((file) => file.path)).toEqual(["assets/batch/a.bin", "assets/batch/b.bin"]);
    expect(first.summary).toMatchObject({ total: 4, ready: 1, draft: 1, missing: 1, placeholder: 1, invalid: 0, bytes: 17 });
    expect(await readFile(path.join(root, "assets", "small.bin"))).toEqual(sourceBefore);
  });

  it("writes only an explicit in-repository output and refuses source overwrite", async () => {
    const { root, manifestPath } = await fixture();
    const outputPath = path.join(root, "build", "asset-report.json");
    const first = await writeAssetReport({ manifestPath, repositoryRoot: root, outputPath });
    const firstContents = await readFile(outputPath, "utf8");
    const second = await writeAssetReport({ manifestPath, repositoryRoot: root, outputPath });
    expect(second).toStrictEqual(first);
    expect(await readFile(outputPath, "utf8")).toBe(firstContents);
    await expect(writeAssetReport({ manifestPath, repositoryRoot: root, outputPath: path.join(root, "assets", "small.bin") }))
      .rejects.toThrow(/source file/i);
    await expect(writeAssetReport({ manifestPath, repositoryRoot: root, outputPath: path.join(root, "..", "escape.json") }))
      .rejects.toThrow(/inside repository/i);
    expect(await readFile(path.join(root, "assets", "small.bin"))).toEqual(Buffer.from([1, 2, 3]));
  });
});
