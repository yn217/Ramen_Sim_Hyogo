export interface ExpressionEffectManifest {
  schemaVersion?: unknown;
  manifestType?: unknown;
  statusDefinitions?: unknown[];
  defaultProduction?: { masterFrame?: unknown };
  assets?: Array<Record<string, any>>;
}
export interface CanonicalAssetManifest { assets?: Array<Record<string, any>> }
export interface ExpressionEffectReport {
  total: number;
  findings: Array<{ assetIndex: number; assetId: string | null; code: string; details?: unknown }>;
  assets: Array<{ assetIndex: number; id: string | null; declaredStatus: unknown; expectedFrames: string[]; physicalFramesChecked: number; issues: string[] }>;
}
export function validateExpressionEffects(options: {
  effectManifest: ExpressionEffectManifest;
  assetManifest: CanonicalAssetManifest;
  repositoryRoot?: string;
}): Promise<ExpressionEffectReport>;
