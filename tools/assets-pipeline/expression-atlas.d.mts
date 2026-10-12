export interface RgbaFrame {
  index: number;
  width: number;
  height: number;
  rgba: Uint8Array;
  path?: string;
  sha256?: string;
}

export interface AtlasRect {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExpressionAtlasMetadata {
  schemaVersion: 1;
  id: string;
  status: "generated_unreviewed";
  frameCount: number;
  frameRate: number | null;
  playback: "loop" | "play_once" | null;
  durationSeconds: number | null;
  defaultHold: string | null;
  master: { width: number; height: number; frameWidth: number; frameHeight: number; gutter: number; frames: AtlasRect[] };
  runtime: { width: number; height: number; frameWidth: number; frameHeight: number; gutter: number; frames: AtlasRect[] };
  reducedMotion: { frameIndex: number; selection: string; width: number; height: number };
  outputs: Record<string, { file: string; sha256: string }>;
  sources: Array<{ index: number; path: string | null; sha256: string | null }>;
}

export function encodeRgbaPng(image: { width: number; height: number; rgba: Uint8Array }): Buffer;
export function resizeRgbaPremultiplied(image: { width: number; height: number; rgba: Uint8Array }, targetWidth: number, targetHeight: number): { width: number; height: number; rgba: Uint8Array };
export function buildExpressionAtlas(options: {
  id: string;
  frames: RgbaFrame[];
  runtimeWidth?: number;
  runtimeHeight?: number;
  frameRate?: number | null;
  playback?: "loop" | "play_once" | null;
  durationSeconds?: number | null;
  defaultHold?: string | null;
  columns?: number;
  gutter?: number;
}): { metadata: ExpressionAtlasMetadata; outputs: Record<string, Buffer> };
export function buildExpressionAtlasesFromManifest(options: {
  root: string;
  effects?: string;
  assets?: string;
  outDir?: string;
  effectId?: string;
}): Promise<string[]>;
