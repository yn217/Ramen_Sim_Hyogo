# NPC配役変更・旧speakerIdの移行（v2）

**確定キャスト：** 小春＋東北ずん子、東北きりたん、ONE、結月ゆかり、紲星あかり（5人）。地の文は人物ではない。

| 旧speakerId | 旧人物 | 新speakerId | 担当するイベント上の役割 |
|---|---|---|---|
| `gen` | 灯守 玄 | `zunko` | 波灯亭の師匠 |
| `hinata` | 朝凪 ひなた | `akari` | 玉ねぎ農家 |
| `ao` | 潮路 蒼 | `one` | 漁港案内 |
| `ren` | 榊 蓮 | `kiritan` | ライバル |
| `sumi` | 月白 澄 | `yukari` | 大会審査 |
| `shio` | 汐音 | `yukari` | 塩職人 |
| `camille` | カミーユ | `one` | 洋食/コンフィ |
| `yuki` | 雪乃 | `kiritan` | 雪嶺の宿と蟹だし |
| `midori` | 翠 | `zunko` | 翠森の栗・黒豆 |

- `data/dialogues/story-dialogues.json`と`contest-result-dialogues.json`の**全speakerIdを移行**。イベント36件と大会結果3分岐のID、会話`node.id`・`textKey`・`next`は変えない。
- `locales/ja/story.json` と `locales/en/story.json` は名前の言及、タイトル、旧人物キーを更新。新キャラクター名は`story.character.*`に登録。
- `data/dialogues/story-characters.json` だけが**新しい人物の正**。旧9人の人物設定を残さない。
- 小春の既存`CH001`〜`CH014`と`CH021`〜`CH044`は変更しない。旧CH015〜020は新配役の制作予定IDとして再割当（まだ画像なし）。
- 将来の旧セーブ移行：`speakerId`を持つ保存済み状態を読み込むときだけ上表を適用する。現在は実装前のため、本移行仕様は後続Codex用。新セーブへ旧IDを保存しない。
- ミニゲーム・通常調理・素材アンロックの仕様変更なし。5地域は好きな順で進められる。
- 5人は合成音声ソフトのキャラクターIP。音声ソフト所持とゲーム用権利は異なる。画像/音声は未制作かつライセンス未確認。利用確認：[権利と制作ゲート](../assets/voice-cast-licensing.md)。
