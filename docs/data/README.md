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
