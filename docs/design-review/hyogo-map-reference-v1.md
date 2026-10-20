# 兵庫五国マップ リファレンス v1

## 採用方針

ユーザー提供の地図画像を、ラーメン製作ゲームの兵庫五国マップの目標リファレンスとして採用する。既存のマップ画面・地域ID・解放順・イベント進行を変更せず、背景表現とルート表現の基準として扱う。

- 素材: [`hyogo-routes-illustrated-selected-v2.png`](../../assets/maps/reference/hyogo-routes-illustrated-selected-v2.png)
- サイズ: 1672×941 / 16:9
- 状態: selected reference / story-map background integrated; route/node overlay remains data-driven review scope
- 作成元: ユーザー提供画像
- 画像内の地名・ルート・装飾は視覚参考。ゲーム内のテキストとノードは既存データおよびDOM/SVGで管理する。

## 採用する視覚要素

- 和紙・金箔風の外周と雲文様
- 山、城下町、港、田園、島しょ部を一枚の旅景として見せる構図
- 金色のルートと円形ノードによる五国巡回の視認性
- 海・山・城下町・港の色差による地域識別
- 既存の小春、地域ノード、イベントパネルを重ねられる余白

## 実画面レビュー

- レビュー用URL: `http://127.0.0.1:5201/ui-preview.html?screen=fivemap&lang=ja&save=map-review-20261018&mapRef=hyogo-v1`
- 実行条件: Vite開発サーバー、1920×1080、`mapRef=hyogo-v1` を指定した開発専用表示
- 実画面: [`hyogo-map-reference-preview-1920x1080.png`](screenshots/map-reference/hyogo-map-reference-preview-1920x1080.png)
- 本番導線確認: [`story-map-adopted-1600x900.png`](screenshots/live/story-map-adopted-1600x900.png)
- 確認内容: ユーザー提供の地図をストーリーマップの通常背景へ設定し、既存の小春、五地域ノード、右側の地域パネル、会話UIを同じ導線で表示する。
- 追加所見: 初回会話中は演出帯と暗幕が地図の一部を覆うため、地図の視認性改善は会話演出の改善仕様と分離して検討する。
- 未確認: 本番導線からの正式採用、レイヤー分割、地図上のルートと既存ノードの完全一致、権利承認。

## 実装制約

- このPNGは地図の背景レイヤーとして採用する。ただし、ルート、地域ノード、選択ハイライト、情報パネルは既存のデータ/UIレイヤーで描画し、画像全体をUIとして扱わない。
- 実装時は背景、ルート、地域ノード、選択ハイライト、情報パネルを分離し、既存の地域IDと5地域自由順を維持する。
- 既存のマップSVG・イベント進行・保存データを破壊しない。
- この登録は画像の採用候補を確定したもので、配布権利・最終アセット承認を意味しない。

## 登録履歴

- v2: ユーザー指定画像を採用参照として追加。既存の v1 ドラフトは比較用に保持する。
- v3: `PlayableApp.tsx` の通常ストーリーマップ背景へ設定。地域進行・保存・ノード表示は既存実装を維持。

- 会話導線中の追加確認: [story-map-settled-adopted-1600x900.png](screenshots/live/story-map-settled-adopted-1600x900.png)
