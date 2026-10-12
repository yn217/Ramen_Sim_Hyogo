export interface AssetAuditEntry {
  index: number;
  id: string | null;
  declaredStatus: string | null;
  statusValid: boolean;
  physical: { path: string | null; kind: "file" | "directory"; exists: boolean; files: string[] };
  releaseEligible: boolean;
  declaredReleaseAllowed: boolean | null;
  declaredLicenseStatus: unknown;
  releaseBlockers: string[];
  issues: string[];
}

export interface AssetAuditReport {
  manifest: string;
  repositoryRoot: string;
  total: number;
  findings: Array<{ index: number; id: string | null; code: string }>;
  assets: AssetAuditEntry[];
}

export function auditManifest(options: { manifestPath: string; repositoryRoot: string }): Promise<AssetAuditReport>;
