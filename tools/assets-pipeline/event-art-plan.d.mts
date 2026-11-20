export interface EventArtPlan {
  eventId: string;
  sceneId: string;
  assetId: string | null;
  promptRevision: string;
  promptSource: string;
  productionPrompt: string;
  generator: string | null;
  model: string | null;
  seed: number | string | null;
  rightsStatus: string;
  approval: string;
  outputPath: string | null;
  imageSha256: string | null;
  narrative: Record<string, unknown>;
  composition: Record<string, unknown>;
  [key: string]: unknown;
}

export interface EventArtPlanData {
  plans: EventArtPlan[];
  events: Array<{ id: string }>;
  assets: Array<{ id: string; group: string; storyEventId?: string; sceneId?: string }>;
  generationBackend?: string | null;
}

export function validateEventArtPlans(data: EventArtPlanData): string[];
export function buildEventArtPlanPacket(plan: EventArtPlan, generationBackend?: string | null): {
  schemaVersion: number;
  eventId: string;
  sceneId: string;
  assetId: string | null;
  promptRevision: string;
  promptSource: string;
  promptSourceSha256: string;
  prompt: string;
  promptSha256: string;
  generator: string | null;
  model: string | null;
  seed: number | string | null;
  generationAllowed: boolean;
  blockers: string[];
};

export function loadEventArtPlanData(): Promise<EventArtPlanData>;
