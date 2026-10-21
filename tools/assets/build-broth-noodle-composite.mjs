#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { decodeRgbaPng } from "./png-alpha.mjs";

const [sourcePath, noodlePath, maskPath, outputPath] = process.argv.slice(2);
if (!outputPath) throw new Error("usage: node build-broth-noodle-composite.mjs <paitan-base.png> <straight-noodle-reference.png> <liquid-mask.png> <output.png>");

const source = decodeRgbaPng(await readFile(sourcePath));
const noodles = decodeRgbaPng(await readFile(noodlePath));
const mask = decodeRgbaPng(await readFile(maskPath));
if (source.width !== noodles.width || source.height !== noodles.height || source.width !== mask.width || source.height !== mask.height) {
  throw new Error("composite_sources_must_have_identical_canvas_dimensions");
}

const output = Buffer.alloc(source.rgba.length);
for (let pixel = 0; pixel < source.width * source.height; pixel += 1) {
  const offset = pixel * 4;
  const boundaryAlpha = mask.rgba[offset + 3];
  const soupAlpha = source.rgba[offset + 3];
  const noodleAlpha = noodles.rgba[offset + 3];
  const soupWeight = soupAlpha / 255;
  const noodleWeight = noodleAlpha / 255;
  const combinedAlpha = Math.min(255, Math.round((soupWeight + noodleWeight - soupWeight * noodleWeight) * boundaryAlpha));
  if (combinedAlpha === 0) continue;
  for (let channel = 0; channel < 3; channel += 1) {
    const soupPremultiplied = source.rgba[offset + channel] * soupWeight * (1 - noodleWeight);
    const noodlePremultiplied = noodles.rgba[offset + channel] * noodleWeight;
    const mergedWeight = soupWeight + noodleWeight - soupWeight * noodleWeight;
    output[offset + channel] = Math.round((soupPremultiplied + noodlePremultiplied) / mergedWeight);
  }
  output[offset + 3] = combinedAlpha;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type, "ascii");
  const body = Buffer.concat([name, data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(source.width, 0);
header.writeUInt32BE(source.height, 4);
header[8] = 8;
header[9] = 6;
const scanlines = Buffer.alloc(source.height * (source.width * 4 + 1));
for (let y = 0; y < source.height; y += 1) output.copy(scanlines, y * (source.width * 4 + 1) + 1, y * source.width * 4, (y + 1) * source.width * 4);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(scanlines, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
await writeFile(outputPath, png);
process.stdout.write(JSON.stringify({ width: source.width, height: source.height, bytes: png.length, sha256: createHash("sha256").update(png).digest("hex") }) + "\n");
