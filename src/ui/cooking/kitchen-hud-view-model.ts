import type { RegionalSeasonData } from "../../systems/map/regional-seasons.js";
import { describeStoryDay } from "../screens/story-day.js";

/**
 * What the cooking screen's top-left plate and top-right plate show. Story mode reads the real story GameSession values
 * (`gameDay`, `money`); free cooking has neither a calendar nor a wallet, so it shows labels only — never a fake date,
 * "0 G" or "— G".
 */
export type KitchenHudSource =
  | { kind: "free" }
  | { kind: "story"; gameDay: number; money: number; calendar: RegionalSeasonData["calendar"]; /** Localized current story goal, when one is open. */ goalTitle?: string | undefined };

export interface KitchenHud {
  mode: "free" | "story";
  /** Top-left plate. */
  title: string;
  subtitle?: string;
  /** Top-right plate; the coin art is only shown for story money. */
  right: string;
  showCoin: boolean;
  /** Story only: the localized current goal (Issue #82). */
  goal?: string;
}

export function describeKitchenHud(source: KitchenHudSource, t: (key: string) => string): KitchenHud {
  if (source.kind === "free") return { mode: "free", title: t("proto.hud.free_title"), right: t("proto.hud.free_unlimited"), showCoin: false };
  const day = describeStoryDay(source.calendar, source.gameDay);
  return {
    mode: "story",
    title: t("proto.hud.story_day").replace("{day}", String(day.gameDay)),
    subtitle: `${t(`proto.hud.season.${day.season}`)} ${day.dayOfSeason}/${day.seasonLengthDays}`,
    right: t("proto.hud.story_money").replace("{amount}", String(source.money)),
    showCoin: true,
    ...(source.goalTitle ? { goal: t("proto.hud.story_goal").replace("{goal}", source.goalTitle) } : {}),
  };
}
