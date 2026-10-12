export interface OccupiedBitmapMask {
  width: number;
  height: number;
  /** Top-to-bottom rows; `1` means the source alpha occupies that normalized cell. */
  rows: string[];
}

export interface AlphaOccupancyOptions {
  threshold?: number;
  columns?: number;
  rows?: number;
}

/** Downsamples source alpha to a normalized occupancy grid using conservative max pooling. */
export function deriveAlphaOccupancyMask(
  alpha: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  options: AlphaOccupancyOptions = {},
): OccupiedBitmapMask {
  if (!Number.isSafeInteger(sourceWidth) || sourceWidth <= 0 || !Number.isSafeInteger(sourceHeight) || sourceHeight <= 0 ||
    sourceWidth * sourceHeight !== alpha.length) throw new Error("invalid_alpha_mask_source");
  const threshold = options.threshold ?? 8;
  const width = options.columns ?? 32;
  const height = options.rows ?? 32;
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 255 ||
    !Number.isSafeInteger(width) || width <= 0 || width > sourceWidth ||
    !Number.isSafeInteger(height) || height <= 0 || height > sourceHeight) throw new Error("invalid_alpha_mask_options");

  const rows: string[] = [];
  for (let targetY = 0; targetY < height; targetY += 1) {
    const yStart = Math.floor(targetY * sourceHeight / height);
    const yEnd = Math.ceil((targetY + 1) * sourceHeight / height);
    let row = "";
    for (let targetX = 0; targetX < width; targetX += 1) {
      const xStart = Math.floor(targetX * sourceWidth / width);
      const xEnd = Math.ceil((targetX + 1) * sourceWidth / width);
      let occupied = false;
      for (let y = yStart; y < yEnd && !occupied; y += 1) {
        for (let x = xStart; x < xEnd; x += 1) {
          if (alpha[y * sourceWidth + x]! > threshold) {
            occupied = true;
            break;
          }
        }
      }
      row += occupied ? "1" : "0";
    }
    rows.push(row);
  }
  return { width, height, rows };
}

export function validateOccupiedBitmapMask(mask: unknown): OccupiedBitmapMask {
  if (!mask || typeof mask !== "object" || Array.isArray(mask)) throw new Error("invalid_occupied_bitmap_mask");
  const value = mask as Partial<OccupiedBitmapMask>;
  if (!Number.isSafeInteger(value.width) || (value.width ?? 0) <= 0 || !Number.isSafeInteger(value.height) || (value.height ?? 0) <= 0 ||
    !Array.isArray(value.rows) || value.rows.length !== value.height || value.rows.some((row) => typeof row !== "string" || row.length !== value.width || /[^01]/.test(row))) {
    throw new Error("invalid_occupied_bitmap_mask");
  }
  if (!value.rows.some((row) => row.includes("1"))) throw new Error("empty_occupied_bitmap_mask");
  return { width: value.width!, height: value.height!, rows: [...value.rows] };
}
