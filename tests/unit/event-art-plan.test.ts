import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEventArtPlanPacket, validateEventArtPlans } from "../../tools/assets-pipeline/event-art-plan.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const load = async (relativePath: string) => JSON.parse(await readFile(path.join(root, relativePath), "utf8"));

describe("event art plan preparation", () => {
  it("creates scene-specific packets without guessing an EV asset from the story ID", async () => {
    const plans = await load("data/assets/event-art-plans.prototype.json");
    const story = await load("data/events/story-events.json");
    const manifest = await load("data/assets/asset-manifest.json");
    expect(validateEventArtPlans({ plans: plans.plans, events: story.events, assets: manifest.assets })).toEqual([]);

    for (const sceneId of ["PRO002_peak", "AW002_peak"]) {
      const plan = plans.plans.find((item: { sceneId: string }) => item.sceneId === sceneId);
      const packet = buildEventArtPlanPacket(plan);
      expect(packet.eventId).toBe(plan.eventId);
      expect(packet.assetId).toBeNull();
      expect(packet.promptSource).toBe(`data/assets/event-art-plans.prototype.json#${sceneId}`);
      expect(packet.promptSourceSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(packet.promptSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(packet.promptSha256).not.toBe(packet.promptSourceSha256);
      expect(packet.generationAllowed).toBe(false);
      expect(packet.blockers).toContain("no approved assetId is explicitly linked to this scene");
      expect(packet.blockers).toContain("character/reference rights are not approved");
      expect(packet.blockers).toContain("no image generation backend is configured");
    }
    expect(plans.plans.find((item: { eventId: string }) => item.eventId === "AW002").assetId).not.toBe("EV003");
  });

  it("rejects invalid event references and empty narrative beats", async () => {
    const plans = await load("data/assets/event-art-plans.prototype.json");
    const story = await load("data/events/story-events.json");
    const manifest = await load("data/assets/asset-manifest.json");
    const broken = structuredClone(plans.plans);
    broken[0].eventId = "EV003";
    broken[1].narrative.cause = " ";
    expect(validateEventArtPlans({ plans: broken, events: story.events, assets: manifest.assets })).toEqual(expect.arrayContaining([
      expect.stringContaining("unknown story event EV003"),
      expect.stringContaining("narrative.cause is required"),
    ]));
  });

  it("rejects stale prompt-source pointers and fingerprints the exact revisioned prompt source", async () => {
    const plans = await load("data/assets/event-art-plans.prototype.json");
    const story = await load("data/events/story-events.json");
    const manifest = await load("data/assets/asset-manifest.json");
    const broken = structuredClone(plans.plans);
    broken[0].promptSource = "docs/assets/prompts/events.md#EV003";
    expect(validateEventArtPlans({ plans: broken, events: story.events, assets: manifest.assets })).toEqual(expect.arrayContaining([
      expect.stringContaining("promptSource must identify the canonical plan entry data/assets/event-art-plans.prototype.json#PRO002_peak"),
    ]));

    const [plan] = plans.plans;
    const packet = buildEventArtPlanPacket(plan);
    const changed = buildEventArtPlanPacket({ ...plan, productionPrompt: `${plan.productionPrompt} Revised.` });
    const nextRevision = buildEventArtPlanPacket({ ...plan, promptRevision: "candidate-02" });
    expect(changed.promptSha256).not.toBe(packet.promptSha256);
    expect(changed.promptSourceSha256).not.toBe(packet.promptSourceSha256);
    expect(nextRevision.promptSha256).toBe(packet.promptSha256);
    expect(nextRevision.promptSourceSha256).not.toBe(packet.promptSourceSha256);
  });

  it("does not approve assets without rights, an explicit asset mapping, and output evidence", async () => {
    const plans = await load("data/assets/event-art-plans.prototype.json");
    const story = await load("data/events/story-events.json");
    const manifest = await load("data/assets/asset-manifest.json");
    const broken = structuredClone(plans.plans);
    broken[0].approval = "approved";
    expect(validateEventArtPlans({ plans: broken, events: story.events, assets: manifest.assets })).toEqual(expect.arrayContaining([
      expect.stringContaining("cannot be approved while rightsStatus is pending"),
      expect.stringContaining("cannot be approved without an explicit assetId"),
    ]));
  });

  it("rejects an event asset ID that has no explicit event-and-scene contract", async () => {
    const plans = await load("data/assets/event-art-plans.prototype.json");
    const story = await load("data/events/story-events.json");
    const manifest = await load("data/assets/asset-manifest.json");
    const broken = structuredClone(plans.plans);
    broken[1].assetId = "EV003";
    expect(validateEventArtPlans({ plans: broken, events: story.events, assets: manifest.assets })).toEqual(expect.arrayContaining([
      expect.stringContaining("EV003 is not explicitly registered for AW002/AW002_peak"),
    ]));
  });
});
