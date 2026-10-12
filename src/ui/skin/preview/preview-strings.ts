/** Preview-only copy (dev page). Real screens must take text from the game's localization tables. */
export type PreviewLang = "ja" | "en";
export const PREVIEW_STRINGS: Record<PreviewLang, Record<string, string>> = {
  ja: {
    title: "ラーメン開発", subtitle: "レシピを考えよう",
    "koharu.hint": "具材はいくつ選んでもOK！ 気になる組み合わせを試してみよう！",
    "top.map": "マップ", "top.cooking": "開発", "top.shop": "お店", "top.festival": "祭り",
    "recipe.name": "コハルの特製醤油ラーメン", "recipe.desc": "港町の朝に似合う、やさしい一杯。",
    "gauge.umami": "うま味", "gauge.aroma": "香り", "gauge.body": "コク", "gauge.novelty": "独創性", "gauge.cost": "原価",
    "slots.used": "トッピング", sell: "販売登録", "cat.all": "すべて", "cat.tare": "タレ", "cat.aroma": "香味油", "cat.noodle": "麺", "cat.topping": "具材", memo: "メモ", "memo.body": "うま味を活かしつつ、香りを少し足したい。",
    "preview.swapVessel": "器を変更", "preview.auto": "おまかせ配置", "preview.reset": "リセット", "preview.inspect": "拡大",
    "player.ing001": "玉ねぎ", "player.ing002": "タコ", "player.ing003": "ねぎ", "player.ing006": "しょうが", "player.ing007": "のり",
    "player.ing008": "かつお節", "player.ing009": "煮干し", "player.ing010": "あさり", "player.ing011": "えび",
  },
  en: {
    title: "Ramen Lab", subtitle: "Design your recipe",
    "koharu.hint": "Pick as many toppings as you like! Try a combo that catches your eye!",
    "top.map": "Map", "top.cooking": "Develop", "top.shop": "Shop", "top.festival": "Festival",
    "recipe.name": "Koharu's Special Shoyu Ramen", "recipe.desc": "A gentle bowl for a harbor-town morning.",
    "gauge.umami": "Umami", "gauge.aroma": "Aroma", "gauge.body": "Richness", "gauge.novelty": "Originality", "gauge.cost": "Cost",
    "slots.used": "Toppings", sell: "Sell", "cat.all": "All", "cat.tare": "Tare", "cat.aroma": "Oil", "cat.noodle": "Noodles", "cat.topping": "Toppings", memo: "Memo", "memo.body": "Keep the umami, add a little more aroma.",
    "preview.swapVessel": "Change bowl", "preview.auto": "Auto-arrange", "preview.reset": "Reset", "preview.inspect": "Zoom",
    "player.ing001": "Onion", "player.ing002": "Octopus", "player.ing003": "Scallion", "player.ing006": "Ginger", "player.ing007": "Nori",
    "player.ing008": "Bonito", "player.ing009": "Niboshi", "player.ing010": "Clams", "player.ing011": "Shrimp",
  },
};
