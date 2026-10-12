import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const load = (locale: string, file: string): Record<string, string> => JSON.parse(readFileSync(`locales/${locale}/${file}`, "utf8"));
const sharedSource = readdirSync("src/ui/shared")
  .filter((name) => /\.(tsx?|ts)$/.test(name))
  .map((name) => readFileSync(`src/ui/shared/${name}`, "utf8"))
  .join("\n");
const used = [...new Set([...sharedSource.matchAll(/["'`]((?:hud|dialogue)\.[a-z_.]+)["'`]/g)].map((match) => match[1]!))];

describe("shared UI localization", () => {
  it("finds the keys the shared components use", () => {
    expect(used.length).toBeGreaterThanOrEqual(7);
  });
  for (const locale of ["ja", "en"]) {
    it(`${locale} defines every hud/dialogue key used by src/ui/shared`, () => {
      const dict = { ...load(locale, "ui.json"), ...load(locale, "shared-ui.json") };
      for (const key of used) expect(dict[key], `${locale}:${key}`).toBeTruthy();
    });
  }
  it("keeps ja and en key sets identical and English free of Japanese text", () => {
    const ja = load("ja", "shared-ui.json");
    const en = load("en", "shared-ui.json");
    expect(Object.keys(en).sort()).toEqual(Object.keys(ja).sort());
    for (const value of Object.values(en)) expect(value).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
  });
});
