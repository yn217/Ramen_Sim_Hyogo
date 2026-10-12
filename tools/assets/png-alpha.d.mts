export interface DecodedRgbaPngAlpha {
  width: number;
  height: number;
  alpha: Uint8Array;
}

export function decodeRgbaPngAlpha(input: Uint8Array): DecodedRgbaPngAlpha;
