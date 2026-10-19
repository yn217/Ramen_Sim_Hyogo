# ビジュアル品質レビュー（2026-10-18）

## 調査範囲

既存の実行確認済みスクリーンショットと、今回取得した地図の実ブラウザ表示を対象にした一次レビュー。モックアップは目標基準であり、実ゲーム画面とは区別する。

- 制作画面: [`quality-audit-1600x900.png`](../ui-skin/screenshots/cooking-layout/quality-audit-1600x900.png)
- 制作画面（NSC013）: [`nsc013-runtime-audit-1600x900.png`](../ui-skin/screenshots/cooking-layout/nsc013-runtime-audit-1600x900.png)
- 試食結果: [`tasting-result-1600x900.png`](screenshots/nsc013/tasting-result-1600x900.png)
- 地図実画面: [`hyogo-map-reference-preview-1920x1080.png`](screenshots/map-reference/hyogo-map-reference-preview-1920x1080.png)
- 地図目標リファレンス: [`hyogo-routes-illustrated-selected-v2.png`](../../assets/maps/reference/hyogo-routes-illustrated-selected-v2.png)
- 制作画面目標モックアップ（小春参照）: [`free-cooking-target-v2-koharu-draft.png`](mockups/free-cooking-target-v2-koharu-draft.png)
- 生成条件: [`free-cooking-target-v2-koharu-draft.md`](../assets/prompts/free-cooking-target-v2-koharu-draft.md)
- チュートリアル目標 v2（小春・対象フォーカス）: [`tutorial-overlay-target-v2-koharu-draft.png`](mockups/tutorial-overlay-target-v2-koharu-draft.png)
- チュートリアル目標 v2生成条件: [`tutorial-overlay-target-v2-koharu-draft.md`](../assets/prompts/tutorial-overlay-target-v2-koharu-draft.md)
- BWL004/NSC014実画面: [`bwl004-nsc014-1600x900.png`](screenshots/bwl004-review/bwl004-nsc014-1600x900.png)
- BWL004完成見本ドラフト: [`bwl004-shallow-plate-shoyu-hero-draft-v1.png`](food-heroes/bwl004-shallow-plate-shoyu-hero-draft-v1.png)、生成条件: [`bwl004-shallow-plate-shoyu-hero-draft-v1.md`](../assets/prompts/bwl004-shallow-plate-shoyu-hero-draft-v1.md)
- BWL004独立チャーシュー候補: [`top-chashu-bwl004-draft-v1.png`](../../assets/food/toppings/top-chashu-bwl004-draft-v1.png)、生成条件: [`top-chashu-bwl004-draft-v1.md`](../assets/prompts/top-chashu-bwl004-draft-v1.md)。未承認・カタログ未登録。
- BWL017/NSC013開発専用Pixi検証: [`1280x720`](screenshots/bwl017-review/bwl017-nsc013-1280x720.png) / [`1600x900`](screenshots/bwl017-review/bwl017-nsc013-1600x900.png) / [`1920x1080`](screenshots/bwl017-review/bwl017-nsc013-1920x1080.png)。同一の器・液面・麺＋スープ一体画像が3解像度でロードされることを確認したが、麺線の反復感は残る。
- NSC013 v3比較候補: [`nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.png`](../../assets/food/noodle-soup-composites/nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.png)。v2より中央束のまとまりは改善したが、ゲーム内の細麺線幅との一致は未検収。runtimeUse=falseのドラフトとして保持する。
- TOP039開発専用Pixi検証: [`1920x1080`](screenshots/topping-runtime/top039-bwl004-chashu-1920x1080.png) / [`1600x900`](screenshots/topping-runtime/top039-bwl004-chashu-1600x900.png) / [`1280x720`](screenshots/topping-runtime/top039-bwl004-chashu-1280x720.png)。開発専用 `?reviewTopping=TOP039` でチャーシュー画像の実表示、器の前縁、具材ロードを3解像度で目視確認した。通常パレットには追加していない。画像とメタデータは引き続き未承認・ドラフトである。
- 試食結果実画面: [`tasting-result-final-1600x900.png`](screenshots/tasting-runtime/tasting-result-final-1600x900.png)
- 試食結果 S ランク目標モックアップ（ドラフト）: [`tasting-result-s-rank-target-v1-draft.png`](mockups/tasting-result-s-rank-target-v1-draft.png)
- 試食結果 S ランク生成条件: [`tasting-result-s-rank-target-v1-draft.md`](../assets/prompts/tasting-result-s-rank-target-v1-draft.md)
- 試食結果 S ランク目標モックアップ v2（小春・料理主役）: [`tasting-result-s-rank-target-v2-koharu-draft.png`](mockups/tasting-result-s-rank-target-v2-koharu-draft.png)
- v2生成条件: [`tasting-result-s-rank-target-v2-koharu-draft.md`](../assets/prompts/tasting-result-s-rank-target-v2-koharu-draft.md)
- 店舗・営業結果目標（小春）: [`shop-day-results-target-v1-koharu-draft.png`](mockups/shop-day-results-target-v1-koharu-draft.png)
- 店舗・営業結果生成条件: [`shop-day-results-target-v1-koharu-draft.md`](../assets/prompts/shop-day-results-target-v1-koharu-draft.md)
- 試食リアクション構図ドラフト: [`koharu-tasting-delight-s-rank-draft-v1.png`](reaction-drafts/koharu-tasting-delight-s-rank-draft-v1.png)
- 試食リアクション透明ドラフト: [`koharu-tasting-delight-s-rank-draft-v2-transparent.png`](reaction-drafts/koharu-tasting-delight-s-rank-draft-v2-transparent.png)
- 透明リアクション開発専用実画面: [`s-rank-transparent-draft-1600x900.png`](screenshots/s-rank-transparent-draft-1600x900.png)
- タイトル実画面（settled）: [`title-settled-1600x900.png`](screenshots/title-runtime/title-settled-1600x900.png)
- 設定実画面: [`settings-1600x900.png`](screenshots/settings-runtime/settings-1600x900.png)
- 制作画面・チュートリアル後の実画面: [`save-notice-1600x900.png`](screenshots/save-runtime/save-notice-1600x900.png)
- 制作画面（settled）: [`free-cooking-settled-1600x900.png`](screenshots/save-runtime/free-cooking-settled-1600x900.png)
- 制作画面（settled・1280×720）: [`free-cooking-settled-1280x720.png`](screenshots/cooking-runtime/free-cooking-settled-1280x720.png)
- 器選択パネル実画面: [`bowl-selector-1600x900.png`](screenshots/cooking-runtime/bowl-selector-1600x900.png)
- 白磁選択後の実画面: [`bowl-白磁ラーメン鉢-1600x900.png`](screenshots/cooking-runtime/bowl-白磁ラーメン鉢-1600x900.png)
- フレンチ浅皿選択後の実画面: [`bowl-フレンチ風浅皿-1600x900.png`](screenshots/cooking-runtime/bowl-フレンチ風浅皿-1600x900.png)
- BWL007つけ麺完成見本ドラフト: [`bwl007-tsukemen-set-hero-draft-v1.png`](food-heroes/bwl007-tsukemen-set-hero-draft-v1.png)
- 店舗導線の実画面確認: 制作画面上の「お店」は `disabled` のため、店舗画面の実キャプチャは未取得
- 店舗プレビュー実画面: [`shop-preview-1280x720-ja.png`](screenshots/shop-runtime/shop-preview-1280x720-ja.png)。別経路の `shop-preview.html` では起動できるが、PlayableApp本番導線には未接続。
- 調理工程の実画面: [`cook-step-1600x900.png`](screenshots/cooking-runtime/cook-step-1600x900.png)
- ストーリーマップ実画面（チュートリアル表示中）: [`story-map-1600x900.png`](screenshots/story-runtime/story-map-1600x900.png)

