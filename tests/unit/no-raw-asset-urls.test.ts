import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A literal "/assets/..." in TS/TSX is served by the Vite dev server only; the production build neither bundles nor copies it, so the
 * image 404s (this hid Koharu's portrait on the title and kitchen screens). Assets must come from import.meta.glob / new URL(..., import.meta.url).
 * CSS url("/assets/...") is fine: Vite resolves it against the project root and bundles it.
 */
const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : /\.tsx?$/.test(name) ? [path] : [];
});

describe("production-safe asset URLs", () => {
  it("has no literal /assets/ URL in application source", () => {
    const offenders = walk("src").filter((file) => /["'`]\/assets\//.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
