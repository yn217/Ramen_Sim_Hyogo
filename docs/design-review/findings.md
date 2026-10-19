# ビジュアル品質レビュー findings

## 2026-10-20 実ブラウザ確認

### 設定画面の初期表示（誤判定を訂正）

- 初期画像: [`settings-production-preview-1600x900.png`](screenshots/live/settings-production-preview-1600x900.png)
- アニメーション完了後: [`settings-production-settled-1600x900.png`](screenshots/live/settings-production-settled-1600x900.png)
- 到達経路: 本番プレビューを起動 → タイトル画面 → 「設定」
- 観察: 初期画像は画面遷移アニメーション（約0.5秒）の途中で、子要素のopacityが低い。アニメーション完了後は文字・スライダー・チェックボックスを正常に読める。
- 判定: 恒常的なコントラスト不具合ではない。初期レビューのP0判定は誤りとして取り消す。
- 改善案: スクリーンショット自動化では画面遷移完了を待つ。将来、初期表示中にも操作を許可する場合は、アニメーション中の可読性も再確認する。
- 必要素材: 新規素材・UI修正は不要。

### 地図反映後の所見

- 地図背景は通常のストーリーマップ導線で表示できる。
- 初回会話中の暗幕と演出帯が地図・地域ノードを覆うため、会話演出の視認性改善を別Issueとして扱う。
- 目標モックアップ: [`story-dialogue-target-v1-koharu-draft.png`](mockups/story-dialogue-target-v1-koharu-draft.png)
- 生成条件: [`story-dialogue-target-v1-koharu-draft.md`](../assets/prompts/story-dialogue-target-v1-koharu-draft.md)
- 状態: draft / 未承認 / 実装未反映
