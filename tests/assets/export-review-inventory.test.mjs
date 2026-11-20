import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { exportReviewInventory } from "../../tools/assets/export-review-inventory.mjs";

const execFileAsync = promisify(execFile);
const temporaryRoots = [];
after(async () => Promise.all(temporaryRoots.map((root) => rm(root, { recursive: true, force: true }))));

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "review-inventory-"));
  temporaryRoots.push(root);
  await mkdir(path.join(root, "assets/test"), { recursive: true });
  await mkdir(path.join(root, "data"));
  await writeFile(path.join(root, "assets/test/a.png"), pngHeader());
  await writeFile(path.join(root, "data/asset-manifest.json"), JSON.stringify({ schemaVersion: 1, statusDefinitions: ["draft"], assets: [{ id: "TST001", group: "tableware", status: "draft", deliverable: "assets/test/", runtimeUse: true, vesselId: "vessel.test", surfaceRegion: "main" }] }));
  await execFileAsync("git", ["init", "-q", root]);
  await execFileAsync("git", ["-C", root, "config", "user.email", "test@example.invalid"]);
  await execFileAsync("git", ["-C", root, "config", "user.name", "Inventory Test"]);
  await execFileAsync("git", ["-C", root, "add", "."]);
  await execFileAsync("git", ["-C", root, "commit", "-qm", "fixture"]);
  const { stdout } = await execFileAsync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" });
  return { repositoryRoot: root, sourceCommit: stdout.trim(), manifestPath: path.join(root, "data/asset-manifest.json") };
}

function pngHeader() {
  const bytes = Buffer.alloc(26);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  bytes.write("IHDR", 12, "ascii");
  bytes.writeUInt32BE(24, 16);
  bytes.writeUInt32BE(32, 20);
  bytes[24] = 8;
  bytes[25] = 6;
  return bytes;
}

describe("pinned asset review inventory export", () => {
  it("exports a tracked snapshot and preserves unknown review states", async () => {
    const source = await fixture();
    const csv = await exportReviewInventory(source);
    assert.match(csv, /"TST001","tableware","draft","draft","assets\/test\/","1","26"/);
    assert.match(csv, /"NOT_INSPECTED","NOT_INSPECTED","NOT_INSPECTED","NOT_INSPECTED","NOT_INSPECTED","NOT_INSPECTED","UNKNOWN","NOT_RECORDED"/);
    assert.ok(csv.includes(source.sourceCommit));
    assert.ok(!csv.includes("PASS"));
  });

  it("rejects an untracked file added under a tracked deliverable directory", async () => {
    const source = await fixture();
    await writeFile(path.join(source.repositoryRoot, "assets/test/local-candidate.png"), pngHeader());
    await assert.rejects(exportReviewInventory(source), /differs from tracked files/);
  });

  it("rejects modified tracked assets instead of mixing local bytes into the pinned snapshot", async () => {
    const source = await fixture();
    await writeFile(path.join(source.repositoryRoot, "assets/test/a.png"), Buffer.from("changed"));
    await assert.rejects(exportReviewInventory(source), /differs from source commit/);
  });
});
