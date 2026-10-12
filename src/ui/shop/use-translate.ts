/**
 * Localization lookup for the shop and day-result screens.
 *
 * Dictionaries: locales/<lang>/shop.json (screens.md keys owned by the shop
 * view models) merged with locales/<lang>/shop-screen.json (screen labels and
 * archetype name aliases that the existing locale files do not provide), and shop-names.json
 * (recipe and ingredient display names, keyed by the emitted recipe.<id>.name / ingredient.<id>.name).
 * A missing key resolves to the key itself so the gap stays visible.
 */
import { useMemo } from "react";
import shopJa from "../../../locales/ja/shop.json" with { type: "json" };
import shopEn from "../../../locales/en/shop.json" with { type: "json" };
import shopScreenJa from "../../../locales/ja/shop-screen.json" with { type: "json" };
import shopScreenEn from "../../../locales/en/shop-screen.json" with { type: "json" };
import shopNamesJa from "../../../locales/ja/shop-names.json" with { type: "json" };
import shopNamesEn from "../../../locales/en/shop-names.json" with { type: "json" };

export type UiLocale = "ja" | "en";
export type Dictionary = Readonly<Record<string, string>>;
export type TranslateParams = Readonly<Record<string, string | number>>;
export type Translate = (key: string, params?: TranslateParams) => string;

export const SHOP_DICTIONARIES: Readonly<Record<UiLocale, Dictionary>> = {
  ja: { ...shopJa, ...shopScreenJa, ...shopNamesJa },
  en: { ...shopEn, ...shopScreenEn, ...shopNamesEn },
};

const INTL_LOCALE: Readonly<Record<UiLocale, string>> = { ja: "ja-JP", en: "en-US" };

/** Returns the dictionary text for a key, or undefined when the key is absent. */
export function lookupText(locale: UiLocale, key: string, dictionaries: Readonly<Record<UiLocale, Dictionary>> = SHOP_DICTIONARIES): string | undefined {
  const value = dictionaries[locale][key];
  return typeof value === "string" ? value : undefined;
}

/** Keys from `keys` that the locale does not define. Used by tests. */
export function findMissingKeys(locale: UiLocale, keys: Iterable<string>, dictionaries: Readonly<Record<UiLocale, Dictionary>> = SHOP_DICTIONARIES): string[] {
  return [...new Set(keys)].filter((key) => lookupText(locale, key, dictionaries) === undefined).sort();
}

export function createTranslator(locale: UiLocale, dictionaries: Readonly<Record<UiLocale, Dictionary>> = SHOP_DICTIONARIES): Translate {
  return (key, params) => {
    const template = lookupText(locale, key, dictionaries);
    if (template === undefined) return key;
    if (params === undefined) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
  };
}

export function formatNumber(locale: UiLocale, value: number): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(value);
}

/** Signed display for deltas: "+3", "-2", "0". */
export function formatDelta(locale: UiLocale, value: number): string {
  return value > 0 ? `+${formatNumber(locale, value)}` : formatNumber(locale, value);
}

export interface TranslateApi {
  t: Translate;
  n: (value: number) => string;
  d: (value: number) => string;
}

/** Translator bound to a locale. Recomputed only when the locale changes. */
export function useTranslate(locale: UiLocale): TranslateApi {
  return useMemo(() => ({
    t: createTranslator(locale),
    n: (value: number) => formatNumber(locale, value),
    d: (value: number) => formatDelta(locale, value),
  }), [locale]);
}