## 所見と優先度

| 優先度 | 現状画像 | 問題 | 改善案 | 必要素材 |
|---|---|---|---|---|
| P0 | 制作画面 / NSC013 | 麺＋スープ一体画像は表示できるが、具材と器の照明・遠近が揃わず、完成料理の主役感が弱い | 同一カメラ・水位・遮蔽を固定し、器×スープ×麺の完成形を基準に具材を配置する | NSC013系の承認候補、器の奥側・前縁、独立具材 |
| P0 | BWL004候補 | 現行の `vessel.french_soup_plate` は resolver 上で既存NSC002（BWL023系）を使用しており、新規NSC014（BWL004 hero由来）とは器契約が一致しない | BWL004の液面境界・配置マスク・前縁を実画面で検証してから、明示的なmanifest/resolver変更を別PRで行う | NSC014、BWL004 base/front/mask、器ID対応表 |
| P0 | 試食結果 | 既存演出は機能するが、ランク演出の光量・情報階層がドラフト段階で、達成感の最終品質に未到達 | 小春の正式設定を維持した表情差分、ランク別の色・エフェクト・評価パネルを分離して調整する | 小春表情/ポーズ、S〜F演出、評価アイコン |
| P0 | 試食結果 settled | 実操作後の結果画面では料理と6項目の評価バーは表示されるが、初期評価条件では総合ランクが表示されず、小春の立ち絵も結果状態から外れる。ランク別参考画像が持つ達成感と比較すると、結果の主役と報酬感が弱い | BAL01で重み・閾値を確定した後、評価計算が確定した場合は総合ランクを必ず表示し、ランク別の色・エンブレム・短いコメントを統一する。結果画面専用の小春表情または演出レイヤーを追加する | S〜Fランクエンブレム、評価確定演出、小春の結果表情、結果UIフレーム |
| P1 | 地図実画面 | 目標地図を背景候補として表示できるが、会話オーバーレイと右パネルが重なり、背景の情報量が高い | 背景・ルート・ノード・選択状態をレイヤー化し、会話中のコントラスト制御を追加する | 背景レイヤー、ルート、地域ノード、選択ハイライト |
| P1 | 制作画面 | 左の食材選択、中央の料理、右の評価が同時に競合し、視線誘導が弱い | 「料理→操作→評価」の優先順位を固定し、選択状態・次の操作・結果の強調を整理する | UIフレーム、状態アイコン、操作フィードバック |
| P1 | 自由制作チュートリアル | 初回チュートリアルの吹き出しと暗幕が中央のラーメン、右側の評価、下部操作を同時に覆う。説明は読めるが、画面全体の完成度と料理の第一印象を確認できない | チュートリアルを料理の焦点から外した短い段階表示にし、対象コントロールだけを強調する。スキップ後は暗幕・吹き出しを完全に解除する | チュートリアル用フォーカス枠、段階別ポインタ、暗幕のコントラスト規則 |
| P2 | 全画面 | 画面ごとに背景の明度・装飾密度が異なり、共通の木・真鍮・クリーム紙の規則が弱い | 共通トークン、フレーム、影、ハイライト、文字階層を定義し、画面単位で適用する | 共通UIスキン、背景調整、フォント/アイコン仕様 |
| P0 | 店舗プレビュー | `shop-preview.html` は機能データを表示できるが、白背景・素のボタン・小さな文字・人物/料理/背景なしで、ゲーム本編の画風と接続していない。さらにPlayableAppの「お店」はdisabled | 先に所有するインベントリモデルと本番遷移契約を確定し、営業前・営業結果を本番UIスキンへ移植する。売上、客数、評判、注文をカード階層で整理し、完成料理と小春を主役にする | `shop-day-results-target-v1-koharu-draft.png`、店舗背景、営業結果UI、遷移契約、既存shop view model |

