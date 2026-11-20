import { inflateSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_PIXELS = 16 * 1024 * 1024;
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  return value >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function paeth(left, above, upperLeft) {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const cornerDistance = Math.abs(estimate - upperLeft);
  return leftDistance <= aboveDistance && leftDistance <= cornerDistance ? left : aboveDistance <= cornerDistance ? above : upperLeft;
}

/** Decode RGBA bytes from a non-interlaced, 8-bit RGBA PNG without changing the input. */
export function decodeRgbaPng(input) {
  const png = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (png.length < PNG_SIGNATURE.length || !png.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error("invalid_png_signature");

  let offset = 8;
  let header;
  let endedIdat = false;
  let sawIdat = false;
  let sawIend = false;
  let sawPalette = false;
  const compressed = [];
  while (offset < png.length) {
    if (png.length - offset < 12) throw new Error("truncated_png_chunk");
    const length = png.readUInt32BE(offset);
    const typeBytes = png.subarray(offset + 4, offset + 8);
    const type = typeBytes.toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const chunkEnd = dataEnd + 4;
    if (dataEnd < dataStart || chunkEnd > png.length) throw new Error("truncated_png_chunk");
    const chunkData = png.subarray(dataStart, dataEnd);
    if (crc32(png.subarray(offset + 4, dataEnd)) !== png.readUInt32BE(dataEnd)) throw new Error(`invalid_png_crc:${type}`);

    if (!header && type !== "IHDR") throw new Error("png_ihdr_must_be_first");
    if (type === "IHDR") {
      if (header || length !== 13) throw new Error("invalid_png_ihdr");
      header = {
        width: chunkData.readUInt32BE(0), height: chunkData.readUInt32BE(4), bitDepth: chunkData[8],
        colorType: chunkData[9], compression: chunkData[10], filter: chunkData[11], interlace: chunkData[12],
      };
      if (!header.width || !header.height || header.width * header.height > MAX_PIXELS) throw new Error("png_dimensions_out_of_range");
      if (header.bitDepth !== 8 || header.colorType !== 6 || header.compression !== 0 || header.filter !== 0 || header.interlace !== 0) {
        throw new Error("unsupported_png_format_expected_noninterlaced_8bit_rgba");
      }
    } else if (type === "IDAT") {
      if (endedIdat || !header) throw new Error("invalid_png_idat_order");
      sawIdat = true;
      compressed.push(chunkData);
    } else if (type === "PLTE") {
      if (sawIdat || sawPalette || length < 3 || length > 768 || length % 3 !== 0) throw new Error("invalid_png_palette");
      sawPalette = true;
    } else if (type === "IEND") {
      if (length !== 0 || !sawIdat) throw new Error("invalid_png_iend");
      sawIend = true;
      offset = chunkEnd;
      break;
    } else {
      if (sawIdat) endedIdat = true;
      if ((typeBytes[0] & 0x20) === 0) throw new Error(`unsupported_critical_png_chunk:${type}`);
    }
    if (sawIdat && type !== "IDAT") endedIdat = true;
    offset = chunkEnd;
  }
  if (!sawIend || offset !== png.length) throw new Error("invalid_png_end");

  const { width, height } = header;
  const rowBytes = width * 4;
  const expectedLength = height * (rowBytes + 1);
  let filtered;
  try {
    filtered = inflateSync(Buffer.concat(compressed), { maxOutputLength: expectedLength });
  } catch {
    throw new Error("invalid_png_image_data");
  }
  if (filtered.length !== expectedLength) throw new Error("invalid_png_scanline_length");

  const rgba = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y += 1) {
    const filter = filtered[y * (rowBytes + 1)];
    if (filter > 4) throw new Error("invalid_png_filter");
    const sourceStart = y * (rowBytes + 1) + 1;
    const rowStart = y * rowBytes;
    const previousStart = rowStart - rowBytes;
    for (let x = 0; x < rowBytes; x += 1) {
      const raw = filtered[sourceStart + x];
      const left = x >= 4 ? rgba[rowStart + x - 4] : 0;
      const above = y > 0 ? rgba[previousStart + x] : 0;
      const upperLeft = y > 0 && x >= 4 ? rgba[previousStart + x - 4] : 0;
      const predictor = filter === 1 ? left : filter === 2 ? above : filter === 3 ? Math.floor((left + above) / 2) : filter === 4 ? paeth(left, above, upperLeft) : 0;
      rgba[rowStart + x] = (raw + predictor) & 0xff;
    }
  }
  return { width, height, rgba };
}

/** Decode alpha bytes from a non-interlaced, 8-bit RGBA PNG without changing the input. */
export function decodeRgbaPngAlpha(input) {
  const decoded = decodeRgbaPng(input);
  const alpha = new Uint8Array(decoded.width * decoded.height);
  for (let pixel = 0; pixel < alpha.length; pixel += 1) alpha[pixel] = decoded.rgba[pixel * 4 + 3];
  return { width: decoded.width, height: decoded.height, alpha };
}
