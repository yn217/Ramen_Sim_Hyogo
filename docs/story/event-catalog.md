# ストーリー・イベント一覧（36件）

この一覧は [story-events.json](../../data/events/story-events.json) のイベントIDと前提条件に対応する。イベント名と本文は `locales/ja/story.json` / `locales/en/story.json` に収録、会話ノードは `data/dialogues/story-dialogues.json` を参照する。

- main 16件：序章3＋五国各2＝10＋終章3
- side 5件：地域の寄り道
- cooking 5件：料理失敗の改善ヒント
- character 5件：仲間との交流
- seasonal 5件：季節・祭り

| ID | 種類 | 地域ID | 完了前提 | 目標タイプ | 繰返し |
|---|---|---|---|---|---|
| PRO001 | main | region.aoko | — | dialogue_complete | once |
| PRO002 | main | region.aoko | PRO001 | dialogue_complete | once |
| PRO003 | main | region.aoko | PRO002 | dialogue_complete | once |
| AW001 | main | region.shionagi | PRO003 | dialogue_complete | once |
| AW002 | main | region.shionagi | AW001 | dialogue_complete | once |
| HA001 | main | region.shirashio | PRO003 | dialogue_complete | once |
| HA002 | main | region.shirashio | HA001 | dialogue_complete | once |
| SE001 | main | region.aoko | PRO003 | dialogue_complete | once |
| SE002 | main | region.aoko | SE001 | dialogue_complete | once |
| TA001 | main | region.setsurei | PRO003 | dialogue_complete | once |
| TA002 | main | region.setsurei | TA001 | dialogue_complete | once |
| TB001 | main | region.suishin | PRO003 | dialogue_complete | once |
| TB002 | main | region.suishin | TB001 | dialogue_complete | once |
| FIN001 | main | region.aoko | AW002, HA002, SE002, TA002, TB002 | dialogue_complete | once |
| FIN002 | main | region.aoko | FIN001 | contest_entry | once |
| FIN003 | main | region.aoko | FIN002 | dialogue_complete | once |
| SIDE001 | side | region.shionagi | AW001 | dialogue_complete | once |
| SIDE002 | side | region.shirashio | HA001 | dialogue_complete | once |
| SIDE003 | side | region.aoko | SE001 | dialogue_complete | once |
| SIDE004 | side | region.setsurei | TA001 | dialogue_complete | once |
| SIDE005 | side | region.suishin | TB001 | dialogue_complete | once |
| COOK001 | cooking | region.aoko | AW001 | recipe_experiment | once |
| COOK002 | cooking | region.aoko | AW002 | recipe_experiment | once |
| COOK003 | cooking | region.aoko | HA001 | recipe_experiment | once |
| COOK004 | cooking | region.aoko | PRO003 | recipe_experiment | once |
| COOK005 | cooking | region.aoko | PRO002 | recipe_experiment | once |
| REL001 | character | region.aoko | PRO002 | dialogue_complete | once |
| REL002 | character | region.aoko | AW002 | dialogue_complete | once |
| REL003 | character | region.aoko | AW002 | dialogue_complete | once |
| REL004 | character | region.aoko | SE002 | dialogue_complete | once |
| REL005 | character | region.aoko | FIN001 | dialogue_complete | once |
| SEA001 | seasonal | region.shionagi | AW001 | dialogue_complete | seasonal |
| SEA002 | seasonal | region.shionagi | AW002 | dialogue_complete | seasonal |
| SEA003 | seasonal | region.suishin | TB002 | dialogue_complete | seasonal |
| SEA004 | seasonal | region.setsurei | TA001 | dialogue_complete | seasonal |
| SEA005 | seasonal | region.aoko | FIN001 | dialogue_complete | seasonal |

## 発生ルール

1. 未訪問でも五国のマップ上の位置は分かる。序章終了後にすべての地域への移動を解放する。
2. 地域の1話目はPRO003完了で開放、2話目はその地域の1話目完了で開放。
3. 本編最終章FIN001は AW002/HA002/SE002/TA002/TB002 完了のみで判定（寄り道・季節イベントは任意）。
4. FIN002は実際の料理を出品する操作が必要、FIN003は大会の評価結果に応じた短い分岐会話の後に進む。
5. 全イベントの報酬は指定された完了条件を満たしたとき**一度だけ**付与。季節イベントは開催回キーを用いて一度。
6. 料理練習イベントは「失敗した」セリフを**プレイヤーの料理成果の否定に使わない**。料理結果で高評価なら代替会話に切替える仕様を検討する。

## ストーリー量の管理

本編の進行は料理操作・探索を挟んでゆっくり。1イベントの会話は短め、調理ヒントは実際のUI操作に誘導する。新規イベントはイベントIDを付け、ja/en文字列が揃うまで完成扱いにしない。

未決：ゲーム内日付の数え方、NPC立ち絵の追加制作、季節イベント日程、レシピ点数閾値、店舗営業との正確な接続。
