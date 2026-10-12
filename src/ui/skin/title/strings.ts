/**
 * Title-screen strings (ja/en). Components receive `t(key)`; no JA/EN text lives in components or images.
 * Kept here (not locales/*.json) until the title shell is wired to the shared localization pipeline.
 */
export type TitleLocale = "ja" | "en";

const ja = {
  "title.main": "ラーメン・シム 兵庫",
  "title.sub": "小春と一杯の旅へ",
  "title.language": "言語",
  "title.settings": "設定",
  "mode.story.heading": "ストーリーモード",
  "mode.story.desc": "小春と一緒に五つの国をめぐって、ラーメンの旅へ出かけよう！",
  "mode.story.start": "はじめから",
  "mode.story.continue": "つづきから",
  "mode.story.saveNote": "ストーリー専用セーブ",
  "mode.story.noSave": "まだセーブがないよ。はじめから始めよう！",
  "mode.cooking.heading": "ラーメン制作モード",
  "mode.cooking.desc": "好きな食材を自由に使って、自分だけの一杯をつくろう！",
  "mode.cooking.start": "新しく作る",
  "mode.cooking.continue": "前回の続き",
  "mode.cooking.saveNote": "ストーリーとは別のセーブ",
  "mode.cooking.noSave": "まだ前回のデータがないよ。新しく作ってみよう！",
  "mode.artMissing": "イラスト準備中",
  "settings.title": "設定",
  "settings.language": "言語",
  "settings.lang.ja": "日本語",
  "settings.lang.en": "English",
  "settings.reducedMotion": "動きを減らす",
  "settings.apply": "適用",
  "settings.cancel": "キャンセル",
  "confirm.overwrite.title": "上書きの確認",
  "confirm.overwrite.body": "前回の続きがあります。上書きしますか？",
  "confirm.overwrite.ok": "上書きする",
  "confirm.overwrite.cancel": "やめる",
} as const;

export type TitleStringKey = keyof typeof ja;

const en: Record<TitleStringKey, string> = {
  "title.main": "Ramen Sim Hyogo",
  "title.sub": "Let's set off on a bowl-sized adventure with Koharu!",
  "title.language": "Language",
  "title.settings": "Settings",
  "mode.story.heading": "Story Mode",
  "mode.story.desc": "Travel the five provinces with Koharu on a ramen adventure!",
  "mode.story.start": "New Game",
  "mode.story.continue": "Resume",
  "mode.story.saveNote": "Story-only save",
  "mode.story.noSave": "No save yet. Let's begin a new story!",
  "mode.cooking.heading": "Ramen Making Mode",
  "mode.cooking.desc": "Use any ingredients freely and craft a bowl all your own!",
  "mode.cooking.start": "New Bowl",
  "mode.cooking.continue": "Resume",
  "mode.cooking.saveNote": "Separate from the Story save",
  "mode.cooking.noSave": "No previous bowl yet. Let's make a new one!",
  "mode.artMissing": "Art coming soon",
  "settings.title": "Settings",
  "settings.language": "Language",
  "settings.lang.ja": "日本語",
  "settings.lang.en": "English",
  "settings.reducedMotion": "Reduce motion",
  "settings.apply": "Apply",
  "settings.cancel": "Cancel",
  "confirm.overwrite.title": "Overwrite?",
  "confirm.overwrite.body": "A previous save exists. Overwrite it?",
  "confirm.overwrite.ok": "Overwrite",
  "confirm.overwrite.cancel": "Keep it",
};

export const TITLE_STRINGS: Record<TitleLocale, Record<TitleStringKey, string>> = { ja, en };
export const TITLE_KEYS = Object.keys(ja) as TitleStringKey[];
export type TitleT = (key: TitleStringKey) => string;

export function makeTitleT(locale: TitleLocale): TitleT {
  const table = TITLE_STRINGS[locale];
  return (key) => table[key] ?? TITLE_STRINGS.ja[key] ?? key;
}
