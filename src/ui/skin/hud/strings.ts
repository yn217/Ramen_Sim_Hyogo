/** Self-contained HUD dictionaries (ja/en). The HUD components only ever look text up through `t(key)`. */
export type HudLocale = "ja" | "en";
export type HudTranslate = (key: string, params?: Record<string, string | number>) => string;

export const HUD_STRINGS: Record<HudLocale, Record<string, string>> = {
  ja: {
    "hud.day": "{day}日目",
    "hud.phase.morning": "朝",
    "hud.phase.noon": "昼",
    "hud.phase.evening": "夕",
    "hud.phase.night": "夜",
    "hud.dayLine": "{day}日目 / {phase}",
    "hud.money": "所持金",
    "hud.moneyValue": "{amount} 円",
    "gauge.stamina": "体力",
    "gauge.reputation": "評判",
    "gauge.satisfaction": "満足度",
    "gauge.fame": "知名度",
    "gauge.mood": "気分",
    "dialogue.skip": "スキップ",
    "dialogue.auto": "オート",
    "dialogue.log": "ログ",
    "dialogue.log.title": "会話ログ",
    "dialogue.log.close": "閉じる",
    "dialogue.next": "次へ",
    "tooltip.default": "ヒント",
  },
  en: {
    "hud.day": "Day {day}",
    "hud.phase.morning": "Morning",
    "hud.phase.noon": "Noon",
    "hud.phase.evening": "Evening",
    "hud.phase.night": "Night",
    "hud.dayLine": "Day {day} / {phase}",
    "hud.money": "Funds",
    "hud.moneyValue": "{amount} yen",
    "gauge.stamina": "Stamina",
    "gauge.reputation": "Reputation",
    "gauge.satisfaction": "Satisfaction",
    "gauge.fame": "Fame",
    "gauge.mood": "Mood",
    "dialogue.skip": "Skip",
    "dialogue.auto": "Auto",
    "dialogue.log": "Log",
    "dialogue.log.title": "Conversation log",
    "dialogue.log.close": "Close",
    "dialogue.next": "Next",
    "tooltip.default": "Hint",
  },
};

export function createHudTranslate(locale: HudLocale): HudTranslate {
  const dict = HUD_STRINGS[locale];
  return (key, params) => {
    const raw = dict[key] ?? key;
    return params ? raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`)) : raw;
  };
}

export function findMissingHudKeys(): string[] {
  const ja = Object.keys(HUD_STRINGS.ja);
  const en = Object.keys(HUD_STRINGS.en);
  return [...ja.filter((k) => !(k in HUD_STRINGS.en)), ...en.filter((k) => !(k in HUD_STRINGS.ja))];
}
