import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TITLE_ERROR_FALLBACK_KEY, TITLE_ERROR_LOCALE_KEYS, titleErrorKey } from "../../src/systems/shell/title-error-keys.js";

const load = (locale: string): Record<string, string> => JSON.parse(readFileSync(`locales/${locale}/title-errors.json`, "utf8"));

describe("title error keys", () => {
  it("maps the storage-protection case to the dedicated retryable message", () => {
    for (const code of ["storage_unavailable", "save_storage_unavailable", "save_storage_read_failed", "save_slots_unavailable"]) {
      expect(titleErrorKey(code)).toBe("title.error.save_storage_unavailable");
    }
  });
  it("falls back to a generic key for unknown, undefined and prototype-named codes", () => {
    for (const code of [undefined, "no_such_code", "constructor", "__proto__", "toString"]) expect(titleErrorKey(code)).toBe(TITLE_ERROR_FALLBACK_KEY);
  });
  for (const locale of ["ja", "en"]) {
    it(`${locale} defines every key the mapper can return and nothing else`, () => {
      const dict = load(locale);
      for (const key of TITLE_ERROR_LOCALE_KEYS) expect(dict[key], `${locale}:${key}`).toBeTruthy();
      expect(Object.keys(dict).sort()).toEqual([...TITLE_ERROR_LOCALE_KEYS].sort());
    });
  }
  it("keeps English free of Japanese text", () => {
    for (const value of Object.values(load("en"))) expect(value).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
  });
});
