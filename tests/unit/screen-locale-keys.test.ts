import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHOP_VIEW_MODEL_KEYS } from "../../src/ui/screens/shop-view-model.js";
import { DAY_RESULT_VIEW_MODEL_KEYS } from "../../src/ui/screens/day-result-view-model.js";

const load = (locale: string): Record<string, string> => JSON.parse(readFileSync(`locales/${locale}/shop.json`, "utf8"));
const screenSource = readFileSync("src/ui/screens/shop-screens.ts", "utf8");
const referenced = [...screenSource.matchAll(/["'`]((?:shop|result|screen)\.[A-Za-z_.]+)["'`]/g)].map((m) => m[1]!);

describe("shop/result screen localization", () => {
  for (const locale of ["ja", "en"]) {
    it(`${locale} defines every static key used by the screens`, () => {
      const dict = load(locale);
      const keys = [...Object.values(SHOP_VIEW_MODEL_KEYS), ...Object.values(DAY_RESULT_VIEW_MODEL_KEYS), ...referenced].flat().filter((k): k is string => typeof k === "string");
      for (const key of keys) expect(dict[key], `${locale}:${key}`).toBeTruthy();
    });
  }
  it("defines feedback text for every archetype and band", () => {
    const dict = load("en");
    for (const a of ["local", "tourist", "connoisseur", "western", "novelty"]) for (const b of ["love", "good", "meh", "poor"]) expect(dict[`customer.feedback.${a}.${b}`]).toBeTruthy();
  });
  it("keeps English free of Japanese text", () => {
    for (const v of Object.values(load("en"))) expect(v).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
  });
});
