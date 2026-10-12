# モジュール・コード一覧

**全54モジュール（既存42＋追加12）。これらは今後実装する提案ディレクトリであり、GitHub上にコードが存在するという意味ではない。** ファイル名/実装言語は技術選定後に確定する。機械可読JSONは [module-registry](../../data/implementation/module-registry.json)。

| ID | 優先 | 配置案 | 公開API | 責務 |
|---|---|---|---|---|
| BOOT01 | P0 | src/core/bootstrap | AppBootstrap | 起動時に設定、翻訳、セーブ、データ、描画サービスを初期化。画面遷移以前に検証。 |
| CORE01 | P0 | src/core/state | GameStore, dispatch(Command) | UIからコマンドを受けてドメイン状態を更新。UIコンポーネントへ更新可能オブジェクトを直接渡さない。 |
| CORE02 | P0 | src/core/navigation | SceneRouter, ModeStack | マップ、厨房、会話、店舗への遷移。会話開始・終了で編集セッションを維持。 |
| CORE03 | P0 | src/core/timing | Clock, AnimationScheduler | 秒ベースのデルタ時間、フォーカス復帰時のクランプ、停止・リジューム、日付進行と描画フレームを分離。 |
| DATA01 | P0 | src/core/data | DataLoader | 食材、技法、器、会話、イベント、アセット、翻訳辞書を検証して読む。 |
| DATA02 | P0 | src/core/data/schema | validateGameData | 不正なID、孤立参照、12スロット超過、欠落訳文、イベント循環参照を検出。 |
| ASSET01 | P0 | src/core/assets | AssetRegistry | 表示中の背景、立ち絵、アニメフレーム、食材画像をIDで取得・キャッシュ。 |
| ASSET02 | P0 | src/core/assets/preload | AssetPreloader | 会話開始前に表情とEFXを非同期先読み。失敗時は静止代替とプレースホルダにフォールバック。 |
| RENDER01 | P0 | src/core/render | RendererAdapter | 2Dレイヤー、スプライト、座標変換、アルファ、カメラを抽象化。エンジン依存はこの境界で閉じる。 |
| RENDER02 | P0 | src/ui/layout | GameViewport | 1920x1080基準の縮尺、16:9保持、1280x720動作、文字領域/ドラッグ座標補正。 |
| UI01 | P0 | src/ui/shared | Hud, Tabs, DialogPanel | 木と羊皮紙の9-slice UIを再利用。日英テキストを画像内に描き込まない。 |
| UI02 | P0 | src/ui/input | InputManager | ポインタ、キーボード、ゲームパッド将来対応。ドラッグと会話送り競合回避、フォーカス表示。 |
| DIA01 | P0 | src/systems/dialogue | DialogueRunner | 行・選択肢・分岐・スキップ・オート・バックログを状態機械で制御。 |
| DIA02 | P0 | src/ui/dialogue/portraits | PortraitController | 左右立ち絵、顔差分、会話話者のハイライト、リサイズ後の同一アンカー。 |
| DIA03 | P0 | src/systems/dialogue/effects | EmotionEffectController | EFX001〜EFX024 の再生・中断・頭上/目元/器アンカー追従。会話内容と同期。 |
| FX01 | P0 | src/systems/animation | SpriteSequencePlayer | play_once/loop、可変fps、フレームアトラス、遅延フレーム、静止代替。 |
| FX02 | P0 | src/systems/animation/anchors | AnchorResolver | head_top,temple,eye_corners,shoulder,dish_top。反転・ズーム・移動に追従。 |
| FX03 | P0 | src/systems/animation/policy | EffectPolicy | 同一話者主要エフェクト1件、上書き優先度、reducedMotion、描画イベント非干渉。 |
| LOC01 | P0 | src/localization | I18nService | ja/enの辞書取得、動的置換、言語切替、テキストあふれ検出。 |
| ING01 | P0 | src/systems/ingredients | IngredientCatalog, Inventory | 食材ID、産地、カテゴリ、価格、調理適性、数と在庫を管理。 |
| COOK01 | P0 | src/systems/cooking/recipes | RecipeEditor | だし・タレ・麺・油・器・具材0〜12枠を編集、複製、空欄、保存。 |
| COOK02 | P0 | src/systems/cooking/techniques | applyTechnique | ロースト・コンフィ・ピューレなどを食材属性に決定的に変換。 |
| COOK03 | P0 | src/systems/cooking/evaluation | evaluateRecipe | 味ベクトル・調理効果・相互作用・食材量・料理形式から再現可能な評価を出力。 |
| COOK04 | P0 | src/systems/cooking/tasting | TasteFeedback | 客の好みによる点差・上位の失敗要因・改善ヒントをテキストキーで返す。 |
| COOK05 | P0 | src/systems/cooking/history | RecipeHistory | 試食前後の差分、レシピの版・名称・改良履歴を記録。 |
| PLATE01 | P0 | src/systems/plating/compositor | DishCompositor | 器底→スープ→麺→具材→ソース→手前縁→エフェクト順で表示。 |
| PLATE02 | P0 | src/systems/plating/geometry | BowlGeometry | 円形鉢・浅皿・ワンプレート・つけ麺の領域判定/遮蔽を扱う。 |
| PLATE03 | P0 | src/systems/plating/auto | autoArrange | 12個を固定シードで候補配置し、重なりと逸脱を減らす。手動ロックを尊重。 |
| PLATE04 | P0 | src/ui/cooking/plating | PlatingEditor | ポインタ座標を料理ローカル座標へ変換して操作、移動/回転/拡大、Undo/Redo。 |
| PLATE05 | P0 | src/systems/plating/persistence | PlacementSerializer | 正規化座標、角度、スケール、ロック状態を保存・復元、異解像度でも一致。 |
| MAP01 | P1 | src/systems/map | RegionGeometry | 本州・淡路島を別ポリゴン、五国のクリック領域、地図座標変換。 |
| MAP02 | P1 | src/systems/map/exploration | ExplorationService | 地点の訪問条件、季節食材の調達、新地点開放、マップUI情報へ反映。 |
| EVT01 | P1 | src/systems/events | EventEngine | ゲーム状態から宣言的なイベント条件を評価、選択後の報酬を一度だけ適用。 |
| EVT02 | P1 | src/systems/events/dialogue | EventDialogueBridge | 会話選択肢をイベント選択・報酬・地域開放に接続。 |
| ECO01 | P1 | src/systems/economy | ShopSimulation | メニュー・原価・価格・人気・客層・知名度・評判を分離、日次需要と収益計算。 |
| ECO02 | P1 | src/systems/economy/contest | ContestJudge | 大会別の味/見た目/地域性/独創性/原価の重み付けを定義。 |
| DAY01 | P1 | src/core/calendar | GameCalendar | 探索→研究→営業→結果の日次進行を管理、作業中は進行しない。 |
| SAVE01 | P0 | src/systems/save | SaveService | game-state version、IDベース永続化、原子的保存と旧版データ移行。 |
| QA01 | P0 | tools/validate-data | validateAllData | 欠落ID/資産参照/英語キー/イベント整合/12枠/EFXとCH対応のCI。 |
| QA02 | P0 | tests/visual | VisualRegression | 重要3画面と低解像度・英語のレイアウト差分、キャラとEFX位置を検証。 |
| QA03 | P0 | tests/e2e | DialogueEffectScenarios | ！、？、涙、スキップ、ループ、言語変更、再入場、reduced-motionのシナリオ。 |
| QA04 | P0 | tests/property | RecipeAndPlatingProperties | 12枠超過不可、評価決定性、器逸脱なし、ロック位置不変、保存再現。 |
| SYS01 | P0 | src/systems/shell | TitleMenuService | 新規ゲーム、続きから、上書き確認、設定、タイトルへ戻る操作。 |
| TUT01 | P0 | src/systems/tutorial | TutorialService | 会話・調理・改良・地図・購入の操作をコマンド完了と同期して案内。スキップ可能。 |
| TRADE01 | P0 | src/systems/trade | ProcurementService | 食材屋の売買、所持金・在庫の原子的更新と二重適用防止、初心者救済。 |
| BAL01 | P0 | src/systems/balance | BalanceLoader | 食材/技法/器/店舗の実数値を型付きカタログで提供、評価係数を版管理。 |
| SCREEN01 | P0 | src/ui/screens | ScreenController | タイトル・マップ・仕入・制作・試食・図鑑・店・日次結果などの画面ViewModel。 |
| QUEST01 | P1 | src/systems/quests | QuestService | 五国の旅・料理/季節/地域クエストをイベント状態から計算、追跡する。 |
| JOURNAL01 | P1 | src/systems/journal | JournalService | 発見食材・技法・レシピ履歴・改良前後の比較、未発見項目の伏せ表示。 |
| CUSTOMER01 | P1 | src/systems/customers | CustomerService | 客層嗜好・注文・提供判定・反応、営業結果確定を売上エンジンに接続。 |
| AUDIO01 | P1 | src/core/audio | AudioService | 場面別BGM/SE、ミュート、音量、クロスフェード、重複再生/背景停止。 |
| BALSIM01 | P1 | tools/balance-sim | BalanceSimulator | 料理・経済・地域進行を実ドメインルールでヘッドレス再現し、詰みや偏りを検出。 |
| ASSET03 | P0 | tools/assets-pipeline | AssetTool | 立ち絵/料理差分/EFXアトラス/マップマスク/音声素材を検証・最適化。 |
| BUILD01 | P0 | tools/build-release | BuildReleasePipeline | 開発環境/クリーン起動/テスト/リリース検査/ライセンスゲートを整備。 |

