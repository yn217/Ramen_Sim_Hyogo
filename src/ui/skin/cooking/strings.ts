/** JA/EN dictionary for the skinned cooking components. Components receive `t` and never hold literal UI text. */
export type Lang = "ja" | "en";
export type TFn = (key: string) => string;

const ja = {
  "cooking.tab.recipe": "レシピ",
  "cooking.tab.broth": "スープ",
  "cooking.tab.vessel": "器",
  "cooking.tab.toppings": "具材",
  "cooking.tabs.label": "調理メニュー",
  "cooking.toppings.label": "トッピング枠",
  "cooking.toppings.slot": "枠",
  "cooking.toppings.empty": "空き",
  "cooking.toppings.disabled": "使用不可",
  "cooking.ingredient.locked": "未解放",
  "cooking.action.taste": "試食",
  "cooking.action.save": "保存",
  "cooking.action.undo": "元に戻す",
  "cooking.action.redo": "やり直す",
  "cooking.action.roast": "焼く",
  "cooking.action.bar": "調理操作",
  "cooking.result.title": "試食結果",
  "cooking.result.vessel": "器の完成イメージ",
  "cooking.axis.taste": "味",
  "cooking.axis.texture": "食感",
  "cooking.axis.visual": "見た目",
  "cooking.axis.novelty": "新しさ",
  "cooking.axis.regionalIdentity": "地域らしさ",
  "cooking.axis.costEfficiency": "コスパ",
  "cooking.result.comment": "評価",
  "cooking.result.hint": "改善のヒント",
  "cooking.result.cost": "原価",
  "cooking.result.grade": "評価ランク",
} as const;

export type CookingStringKey = keyof typeof ja;
const en: Record<CookingStringKey, string> = {
  "cooking.tab.recipe": "Recipe",
  "cooking.tab.broth": "Broth",
  "cooking.tab.vessel": "Bowl",
  "cooking.tab.toppings": "Toppings",
  "cooking.tabs.label": "Cooking menu",
  "cooking.toppings.label": "Topping slots",
  "cooking.toppings.slot": "Slot",
  "cooking.toppings.empty": "Empty",
  "cooking.toppings.disabled": "Unavailable",
  "cooking.ingredient.locked": "Locked",
  "cooking.action.taste": "Taste",
  "cooking.action.save": "Save",
  "cooking.action.undo": "Undo",
  "cooking.action.redo": "Redo",
  "cooking.action.roast": "Roast",
  "cooking.action.bar": "Cooking actions",
  "cooking.result.title": "Tasting result",
  "cooking.result.vessel": "Finished bowl",
  "cooking.axis.taste": "Taste",
  "cooking.axis.texture": "Texture",
  "cooking.axis.visual": "Visual",
  "cooking.axis.novelty": "Novelty",
  "cooking.axis.regionalIdentity": "Regional",
  "cooking.axis.costEfficiency": "Value",
  "cooking.result.comment": "Verdict",
  "cooking.result.hint": "Hints",
  "cooking.result.cost": "Cost",
  "cooking.result.grade": "Grade",
};

export const cookingStrings: Record<Lang, Record<CookingStringKey, string>> = { ja, en };

/** Lookup that returns the key itself when missing so gaps are visible (and testable). */
export function createT(lang: Lang): TFn {
  const dict = cookingStrings[lang] as Record<string, string>;
  return (key) => dict[key] ?? key;
}