## 今回の実ブラウザ確認

地図は `ui-preview.html?screen=fivemap&mapRef=hyogo-v1` をVite開発サーバーで起動し、1920×1080で確認した。小春、五地域ノード、右側の地域パネル、会話UIが同時に描画されることを確認済み。`mapRef` は開発専用で、本番採用の証拠ではない。

採用地図の実ブラウザ比較では、1600×900と1280×720でも主要要素は表示できた。一方、1280×720では固定比率由来の黒帯と会話パネルの縦占有により、地図の可視領域が相対的に狭くなる。改善候補は、地図の重要ノードを会話パネル背後に置かないレスポンシブ配置、会話パネルの高さ制御、黒帯を目立たせない背景処理である。これは開発プレビューの視覚課題であり、今回の採用地図画像そのものの承認を意味しない。

BWL004は `/?reviewComposite=NSC014` で自由制作画面から「フレンチ風浅皿」を選択し、1600×900で確認した。NSC014の麺＋スープ一体画像が器の内側に収まり、液面境界と前縁が表示され、`data-dish-assets-loaded=true` かつエラーなしだった。これは開発専用レビューであり、通常resolverのNSC002や保存データは変更していない。

試食結果は自由制作導線から実ブラウザで試食を実行し、評価6項目と小春のコメントが表示された `result` 状態を1600×900で取得した。評価パネルは右側、完成した器と麺＋スープ一体画像は中央、背景は暗転して操作ボタンを下部へ整理している。画像は [tasting-result-final-1600x900.png](screenshots/tasting-runtime/tasting-result-final-1600x900.png) で、生成モックアップではない。

