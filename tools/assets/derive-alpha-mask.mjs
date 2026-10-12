#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deriveAlphaOccupancyMask } from "../../dist/src/systems/plating/geometry/alpha-occupancy-mask.js";
import { decodeRgbaPngAlpha } from "./png-alpha.mjs";

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (!["--input", "--columns", "--rows", "--threshold"].includes(key) || !args[index + 1]) throw new Error(`unknown_or_incomplete_argument:${key}`);
    const value = args[++index];
    if (key === "--input") options.input = value;
    else {
      const number = Number(value);
      if (!Number.isSafeInteger(number)) throw new Error(`invalid_numeric_argument:${key}`);
      options[key.slice(2)] = number;
    }
  }
  if (!options.input) throw new Error("usage: npm run assets:mask -- --input <rgba.png> [--columns N] [--rows N] [--threshold N]");
  return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const { width, height, alpha } = decodeRgbaPngAlpha(await readFile(options.input));
    const mask = deriveAlphaOccupancyMask(alpha, width, height, options);
    process.stdout.write(`${JSON.stringify({ source: path.basename(options.input), sourceWidth: width, sourceHeight: height, mask }, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
