export interface CookingAssetLinkFinding {
  severity: "error" | "warning";
  code: string;
  id: string | null;
  file: string | null;
  details: string;
}

export interface CookingAssetLinkReport {
  ok: boolean;
  summary: { errors: number; warnings: number };
  findings: CookingAssetLinkFinding[];
}

export function validateCookingAssetLinks(input: {
  root: string;
  assets: unknown;
  ingredients: unknown;
  techniques: unknown;
  components: unknown;
  footprints: unknown;
  vessels: unknown;
  regions: unknown;
  mapSvg: string;
}): Promise<CookingAssetLinkReport>;