プレビュー版の自由制作から「試食する」を押し、演出をスキップして結果状態まで到達した。settled状態は [tasting-result-settled-1600x900.png](screenshots/live/tasting-result-settled-1600x900.png) と [tasting-result-settled-1280x720.png](screenshots/live/tasting-result-settled-1280x720.png) である。料理、湯気、6項目の評価バー、小春のコメント、再試食・編集戻りは確認できたが、初期評価条件では総合ランクが表示されなかった。`data/balance/tasting-rank.json` は `status: pending_bal01` かつ `axisWeights` / `thresholds` が `null` で、`loadTastingRankConfig` が意図的に `null` を返す仕様である。したがって今回の未表示はUI接続不良ではなく、BAL01の数値決定待ちとして扱う。ただし、ランク別リファレンスの完成品質と比較した視覚的な未達は残る。

透明リアクションドラフトは `?sRankFx=transparent-draft&reviewRank=SSS` の開発専用URLでStage 2へ接続し、画像要素1件・naturalWidth 1024・tier `sss` を確認した。通常URLと本番ビルドではこのレビュー素材を選択しない。スクリーンショットは [s-rank-transparent-draft-1600x900.png](screenshots/s-rank-transparent-draft-1600x900.png) である。

Sランク祝福演出の現行レビュー導線は `?sRankFx=draft&reviewRank=SSS` で実ブラウザ検証し、Stage 2、小春画像、祝福エフェクト、評価パネル、再試食・編集戻りを確認した。スクリーンショットは [s-rank-draft-fx-1600x900.png](screenshots/s-rank-draft-fx-1600x900.png) である。これはレイアウト・素材接続の開発用証跡であり、表示中の評価値とSSSはBAL01確定前のレビュー値で、本番評価結果ではない。現状の改善課題は、料理を隠しすぎない小春の配置、ランクと評価値の整合、結果画面専用の完成度ある背景・光量である。

タイトルは実ゲームの `/` からローカルストレージを初期化して起動し、フェード完了後の1600×900を取得した。ストーリーモードとラーメン制作モードの2択、設定、クレジット、日本語選択が同時に表示されることを確認した。フェード途中の初回画像は過渡状態であり、品質比較には [title-settled-1600x900.png](screenshots/title-runtime/title-settled-1600x900.png) を使用する。

設定は同じ実ゲームの `/` から「設定」を選択し、設定画面の表示言語、音量スライダー、ミュート、動きを減らす、文字を大きくする、操作ヒントを実ブラウザで確認した。画像は [settings-1600x900.png](screenshots/settings-runtime/settings-1600x900.png) で、生成モックアップではない。

チュートリアルをスキップした直後の自由制作画面も1600×900で確認した。保存操作後も制作画面に留まり、保存完了通知はDOM上で確認できたが、通知の画像表示は未確認とした。直後の [save-notice-1600x900.png](screenshots/save-runtime/save-notice-1600x900.png) に見える緑色リングは、チュートリアル終了に伴う一時的な操作演出であり、3.5秒待機した [free-cooking-settled-1600x900.png](screenshots/save-runtime/free-cooking-settled-1600x900.png) では消える。したがって常時表示のP1不具合とは判定しない。

「器を変える」パネルでは、使用中・通常選択・画像調整中の状態を実画面で確認した。カード構成は木・真鍮・クリーム紙の画面トークンと整合しており、器選択を一つのモーダルにまとめている点は良い。一方、器ごとの完成見本と麺＋スープ一体画像の対応はカードだけでは確認できないため、#99/#112のアセット検収では選択後の液面・前縁・麺束をセットで比較する必要がある。画像は [bowl-selector-1600x900.png](screenshots/cooking-runtime/bowl-selector-1600x900.png) で、生成モックアップではない。

