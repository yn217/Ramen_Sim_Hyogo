import { deflateSync } from "node:zlib";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  return value >>> 0;
});
function crc32(bytes: Buffer) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}
function makePng(rows: number[][], filters: number[], interlace = 0) {
  const height = rows.length;
  const width = rows[0]!.length / 4;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[12] = interlace;
  const raw: number[] = [];
  for (let y = 0; y < height; y += 1) {
    const filter = filters[y]!;
    raw.push(filter);
    for (let x = 0; x < rows[y]!.length; x += 1) {
      const left = x >= 4 ? rows[y]![x - 4]! : 0;
      const above = y > 0 ? rows[y - 1]![x]! : 0;
      const upperLeft = y > 0 && x >= 4 ? rows[y - 1]![x - 4]! : 0;
      const estimate = left + above - upperLeft;
      const dl = Math.abs(estimate - left); const da = Math.abs(estimate - above); const dc = Math.abs(estimate - upperLeft);
      const paeth = dl <= da && dl <= dc ? left : da <= dc ? above : upperLeft;
      const predictor = filter === 1 ? left : filter === 2 ? above : filter === 3 ? Math.floor((left + above) / 2) : filter === 4 ? paeth : 0;
      raw.push((rows[y]![x]! - predictor) & 0xff);
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.from(raw))), chunk("IEND", Buffer.alloc(0)),
  ]);
}

it("extracts alpha from RGBA pixels across all PNG scanline filters", () => {
  const rgbaRows = Array.from({ length: 5 }, (_, y) => Array.from({ length: 3 }, (_, x) => [x * 40, y * 30, 200, (y * 3 + x) * 17]).flat());
  const decoded = decodeRgbaPngAlpha(makePng(rgbaRows, [0, 1, 2, 3, 4]));
  expect(decoded).toMatchObject({ width: 3, height: 5 });
  expect([...decoded.alpha]).toEqual(rgbaRows.flatMap((row) => row.filter((_value, index) => index % 4 === 3)));
});

it("rejects invalid CRCs, interlacing and non-RGBA PNGs", () => {
  const rows = [[1, 2, 3, 255]];
  const valid = makePng(rows, [0]);
  const corrupt = Buffer.from(valid); corrupt[corrupt.length - 5] = corrupt[corrupt.length - 5]! ^ 1;
  expect(() => decodeRgbaPngAlpha(corrupt)).toThrow("invalid_png_crc");
  expect(() => decodeRgbaPngAlpha(makePng(rows, [0], 1))).toThrow("unsupported_png_format");
  const indexed = Buffer.from(valid); indexed[25] = 3;
  const ihdrData = indexed.subarray(16, 29);
  indexed.writeUInt32BE(crc32(Buffer.concat([Buffer.from("IHDR"), ihdrData])), 29);
  expect(() => decodeRgbaPngAlpha(indexed)).toThrow("unsupported_png_format");
});
