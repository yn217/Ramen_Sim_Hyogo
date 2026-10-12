export interface ReleaseCheck {
  id: string;
  title: string;
  status: "pass" | "fail" | "info";
  count: number;
  items: string[];
}

export interface ReleaseReport {
  schemaVersion: 1;
  verdict: "releasable" | "blocked";
  releasable: boolean;
  failingChecks: number;
  checks: ReleaseCheck[];
}

export interface LocalePair {
  file: string;
  ja: Record<string, string> | null;
  en: Record<string, string> | null;
}

export interface ReleaseInputs {
  manifest: unknown;
  audit: unknown;
  casting: unknown;
  existingPaths: string[];
  licenseNotices: Array<{ path: string; content: string | null }>;
  packageJson: unknown;
  locales: LocalePair[];
}

export const REPORT_SCHEMA_VERSION: 1;
export const RELEASE_ASSET_STATUSES: Set<string>;
export const REQUIRED_RELEASE_DOCUMENTS: string[];
export const LICENSE_NOTICE_CANDIDATES: string[];

export function flattenLocale(value: unknown, prefix?: string): Record<string, string>;
export function evaluateRelease(input: ReleaseInputs): ReleaseReport;
export function renderReleaseMarkdown(report: ReleaseReport): string;
export function collectReleaseInputs(options: {
  repositoryRoot: string;
  manifestPath: string;
  castingPath: string;
}): Promise<ReleaseInputs>;
export function writeReleaseReports(options: {
  repositoryRoot: string;
  outputDirectory: string;
  report: ReleaseReport;
}): Promise<string[]>;

export const BuildReleasePipeline: {
  evaluateRelease: typeof evaluateRelease;
  renderReleaseMarkdown: typeof renderReleaseMarkdown;
  collectReleaseInputs: typeof collectReleaseInputs;
  writeReleaseReports: typeof writeReleaseReports;
  flattenLocale: typeof flattenLocale;
};