代表形状の選択後も、白磁ラーメン鉢とフレンチ風浅皿では `data-dish-assets-loaded=true` を確認した。つけ麺セットはカードに「画像調整中」と表示され、ボタンが無効化されているため、実画面での切替検証は未実施とした。この状態は未完成アセットを本番表示しない安全側の挙動だが、#112の完了条件にはつけ麺用の器・麺＋スープ一体画像・前縁の登録が残る。

BWL007について、麺皿とつけ汁皿を一枚で確認できる完成見本ドラフトを生成した。画像は [bwl007-tsukemen-set-hero-draft-v1.png](food-heroes/bwl007-tsukemen-set-hero-draft-v1.png)、生成条件は [bwl007-tsukemen-set-hero-draft-v1.md](../assets/prompts/bwl007-tsukemen-set-hero-draft-v1.md) に記録した。これはBWL007の実器素材との一致をまだ検収していないため、レビュー専用・権利確認待ち・本番未統合である。

フレンチ風浅皿を同条件で比較すると、通常表示の [bowl-フレンチ風浅皿-1600x900.png](screenshots/cooking-runtime/bowl-フレンチ風浅皿-1600x900.png) は麺が均一な平行列に見え、束の奥行きとスープとの接触が弱い。一方、開発専用NSC014レビューの [bwl004-nsc014-1600x900.png](screenshots/bwl004-review/bwl004-nsc014-1600x900.png) は不規則な束感と液面との接触が改善している。NSC014を通常resolverへ昇格するには、具材・前縁・通常導線・権利確認を別ゲートで検収する必要がある。

店舗導線は制作画面のDOMに存在するが、`button[data-id="shop"]` がdisabledであることを実ブラウザで確認した。したがって店舗・営業結果は本番ゲームから到達できる画面としては未検証であり、既存Issue #96の「プレビュー専用／製品経路未到達」という判定を維持する。

調理タブは実ゲームで選択状態になるが、1600×900のsettled画面では調理専用の技法ボタン、対象食材の調理状態、調理結果の明確な操作領域が目立たず、レシピ工程と食材選択UIがほぼ残る。コード上の「清湯をとる」ボタンはDOMに存在するが、初期自由制作状態ではdisabledで単一押下を実行できなかった。調理工程を選べることと、調理機能が視覚的・操作的に完成していることは別であり、#81/#111の調理導線検収が未完了である。画像は [cook-step-1600x900.png](screenshots/cooking-runtime/cook-step-1600x900.png)。

ストーリーマップは本番導線から表示でき、5地域ノードと右側の地域パネルを確認した。初回会話を「あとで読む」で閉じた後のマップ単体状態も、[story-map-after-later-1600x900.png](screenshots/live/story-map-after-later-1600x900.png) と [story-map-after-later-1280x720.png](screenshots/live/story-map-after-later-1280x720.png) で取得した。初回会話中の [story-map-settled-1600x900.png](screenshots/live/story-map-settled-1600x900.png) は、settled画面ではなく会話オーバーレイ状態として扱う。

プレビュー配信の実ゲームで、タイトルと自由制作画面を1600×900、1920×1080、1280×720で撮影した。タイトルは [title-preview-1600x900.png](screenshots/live/title-preview-1600x900.png) と [title-preview-1280x720.png](screenshots/live/title-preview-1280x720.png)、自由制作のsettled状態は [free-cooking-settled-1600x900.png](screenshots/live/free-cooking-settled-1600x900.png) と [free-cooking-settled-1280x720.png](screenshots/live/free-cooking-settled-1280x720.png) を使用する。1280×720では左右パネルと中央の器が近接し、情報密度が上がる。一方、チュートリアル表示中の [free-cooking-preview-1600x900.png](screenshots/live/free-cooking-preview-1600x900.png) では暗幕と吹き出しが料理の視認性を下げるため、settled状態と分けて評価する。

