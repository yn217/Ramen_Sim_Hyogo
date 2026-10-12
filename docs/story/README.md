# 物語・イベント制作

- [ストーリーバイブル](story-bible.md) — 小春の明るさ、五国の旅、16イベント本編
- [イベント全件一覧](event-catalog.md) — 36件の条件と種別
- [ゲーム連携仕様](gameplay-hooks.md) — 条件・報酬・表情EFX・結果分岐
- [シナリオ制作チェックリスト](checklist.md) — 完了項目と今後の実装タスク

## ゲームに取り込むデータ

- [イベント定義](../../data/events/story-events.json)：36件
- [会話グラフ](../../data/dialogues/story-dialogues.json)：36件
- [大会分岐定義](../../data/events/contest-outcomes.json)：3種類
- [大会結果のセリフ](../../data/dialogues/contest-result-dialogues.json)：3種類
- [地域設定](../../data/regions/story-regions.json)：五国の架空名
- [人物設定](../../data/dialogues/story-characters.json)：11人（地の文含む）
- [食材報酬仮ID](../../data/ingredients/story-unlock-ingredients.json)
- [技法報酬仮ID](../../data/techniques/story-unlock-techniques.json)
- 日本語：[本編](../../locales/ja/story.json) / [大会結果](../../locales/ja/contest.json)
- English: [Main text](../../locales/en/story.json) / [Contest](../../locales/en/contest.json)

**現在はシナリオ設計のみで、ゲームで動くコードや追加イラストは未完成です。** 採点閾値、季節の日付、未定NPC立ち絵は後続課題。

## 新キャラクターの配役（小春＋5人）

東北ずん子・東北きりたん・ONE・結月ゆかり・紲星あかりへ再編。旧NPCの役割移行：[配役表](cast-migration.md)、[新キャラクターデータ](../../data/dialogues/story-characters.json)、[利用条件の確認](../assets/voice-cast-licensing.md)。地の文はキャラ人数に含まない。
