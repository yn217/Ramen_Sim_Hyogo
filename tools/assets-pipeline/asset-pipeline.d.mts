export interface PngHeader {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  hasAlpha: boolean;
  hasTransparencyChunk: boolean;
  interlace: number;
}

export interface DeclaredFormat {
  width: number | null;
  height: number | null;
  alpha: "required" | "forbidden" | null;
}

export interface AssetFileInspection {
  path: string;
  sha256: string;
  bytes: number;
  audio?: {
    status: "inspected" | "unsupported" | "invalid";
    container: "ogg";
    codec: string;
    channelCount: number | null;
    sampleRateHz: number | null;
    durationSeconds: number | null;
    issue?: string;
  };
  header?: PngHeader;
  error?: string;
  alpha?: { transparentRatio: number; opaqueRatio: number };
  mask?: unknown;
}

export interface PipelineFinding {
  id: string | null;
  path: string | null;
  severity: "error" | "warning" | "info";
  code: string;
  detail: string;
}

export interface PipelineResult {
  schemaVersion: 1;
  manifest: string;
  ok: boolean;
  summary: {
    total: number;
    missing: number;
    draft: number;
    ready: number;
    invalid: number;
    placeholder: number;
    bytes: number;
    errors: number;
    warnings: number;
    releaseEligible: number;
  };
  packaging: { status: "not_implemented"; reason: string };
  findings: PipelineFinding[];
  assets: Array<Record<string, unknown>>;
}

export interface AlphaDecoderPort {
  (input: Uint8Array): { width: number; height: number; alpha: Uint8Array };
}

export function readPngHeader(input: Uint8Array): PngHeader;
export function parseDeclaredFormat(format: unknown): DeclaredFormat | null;
export function inspectAssetFiles(input: {
  id: string | null;
  deliverable: string | null | undefined;
  declaredFormat: DeclaredFormat | null;
  files: AssetFileInspection[];
}): PipelineFinding[];
export function inspectCompositeTuples(assets: unknown): PipelineFinding[];
export function inspectDeclaredIntegrity(input: { id: string | null; declared: unknown; files: AssetFileInspection[] }): PipelineFinding[];
export function parsePipelineArgs(args: string[]): { manifestPath: string; outputDirectory: string | null; includeAlphaStats: boolean; repositoryRoot?: string };
export function runAssetPipeline(options: {
  manifestPath: string;
  repositoryRoot: string;
  decodeAlpha?: AlphaDecoderPort;
  deriveMask?: ((alpha: Uint8Array, width: number, height: number) => unknown) | null;
  includeAlphaStats?: boolean;
}): Promise<PipelineResult>;
export function renderPipelineMarkdown(result: PipelineResult): string;

export const AssetTool: {
  runAssetPipeline: typeof runAssetPipeline;
  readPngHeader: typeof readPngHeader;
  parseDeclaredFormat: typeof parseDeclaredFormat;
  inspectAssetFiles: typeof inspectAssetFiles;
  inspectCompositeTuples: typeof inspectCompositeTuples;
  inspectDeclaredIntegrity: typeof inspectDeclaredIntegrity;
  parsePipelineArgs: typeof parsePipelineArgs;
  renderPipelineMarkdown: typeof renderPipelineMarkdown;
};