## サービス間の接続

- UI→Application：RecipeCommand, DialogueCommand, MapCommandを発行。レシピ完成・会話ライン変更・イベント達成はドメインイベントを発行。
- Dialogue→Effect：line_enter時のexpressionId/effectIdを解析し、EFX素材のロードと再生。会話を早送りしても音声・EFXが残らない。
- Recipe→Plating：食材/器/盛り付け操作後だけ画像合成の状態を更新。料理の採点ロジックを描画に埋め込まない。
- Event→Inventory/Economy：イベントの報酬は冪等性キーで一度だけ付与。
- Save→Domain：IDとデータ版を保存し、データ欠落/更新時はマイグレーションし、復元可能なエラーを返す。
- I18n→UI：nameKey/textKeyでja/enの表示文字列を引き当て。翻訳不足を検証で検出。

## モジュールのDone条件

1. 公開APIと依存方向を守り、型・スキーマ検証がある。
2. ロジックでUI文字列や画像ピクセルを直接参照しない。
3. 主要な境界ケースはfocused単体テストに追加。ブラウザE2Eは代表操作のみ。
4. レンダラ依存サービスは描画/入力のどちらも不透明フルスクリーン領域に依存しない。
5. 新規アセットIDは最新の235件台帳と一致し、素材欠落時の代替挙動が明記される。

## 実装優先度の解釈

P0は最初の垂直試作に必要な範囲、P1は探索/営業/大会などゲームとして広げる段階、P2は将来の拡張。P0にあっても**すべてを一括実装するという意味ではない**。作業分割と具体的な先行順序は [マイルストーン](milestones-testing.md) を参照。
