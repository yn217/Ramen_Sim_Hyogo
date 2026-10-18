import { describe, expect, it } from "vitest";
import { describeKitchenHud } from "../../src/ui/cooking/kitchen-hud-view-model.js";

const dict: Record<string, string> = { "proto.hud.story_goal": "目標: {goal}", "proto.hud.free_title": "自由制作", "proto.hud.free_unlimited": "食材無制限", "proto.hud.story_day": "{day}日目", "proto.hud.story_money": "{amount} G", "proto.hud.season.spring": "春", "proto.hud.season.summer": "夏" };
const t = (key: string) => dict[key] ?? key;
const calendar = { provisional: true, order: ["spring", "summer", "autumn", "winter"], seasonLengthDays: 30, firstDaySeason: "spring" } as never;

describe("kitchen HUD by mode", () => {
  it("free cooking shows labels only: no date, no money, no coin art", () => {
    expect(describeKitchenHud({ kind: "free" }, t)).toEqual({ mode: "free", title: "自由制作", right: "食材無制限", showCoin: false });
  });
  it("story shows the real day, season and money", () => {
    const hud = describeKitchenHud({ kind: "story", gameDay: 12, money: 480, calendar }, t);
    expect(hud).toMatchObject({ mode: "story", title: "12日目", right: "480 G", showCoin: true });
    expect(hud.subtitle).toBe("春 12/30");
  });
  it("story shows the current goal only when one is open; free never does", () => {
    expect(describeKitchenHud({ kind: "story", gameDay: 1, money: 0, calendar, goalTitle: "波灯亭の新メニュー" }, t).goal).toBe("目標: 波灯亭の新メニュー");
    expect(describeKitchenHud({ kind: "story", gameDay: 1, money: 0, calendar }, t)).not.toHaveProperty("goal");
    expect(describeKitchenHud({ kind: "free" }, t)).not.toHaveProperty("goal");
  });
});
