import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const readJson = async (relativePath) => JSON.parse(await readFile(path.join(root, relativePath), "utf8"));

export function validateEventArtPlans({ plans, events, assets }) {
  const issues = [];
  const eventIds = new Set(events.map((event) => event.id));
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  const sceneIds = new Set();

  if (!Array.isArray(plans)) return ["plans must be an array"];
  for (const [index, plan] of plans.entries()) {
    const base = `plans[${index}]`;
    if (!eventIds.has(plan.eventId)) issues.push(`${base}.eventId references unknown story event ${String(plan.eventId)}`);
    if (typeof plan.sceneId !== "string" || !plan.sceneId.trim() || sceneIds.has(plan.sceneId)) {
      issues.push(`${base}.sceneId must be non-empty and unique`);
    } else sceneIds.add(plan.sceneId);
    const expectedPromptSource = `data/assets/event-art-plans.prototype.json#${plan.sceneId}`;
    if (plan.promptSource !== expectedPromptSource) issues.push(`${base}.promptSource must identify the canonical plan entry ${expectedPromptSource}`);
    if (typeof plan.promptRevision !== "string" || !plan.promptRevision.trim()) issues.push(`${base}.promptRevision is required`);
    if (plan.assetId !== null) {
      const asset = assetById.get(plan.assetId);
      if (!asset) issues.push(`${base}.assetId references unknown manifest asset ${String(plan.assetId)}`);
      else if (asset.group !== "events") issues.push(`${base}.assetId ${asset.id} is not an event illustration`);
      else if (asset.storyEventId !== plan.eventId || asset.sceneId !== plan.sceneId) {
        issues.push(`${base}.assetId ${asset.id} is not explicitly registered for ${plan.eventId}/${plan.sceneId}`);
      }
    }
    for (const field of ["before", "exactMoment", "cause", "action", "reaction", "after"]) {
      if (typeof plan.narrative?.[field] !== "string" || !plan.narrative[field].trim()) issues.push(`${base}.narrative.${field} is required`);
    }
    for (const field of ["foreground", "midground", "background", "dialogueSafeRegion"]) {
      if (typeof plan.composition?.[field] !== "string" || !plan.composition[field].trim()) issues.push(`${base}.composition.${field} is required`);
    }
    if (typeof plan.productionPrompt !== "string" || !plan.productionPrompt.trim()) issues.push(`${base}.productionPrompt is required`);
    if (plan.rightsStatus !== "approved" && plan.approval === "approved") issues.push(`${base} cannot be approved while rightsStatus is ${String(plan.rightsStatus)}`);
    if (plan.approval === "approved" && (!plan.assetId || !plan.outputPath || !/^[a-f0-9]{64}$/i.test(plan.imageSha256 ?? ""))) {
      issues.push(`${base} cannot be approved without an explicit assetId, outputPath, and SHA-256`);
    }
  }
  return issues;
}

export function buildEventArtPlanPacket(plan, generationBackend = null) {
  const prompt = plan.productionPrompt.trim();
  const promptSha256 = createHash("sha256").update(prompt, "utf8").digest("hex");
  const promptSourceSha256 = createHash("sha256").update(JSON.stringify({
    eventId: plan.eventId,
    sceneId: plan.sceneId,
    promptRevision: plan.promptRevision,
    productionPrompt: plan.productionPrompt,
  }), "utf8").digest("hex");
  const blockers = [];
  if (!plan.assetId) blockers.push("no approved assetId is explicitly linked to this scene");
  if (plan.rightsStatus !== "approved") blockers.push("character/reference rights are not approved");
  if (plan.approval !== "approved") blockers.push("scene and prompt have not been approved");
  if (!generationBackend) blockers.push("no image generation backend is configured");
  return {
    schemaVersion: 1,
    eventId: plan.eventId,
    sceneId: plan.sceneId,
    assetId: plan.assetId,
    promptRevision: plan.promptRevision,
    promptSource: plan.promptSource,
    promptSourceSha256,
    prompt,
    promptSha256,
    generator: plan.generator,
    model: plan.model,
    seed: plan.seed,
    generationAllowed: blockers.length === 0,
    blockers,
  };
}

export async function loadEventArtPlanData() {
  const [catalog, story, manifest] = await Promise.all([
    readJson("data/assets/event-art-plans.prototype.json"),
    readJson("data/events/story-events.json"),
    readJson("data/assets/asset-manifest.json"),
  ]);
  return { plans: catalog.plans, events: story.events, assets: manifest.assets, generationBackend: catalog.generationBackend ?? null };
}

async function main(argv) {
  const sceneIndex = argv.indexOf("--scene");
  if (argv.includes("--list")) {
    const { plans } = await loadEventArtPlanData();
    for (const plan of plans) console.log(`${plan.eventId}\t${plan.sceneId}\t${plan.approval}`);
    return;
  }
  if (sceneIndex < 0 || !argv[sceneIndex + 1]) throw new Error("usage: node tools/assets-pipeline/event-art-plan.mjs --list | --scene <sceneId>");
  const data = await loadEventArtPlanData();
  const issues = validateEventArtPlans(data);
  if (issues.length) throw new Error(`invalid event art plan:\n- ${issues.join("\n- ")}`);
  const plan = data.plans.find((candidate) => candidate.sceneId === argv[sceneIndex + 1]);
  if (!plan) throw new Error(`unknown sceneId: ${argv[sceneIndex + 1]}`);
  const packet = buildEventArtPlanPacket(plan, data.generationBackend);
  const outputIndex = argv.indexOf("--out");
  if (outputIndex >= 0) {
    const outputArg = argv[outputIndex + 1];
    if (!outputArg || path.isAbsolute(outputArg)) throw new Error("--out must be a repository-relative path");
    const outputPath = path.resolve(root, outputArg);
    if (!outputPath.startsWith(`${root}${path.sep}`)) throw new Error("--out must stay inside the repository");
    await writeFile(outputPath, `${JSON.stringify(packet, null, 2)}\n`, { flag: "wx" });
    console.log(`Wrote event art plan packet: ${path.relative(root, outputPath)}`);
    return;
  }
  console.log(JSON.stringify(packet, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
