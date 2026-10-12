# 技術選定（提案・未決定）

現在のリポジトリには実装エンジンがまだ存在しない。以下は**設計判断の候補**で、選定・導入済みを意味しない。

| 選択肢 | 長所 | 注意点 |
|---|---|---|
| Godot 4 + GDScript/C# | ノード・2Dスプライト・AnimationPlayer・UI・入力・多言語・PC配布を一体で扱える | Web向けの複雑なパネルと既存TypeScript系CI資産との共有には調整が必要 |
| TypeScript + PixiJS + DOM/React | 複雑な12スロットUI、マウスドラッグ、Web配布、JSON/日英の検証がしやすい | Canvas/WebGLとDOM間の座標変換・Z順・フォーカス・入力を明示的に設計する必要がある |
| TypeScript + Phaser | 2Dゲームシーン、スプライト、入力・時間演出の仕組みがまとまる | 表層パネルは別UI層との統合またはPhaser UI部品設計が必要 |

**暫定推奨：PC向けWebプロトタイプならTypeScript + PixiJS（2D料理合成/立ち絵） + React/HTML（フォーム/文字/12枠UI） + Vitest + Playwrightの最小E2E**。理由は料理のドラッグ編集と複雑なUI、多言語を継続的に調整しやすいため。これは採用決定ではない。

ただし、Godotを選んでも下記のID形式・ドメイン関数・状態遷移・受入テストは変わらないように設計する。具体的なモジュール名は**責務名**であり、srcへのフォルダ割当は採用エンジンにより変更できる。

## ADR-001の決定項目

- [ ] 対象配布先（Windows PCのみ、macOS、Web、モバイル）
- [ ] 使用エンジン/言語（Godot または TypeScript 系）
- [ ] UI描画方式（完全Canvas、Canvas + DOMハイブリッド）
- [ ] セーブ方式（IndexedDB / ファイル / engine-specific）
- [ ] ブラウザ/PC固有の入力方式とアクセシビリティ
- [ ] アセットパッケージングと配布ライセンスの扱い

選定後にDecision Recordを追記し、プロトタイプで最もリスクの大きい**透過立ち絵の目元EFX位置追従・12具材ドラッグ・JP/EN折返し**を検証する。

## Codex実装前に必須の判断

ADR-001が未決の間はRender/UI/Build環境の特定フレームワークを正式採用したとは書かない。**pure-domainの契約/単体テスト、JSONスキーマと参照検証**は先行できる。必要な判断項目は[Codex引継ぎ](codex-handoff.md)の手順と[BUILD01仕様](gaps/build-release.md)を参照。

設計判断の記録先：[ADR-001 Issue #15](https://github.com/yn217/Ramen_Sim_Hyogo/issues/15)。このIssueが決定されるまで、実装エンジンを選定済みとしない。
