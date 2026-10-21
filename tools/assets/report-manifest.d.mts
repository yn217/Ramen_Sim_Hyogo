export type AssetReportFile = {
  path: string;
  bytes: number;
  sha256: string;
  audio?: {
    status: "inspected" | "unsupported" | "invalid";
    container: "ogg";
    codec: string;
    channelCount: number | null;
    sampleRateHz: number | null;
    durationSeconds: number | null;
    issue?: string;
  };
};

export type AssetReportCategory = "missing" | "draft" | "ready" | "invalid" | "placeholder";

export type AssetReportEntry = {
  id: string | null;
  category: AssetReportCategory;
  declaredStatus: string | null;
  declaredLicenseStatus: string | null;
  declaredReleaseAllowed: boolean | null;
  deliverable: string | null;
  releaseEligible: boolean;
  releaseBlockers: string[];
  issues: string[];
  bytes: number;
  files: AssetReportFile[];
};

export type AssetReport = {
  schemaVersion: 1;
  manifest: string;
  summary: {
    total: number;
    missing: number;
    draft: number;
    ready: number;
    invalid: number;
    placeholder: number;
    bytes: number;
  };
  assets: AssetReportEntry[];
};

export function buildAssetReport(options: { manifestPath: string; repositoryRoot: string }): Promise<AssetReport>;
export function writeAssetReport(options: { manifestPath: string; repositoryRoot: string; outputPath: string }): Promise<AssetReport>;
