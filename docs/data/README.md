# データ設計の入口

- `data/ingredients/`: 食材ID、産地、味、香り、食感、仕入単位、画像参照
- `data/techniques/`: 調理技法、適用条件、味・食感の変換、外観差分
- `data/recipes/`: だし、タレ、麺、具材スロット、加工方法、分量、器、配置情報
- `data/regions/`: 架空世界の地域・探索地点とアンロック
- `data/events/`: イベント発生条件、クリア条件、報酬
- `data/dialogues/`: 会話ID、話者、表情、演出、分岐
- `data/tableware/`: 器の形、配置可能範囲、重ね合わせと配置規則

**表示名・セリフはIDを介して `locales/ja/` と `locales/en/` から取得する。**
ゲームロジックで言語依存の文字列を比較しない。

## ストーリー・イベントの具体例

- [36イベント本体](../../data/events/story-events.json) — 前提条件・達成条件・報酬・季節再演
- [会話ノード](../../data/dialogues/story-dialogues.json) — 小春の表情/EFX/選択肢を含む
- [大会結果3分岐](../../data/events/contest-outcomes.json) と [会話](../../data/dialogues/contest-result-dialogues.json)
- [仮の食材報酬ID](../../data/ingredients/story-unlock-ingredients.json) と [技法報酬ID](../../data/techniques/story-unlock-techniques.json) — 料理数値は未定義
- [ストーリー仕様](../story/README.md) — 物語全体、ゲームへの組み込み条件
- [日本語セリフ](../../locales/ja/story.json) / [英語セリフ](../../locales/en/story.json)
