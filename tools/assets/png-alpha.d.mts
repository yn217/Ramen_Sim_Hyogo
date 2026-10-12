export interface DecodedRgbaPngAlpha {
  width: number;
  height: number;
  alpha: Uint8Array;
}

export interface DecodedRgbaPng {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export function decodeRgbaPngAlpha(input: Uint8Array): DecodedRgbaPngAlpha;
export function decodeRgbaPng(input: Uint8Array): DecodedRgbaPng;
