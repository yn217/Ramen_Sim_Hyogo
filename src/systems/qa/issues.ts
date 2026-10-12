/** Shared issue shape for QA lint passes. Pure data; no rendering or engine types. */
export type QaSeverity = "error" | "warning";

export interface QaIssue {
  severity: QaSeverity;
  code: string;
  path: string;
  message: string;
}

export const qaError = (code: string, path: string, message: string): QaIssue => ({ severity: "error", code, path, message });
export const qaWarning = (code: string, path: string, message: string): QaIssue => ({ severity: "warning", code, path, message });

export function countSeverities(issues: readonly QaIssue[]): { errors: number; warnings: number } {
  return {
    errors: issues.filter((issue) => issue.severity === "error").length,
    warnings: issues.filter((issue) => issue.severity === "warning").length,
  };
}