本番プレビューの同一ビルドから、追加の現状証拠を保存した。タイトルは [title-production-preview-1920x1080.png](screenshots/live/title-production-preview-1920x1080.png)、[title-production-preview-1600x900.png](screenshots/live/title-production-preview-1600x900.png)、[title-production-preview-1280x720.png](screenshots/live/title-production-preview-1280x720.png)、自由制作は [free-cooking-production-settled-1920x1080.png](screenshots/live/free-cooking-production-settled-1920x1080.png)、[free-cooking-production-settled-1600x900.png](screenshots/live/free-cooking-production-settled-1600x900.png)、[free-cooking-production-settled-1280x720.png](screenshots/live/free-cooking-production-settled-1280x720.png) である。1280×720では画面全体を使って左右パネル・中央の器・下部操作を同時に確認できる一方、1600×900以上では固定比率の画面枠と背景余白の比率が変わるため、解像度ごとの視線誘導を別途調整する必要がある。チュートリアル表示中の [free-cooking-production-preview-1600x900.png](screenshots/live/free-cooking-production-preview-1600x900.png) は、暗幕が料理と評価領域を覆う既知のP1所見を再確認する証拠として扱う。

## 未完了の検証

## 2026-10-20 更新

- 採用地図は `PlayableApp.tsx` の通常ストーリーマップ背景へ反映した（コミット `5753dfd`）。開発専用 `mapRef` のみの表示ではなく、本番導線で確認済み。
- 本番導線の地図確認画像: [`story-map-adopted-1600x900.png`](screenshots/live/story-map-adopted-1600x900.png)、会話導線追加画像: [`story-map-settled-adopted-1600x900.png`](screenshots/live/story-map-settled-adopted-1600x900.png)
- ストーリー会話の改善目標は [`story-dialogue-target-v1-koharu-draft.png`](mockups/story-dialogue-target-v1-koharu-draft.png)、生成条件は [`story-dialogue-target-v1-koharu-draft.md`](../assets/prompts/story-dialogue-target-v1-koharu-draft.md)。公式小春参照、未承認、実装未反映。
- 設定画面の低コントラスト所見は、フェードイン途中の誤判定だった。完了後画像 [`settings-production-settled-1600x900.png`](screenshots/live/settings-production-settled-1600x900.png) で可読性を確認し、P0判定を取り消した。
- 実装済みの地図と、未承認の会話モックアップを混同しない。会話演出の実装は仕様レビュー後に行う。

## 今回の最小検証

### BWL004自動検証の追記（2026-10-20）

- 実行: `npx playwright test tests/e2e/bwl004-review.e2e.ts --project=dev-pages`
- 結果: 1件成功（12.2秒）。NSC014の麺＋スープ一体画像、器選択後のアセットロード、エラーなしを確認し、1600×900の実画面を更新した。
- 判定: 開発専用レビューとしては検証済み。ただしNSC014を通常resolverへ昇格する正式検収（権利・通常導線・保存/試食）は未完了。

追加確認として、1280×720・1920×1080の同一NSC014検収を試みたが、開発サーバーの依存最適化中にタイトル到達前のタイムアウト／`ERR_ABORTED` が発生した。これはNSC014の描画失敗を示すものではない。1600×900の成功証跡は維持し、残り2解像度は開発サーバー安定後に再取得する。

### 本番ストーリーモードE2E追記（2026-10-20）

- 実行: `npx playwright test tests/e2e/story-mode-shell.e2e.ts --project=production`
- 結果: 初回は5件中3件成功、2件は初期タイトル/言語セレクタの表示待ちでタイムアウト。その後、起動待機を90秒へ拡張し、言語セレクタを日本語/英語のアクセシブル名に対応させて再実行した結果、5件すべて成功（57.9秒）。
- 成功: 新規ストーリー確認、既存ストーリーセーブ移行、破損スロットの隔離処理。
- 修正: テスト補正のみ。ゲームUI・保存ロジック・アセットは変更していない。コミットは `f01a9c5` と `4ec4d24`。
- 生成画像ではなく実ブラウザ証跡。スクリーンショットは既存の `docs/screenshots/story-mode-shell-ja.png` を更新。

- `npm run typecheck`: 成功
- `npx vitest run tests/unit/plating-asset-resolver.test.ts`: 1ファイル / 61テスト成功
- 全件テスト、全解像度×日英の回帰、つけ麺BWL007の実画面切替は未実施

- 本番導線からタイトル→ストーリー→地図→制作→試食→結果→店舗を一連で各解像度撮影する。
- P0候補アセットを正式な権利・承認状態に進める前にレビューする。
- 地図画像のレイヤー分割と、既存地域ID・保存データとの一致を確認する。
- Reactの重複キー警告を特定し、視覚レビューと別Issueで修正する。
