import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const releaseStatuses = new Set(["approved", "integrated"]);

export function isAudioReleaseEligible(asset) {
  return asset.group === "audio" && releaseStatuses.has(asset.status) && asset.releaseAllowed === true && asset.licenseStatus === "approved" && asset.placeholder !== true;
}

export function audioReleasePlugin(repositoryRoot = process.cwd()) {
  const root = path.resolve(repositoryRoot);
  return {
    name: "ramen-sim-approved-audio-assets",
    async generateBundle() {
      const manifestPath = path.join(root, "data", "assets", "asset-manifest.json");
      const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
      for (const asset of manifest.assets ?? []) {
        if (!isAudioReleaseEligible(asset)) continue;
        const relativePath = typeof asset.deliverable === "string" ? asset.deliverable.replaceAll("\\", "/") : "";
        if (!relativePath || path.posix.isAbsolute(relativePath) || relativePath.split("/").includes("..")) {
          this.error(`Unsafe audio asset path for ${asset.id}`);
        }
        const sourcePath = path.resolve(root, relativePath);
        if (!sourcePath.startsWith(`${root}${path.sep}`)) this.error(`Audio asset escapes repository: ${asset.id}`);
        let source;
        try {
          const fileStat = await stat(sourcePath);
          if (!fileStat.isFile()) this.error(`Audio asset is not a file: ${asset.id}`);
          source = await readFile(sourcePath);
        } catch (error) {
          this.error(`Approved audio asset is missing (${asset.id}): ${error instanceof Error ? error.message : "unknown error"}`);
        }
        this.emitFile({ type: "asset", fileName: relativePath, source });
      }
    },
  };
}
