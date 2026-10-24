import type { FiveRegionMapScreenProps } from "./FiveRegionMapScreen.js";

export type StoryMapLang = "ja" | "en";

export interface StoryMapNotices {
  saveFailedTitle: string;
  saveFailedBody: string;
  retry: string;
  dismiss: string;
  corruptTitle: string;
  corruptBody: string;
  startFresh: string;
  keepAsIs: string;
  close: string;
  prologueLater: string;
  resumePrologue: string;
  retryAcquisition: string;
  unavailableAcquisitionRetry: string;
  playAcquisition: string;
  skipAcquisition: string;
  acquisitionOptional: string;
  acquisitionUnavailable: string;
  rewardTitle: string;
  rewardIngredients: string;
  rewardTechniques: string;
  rewardMoney: string;
  /** Koharu's one-line reaction once every reward is shown, by the most notable reward kind. */
  rewardKoharu: { ingredient: string; technique: string; money: string };
  /** {what} = technique / contest name */
  objectiveHint: Record<"recipe_experiment" | "contest_entry" | "other", string>;
}

export const STORY_MAP_LABELS: Record<StoryMapLang, FiveRegionMapScreenProps["labels"]> = {
  ja: {
    topMenu: { map: "マップ", cooking: "料理", shop: "お店", festival: "イベント" },
    mapAria: "五国マップ", visited: "訪問済み", events: "イベント", noSelection: "地域を選んでね",
    koharuHint: "どの国から行く？ 好きな順番で回れるよ！", koharuSelected: "いいね！ ここでどんな食材に会えるかな？",
    visit: "訪れる", visitedDone: "訪問済み", play: "イベント", playObjective: { recipe_experiment: "料理で挑戦", contest_entry: "大会へ", other: "挑戦" }, objectiveTag: { recipe_experiment: "料理", contest_entry: "大会", other: "課題" }, ingredients: "食材", progress: "訪問 {n}/5", back: "戻る", eventsTitle: "イベント",
    season: { names: { spring: "春", summer: "夏", autumn: "秋", winter: "冬" }, allYear: "通年", inSeason: "旬", now: "今の季節", displayOnly: "季節は表示のみ" },
  },
  en: {
    topMenu: { map: "Map", cooking: "Cook", shop: "Shop", festival: "Events" },
    mapAria: "Five-province map", visited: "Visited", events: "Events", noSelection: "Pick a region",
    koharuHint: "Where to first? Go in any order you like!", koharuSelected: "Nice! What ingredients will we find here?",
    visit: "Visit", visitedDone: "Visited", play: "Event", playObjective: { recipe_experiment: "Cook it", contest_entry: "To the contest", other: "Try it" }, objectiveTag: { recipe_experiment: "Cooking", contest_entry: "Contest", other: "Task" }, ingredients: "Ingredients", progress: "Visited {n}/5", back: "Back", eventsTitle: "Events",
    season: { names: { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" }, allYear: "All year", inSeason: "peak", now: "Season", displayOnly: "Seasons are display only" },
  },
};

export const STORY_MAP_NOTICES: Record<StoryMapLang, StoryMapNotices> = {
  ja: {
    saveFailedTitle: "セーブに失敗しました",
    saveFailedBody: "進行は保存されていません（この操作は取り消されました）。もう一度お試しください。",
    retry: "閉じる", dismiss: "閉じる",
    corruptTitle: "ストーリーのセーブデータを読み込めません",
    corruptBody: "データが壊れている可能性があります。そのままにすると、この画面では進行できません。「新しく始める」を選ぶと、壊れたデータは別の場所に控えを残してから、最初から始めます。",
    startFresh: "新しく始める", keepAsIs: "そのままにする", close: "閉じる", prologueLater: "あとで読む",
    resumePrologue: "プロローグを再開",
    retryAcquisition: "獲得イベントに再挑戦",
    unavailableAcquisitionRetry: "一部の獲得イベントはこのセーブ形式で再挑戦できません。記録は保持されています。利用可能なイベントから再挑戦できます。",
    playAcquisition: "ミニゲームに挑戦",
    skipAcquisition: "今回は進む",
    acquisitionOptional: "ミニゲームは任意です。挑戦しなくてもストーリーは進み、解放された食材は仕入れられます。成功すると初回在庫が追加でもらえます。",
    acquisitionUnavailable: "ボーナスミニゲームは準備中です。ストーリーは進行し、解放済みの食材は仕入れられます。",
    rewardTitle: "報酬を獲得しました", rewardIngredients: "食材", rewardTechniques: "技法", rewardMoney: "所持金",
    rewardKoharu: { ingredient: "新しい食材だ！ どんな一杯にしようかな？", technique: "新しい技、さっそく試してみたい！", money: "これで仕入れができるね！" },
    objectiveHint: {
      recipe_experiment: "この出来事は料理で進みます。料理画面で「{what}」を試してみよう！",
      contest_entry: "この出来事は大会への出場で進みます。大会（{what}）に挑戦しよう！",
      other: "この出来事を進めるには、まだ条件が足りません。",
    },
  },
  en: {
    saveFailedTitle: "Saving failed",
    saveFailedBody: "Your progress was not saved (that action was undone). Please try again.",
    retry: "Close", dismiss: "Close",
    corruptTitle: "The story save could not be read",
    corruptBody: "The data may be damaged. If you leave it, progress is disabled on this screen. Choosing Start fresh keeps a copy of the damaged data elsewhere, then begins from the start.",
    startFresh: "Start fresh", keepAsIs: "Leave it", close: "Close", prologueLater: "Read later",
    resumePrologue: "Resume prologue",
    retryAcquisition: "Retry ingredient event",
    unavailableAcquisitionRetry: "Some saved ingredient-event retries are not recognized by this version. Their records are preserved; available retries can still be played.",
    playAcquisition: "Play mini-game",
    skipAcquisition: "Continue story",
    acquisitionOptional: "This mini-game is optional. The story continues and unlocked ingredients remain available to buy if you skip it. Win to earn bonus starting stock.",
    acquisitionUnavailable: "The bonus mini-game is not available yet. The story continues and unlocked ingredients remain available to buy.",
    rewardTitle: "Rewards earned", rewardIngredients: "Ingredients", rewardTechniques: "Techniques", rewardMoney: "Money",
    rewardKoharu: { ingredient: "A new ingredient! What bowl should I make with it?", technique: "A new technique! I want to try it right away!", money: "Now I can stock up!" },
    objectiveHint: {
      recipe_experiment: "This event moves forward through cooking. Try \"{what}\" in the kitchen!",
      contest_entry: "This event moves forward by entering the contest ({what}). Give it a go!",
      other: "This event still needs something before it can move on.",
    },
  },
};
