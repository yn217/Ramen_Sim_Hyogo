/** Display text for the story kitchen rules (UI strings stay out of images; the shell shows these where it lists stock). */
export const STORY_PACK_RULE_TEXT = {
  ja: "ストーリーの在庫は1個=1パックです。必要な重さを合計してパック数に切り上げます。使い切れなかった分は繰り越しません。",
  en: "In story mode, 1 stock item = 1 pack. Needed weight is added up per ingredient and rounded up to whole packs. Leftovers are not carried over.",
} as const;

export const STORY_KITCHEN_NOTICE = {
  ja: { locked: "序章(PRO002)が終わると厨房が使えます。", insufficient: "パックが足りないため、試食できません。" },
  en: { locked: "The kitchen opens after the prologue (PRO002).", insufficient: "Not enough packs to taste this dish." },
} as const;
