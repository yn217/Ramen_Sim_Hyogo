# Ramen Sim Hyogo

兵庫県の五国をモチーフにした異世界で、地域の食材を探し、ラーメンを創作・改良する2Dゲームです。現在は料理操作をブラウザーで試せるプロトタイプを開発しています。

## 最新の料理画面仕様（2026-10-14、実装者必読）

- **[最新料理モックアップに基づく確定仕様](docs/game-design/cooking-mockup-2026-10-14.md)** が、料理画面の構図・操作・アセット視点の優先仕様。関連Issueは [#19（試遊）](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19)、[#7（UI）](https://github.com/yn217/Ramen_Sim_Hyogo/issues/7)、[#13（画像アセット）](https://github.com/yn217/Ramen_Sim_Hyogo/issues/13)。仕様更新PRは [#37](https://github.com/yn217/Ramen_Sim_Hyogo/pull/37)。
- **禁止する旧UI:** 自由記入の味メモ、具材位置の方向ボタン／矢印キー移動／座標数値入力、料理画面のg/ml直接入力。具材の位置変更は器上の**マウス／ポインタドラッグのみ**、調味料は**0/1/2/3…回**（内部量はマスタから換算）。
- **立ち絵／画像:** 小春は上半身〜腰の調理案内ポーズ。手・腕が二重にならないこと。器・スープ・麺・具材を**同一3/4斜め俯瞰**で制作。先に一杯の合成完成見本で液面と器の内壁・前縁を合わせてからレイヤー分離。旧上面画像は削除せず、現行料理画面へ混在させない。
- 現行コード・画像はこの仕様に未完全対応の可能性がある。**仕様決定 ≠ 実装完了・画像承認。** Codexは画像/Pixi、ClaudeはReact/CSS/UIを担当し、実画面で受入確認する。

## 企画の柱

- 食材探索、レシピ研究、調理技法による味の改善、店舗経営、地域イベント
- 具材の自動盛り付けとドラッグによる手動調整
- 手描き風の背景と立ち絵、表情差分、会話ウィンドウ
- 日本語・英語対応（テキストはIDによって参照）

## ディレクトリ

- `src/`: ゲーム本体（状態管理、料理・盛り付け・イベント、画面、会話、言語切替）
- `data/`: 食材、技法、レシピ、地域、イベント、会話の定義
- `assets/`: 手描き2D画像・背景・立ち絵・料理パーツ・音声
- `locales/`: 日本語・英語の翻訳辞書
- `docs/`: ゲーム仕様、UI仕様、データ形式の設計資料
- `tests/`: 単体・統合テスト
- `tools/`: 素材・データ制作支援ツール

**採用技術：** PCブラウザ向け **Vite + TypeScript + React（画面UI）+ PixiJS（2D描画）**。詳細は[ADR-001](docs/implementation/technology.md)。この採用は、全機能が完成したことを意味しません。

## アセット制作台帳・プロンプト

[アセット制作台帳](docs/assets/README.md) に、キャラクター、兵庫県風マップ、背景、食材、12スロット対応の料理パーツ、器、UI、エフェクト、音声、イベントイラストの制作対象と個別生成プロンプトを登録しています。詳細は [チェックリスト](docs/assets/checklist.md) と [機械可読マニフェスト](data/assets/asset-manifest.json) を参照してください。各アセットの制作・検収・権利ステータスは台帳で確認してください。素材の存在だけで承認済みとは扱いません。

### キャラクター感情エフェクト

`？` `！` 汗・涙・きらめき等の24種について、[完全版プロンプト](docs/assets/prompts/expression-effects.md) と [制作仕様](docs/assets/expression-effects-spec.md) を追加。制作チェックリストに統合済み（[専用JSON](data/assets/expression-effects-manifest.json)）。

## 実装に必要なコードと開発計画

[実装仕様の目次](docs/implementation/README.md)に、必要な54コードモジュール、会話・立ち絵・感情エフェクト、料理12スロット・盛り付け、マップ・イベント・経営・セーブの構造、API、受入テストを登録しました。[機械可読モジュール台帳](data/implementation/module-registry.json)で進捗を管理しています。料理ドメインとブラウザー試遊画面など一部の縦スライスは実装中ですが、54モジュール全体やゲーム全編の実装完了を示すものではありません。

### 小春の表情・仕草（追加）

[表情12種・仕草12種の制作仕様](docs/assets/koharu-playful-spec.md)と[全24件の生成プロンプト](docs/assets/prompts/koharu-playful.md)を登録。元の小春の髪・衣装を固定し、明るさ・ちょっとドジ・前向きな性格に合う演技として整理。**画像・アニメーションは未制作です。**

## メインストーリー・イベント

港のラーメン店で小春が新メニュー作りを始め、五国の食材と料理人を訪ねる**明るい食の冒険**。ドジをしても前向きに研究し直す主人公像、五国を順不同で探索できる進行、料理祭と大会結果の3分岐を [ストーリー仕様](docs/story/README.md) に登録しました。[36イベントの条件・報酬](data/events/story-events.json)、[会話グラフ](data/dialogues/story-dialogues.json)、[日本語](locales/ja/story.json)・[英語](locales/en/story.json)もあります。シナリオ設計でありプレイ可能なコードは未実装です。

## ラーメン制作画面エフェクト仕様

食材のドラッグ・投入、調理状態の変化、12スロット自動盛付け、試食評価に関する **CFX001〜CFX024** を [仕様](docs/effects/README.md) / [機械可読JSON](data/effects/ramen-cooking-effects.json) として登録。既存の共通FX・キャラクター感情EFXとは別のランタイム演出IDで管理。**設計のみ、実装は未完了です。**

## 実装開始前のシステム設計補完

不足していた**12システム**（タイトル/チュートリアル/仕入れ/正式数値/画面UI/クエスト/研究ノート/接客/BGM・SE/バランス検証/アセットパイプライン/ビルド・配布）を [設計仕様](docs/implementation/gaps/README.md) に登録。コード設計台帳は**42→54モジュール**へ更新し、[Codex引継ぎ](docs/implementation/codex-handoff.md)も用意。各システムの完成度は台帳と関連Issueを参照してください。設計書があることは実装完了を意味しません。

実装タスクは [GitHub Issue #2](https://github.com/yn217/Ramen_Sim_Hyogo/issues/2) を起点に12件へ分割。[エンジン選定ADR-001](https://github.com/yn217/Ramen_Sim_Hyogo/issues/15)は2026-10-12に採用決定済み。[Issue #19](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19)に沿ったブラウザー料理プロトタイプをPR #17から段階的に実装しています。Issue #19は実操作・保存復元を含む残項目の確認が続いており、完成扱いにはしていません。

## ブラウザー料理プロトタイプ

必要条件: Node.js 22.12+ または 24+、npm。リポジトリのルートで起動します。

```sh
npm ci
npm run dev
```

Viteが表示するローカルURLをブラウザーで開きます。タイトルからラーメン制作モード（自由制作）に進めます。ストーリーモードも序章・五国マップから共有料理画面へ進む試作が実装されていますが、ストーリー全編の完成を意味しません。自由制作では登録済みの試作食材・技法が解放済みで、手持ち在庫は無制限です。スープ材料・麺・具材・調味料をそれぞれ編集でき、器上の具材をドラッグできます。玉ねぎを選んでローストを1回押し、試食で6軸評価と原価を確認してください。編集・Undo/Redoは自由制作の保存枠へ自動保存され、同じブラウザーで再読込すると復元します。手動保存ボタンもあります。タイトルまたは厨房の「設定」から日英、BGM/効果音音量、動き軽減、操作ヒントを変更できます。これらの設定はゲーム進行データと分けてブラウザーに保存します。ストーリーモードの保存にはアクセスせず、Storyは別の保存枠と進行処理を使い、Freeとは状態を共有しません。

試遊用の数値・在庫・3レシピは暫定データで、ストーリー上の解放を再現しません。料理画像・立ち絵・音声の一部は仮素材またはdraftであり、最新の斜め俯瞰仕様と全アセットの制作・権利検収は未完了です。正式経済・バランス・BGM/SEの配布可否や対応範囲も、各Issue・素材台帳で確認してください。

配布準備のfail-closed監査は `npm run build-release:check` で実行できます。未承認素材や必須条件の不足が残る現在は、blockedとして終了コード1を返すのが正常です。これは `npm run build` の成否とは別で、配布可能という意味ではありません。JSON/Markdownレポートが必要なら `npm run build-release:check -- --out-dir build/release-check` を指定してください。

## 料理プロトタイプ用データ（設計フィクスチャ）

[技法選択と盛り付けの操作仕様](docs/game-design/cooking-interactions.md) / [料理3例](docs/game-design/recipe-examples.md) / [6食材・3技法と検証式](docs/implementation/cooking-prototype-contract.md) / [序章からの操作導線](docs/game-design/first-15-minutes.md)。仮ルールで味スコア68→77→87、原価45→50→84 coinを期待する。**試作数値であり、完成版画像・最終バランス・全ての操作仕様の実装完了を示しません。**

## 通常調理とミニゲームの区別（確定）

[調理操作](docs/game-design/cooking-interactions.md)では、ロースト等は**技法ボタンを1回押すだけ**。温度・時間の操作は不要で、調理エフェクトは視覚的な結果表示に限る。[ミニゲーム](docs/game-design/minigames.md)は別機能として扱い、通常の調理/物語進行の必須条件にしない。

## 合成音声キャラクター5人の配役（仕様のみ）

小春以外の登場人物は東北ずん子・東北きりたん・ONE・結月ゆかり・紲星あかりの5人に再編。[新キャスト](data/dialogues/story-characters.json)、[36イベントと旧NPC移行](docs/story/cast-migration.md)、[音声プロフィール](data/voices/casting.json)、[立ち絵・音声の権利確認](docs/assets/voice-cast-licensing.md)を参照。立ち絵/生成音声は**未制作、ライセンス未確認**。

## Web試遊版の現在地

[Issue #19](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19) に対応するブラウザー料理画面を実装中です。Reactの画面からレシピ・食材・技法・試食を操作し、PixiJSの器上で具材をドラッグできます。自由制作の保存領域はストーリー保存と分離されています。Node.js/npm環境で `npm ci`、`npm run dev` を実行して試遊してください。[現在の画面キャプチャ](docs/screenshots/cooking-workbench-after-skin.png)も参照できます。試遊用の数値・素材を使う未完成プロトタイプであり、Issue #19およびゲーム全体の完了を意味しません。残件は[Issue #19](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19)と[最新仕様PR #37](https://github.com/yn217/Ramen_Sim_Hyogo/pull/37)を参照してください。

## タイトルの二つの遊び方

[タイトル画面・モード仕様](docs/game-design/title-and-game-modes.md)は、「ストーリーモード」「ラーメン制作モード」の二択です。ストーリーモードは小春と五国の進行・在庫/経営を含み、ラーメン制作モードは在庫/資金を消費せず自由に料理できます。ブラウザー試遊では自由制作の料理画面と、ストーリーの序章・マップ・共有料理画面への導線が実装されています。未完成の進行・アセット・画面の範囲は各Issueで管理します。
