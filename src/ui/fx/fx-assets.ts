/**
 * Bundled URLs for the effect art already in the repository (production builds hash file names, so never use literal /assets paths).
 *  - EFX001..EFX024: Koharu expression marks, one 512x512 frame each (はてな, びっくり, ひらめき, 汗, しょんぼり, 涙, 怒り, きらきら,
 *    ハート, もやもや, 青ざめ, めまい, Zzz, 音符, 花びら, 火花, 食欲きらめき, 王冠, 玉ねぎ, タコ, 湯気＋感嘆, 失敗バツ, 成功マル).
 *  - FX002..FX008: horizontal sprite strips of 512x512 frames (FX006 is a 3x4 sheet).
 */
const efxFiles = import.meta.glob("../../../assets/effects/expression/efx0*/efx0*-frame-01.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const fxFiles = import.meta.glob("../../../assets/effects/fx00*/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export type EfxId = `EFX0${string}`;
export function efxUrl(id: string): string | undefined {
  const lower = id.toLowerCase();
  return efxFiles[`../../../assets/effects/expression/${lower}/${lower}-frame-01.png`];
}

export interface FxStrip { url: string; frames: number; columns: number; rows: number }
const STRIPS: Record<string, { file: string; frames: number; columns: number; rows: number }> = {
  FX002: { file: "fx002/fx002-broth-ripple-strip.png", frames: 4, columns: 4, rows: 1 },
  FX003: { file: "fx003/fx003-ingredient-highlight-strip.png", frames: 8, columns: 8, rows: 1 },
  FX004: { file: "fx004/fx004-success-sparkle-strip.png", frames: 8, columns: 8, rows: 1 },
  FX005: { file: "fx005/fx005-disappointed-puff-strip.png", frames: 8, columns: 8, rows: 1 },
  FX006: { file: "fx006/fx006-region-unlock-sheet.png", frames: 12, columns: 3, rows: 4 },
  FX007: { file: "fx007/fx007-petals-strip.png", frames: 8, columns: 8, rows: 1 },
  FX008: { file: "fx008/fx008-click-selection-strip.png", frames: 8, columns: 8, rows: 1 },
};
export function fxStrip(id: keyof typeof STRIPS | string): FxStrip | undefined {
  const entry = STRIPS[id];
  const url = entry ? fxFiles[`../../../assets/effects/${entry.file}`] : undefined;
  return entry && url ? { url, frames: entry.frames, columns: entry.columns, rows: entry.rows } : undefined;
}
