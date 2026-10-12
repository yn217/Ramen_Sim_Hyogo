# AUDIO01 — BGM・SE・ミキサー（P1）

**責務:** `assets/audio/bgm`/`assets/audio/sfx` で管理する素材を、場面遷移とUI/調理の状態変化に合わせて制御する。立ち絵EFX・調理CFXは**描画演出**であり、音声の再生は独立ポート。

## 音声の系統

- BGM: title, map, cooking, harbor, mountain, festival, results。シーン遷移でクロスフェード、同じ曲を繰り返し先頭から再生しない。
- SE: button_confirm, button_cancel, ingredient_pick, slot_drop, pot_bubble, roast, oil_swirl, taste, recipe_complete, alert（音なしでも意味が分かる表示）。
- Voice: 初期版は音声なしでも動く。将来ボイス追加する際にDialogueRunnerのlineIdを同期させるが、**会話送りを音声再生終了待ちにしない**。
- Volume buses: master, bgm, sfx, voice。ミュート、0..1の音量、安全な最大同時発音数。

## APIと処理ルール

```ts
type AudioCue={id:string;kind:"bgm"|"sfx"|"voice";assetId:string;bus:string;
 priority:number;cooldownMs?:number;loop?:boolean};
interface AudioService {
 play(cueId:string,opts?:{ownerScene?:string;onceToken?:string}):{stop():void};
 transitionBgm(nextCueId:string,durationMs:number):void;
 setVolume(bus:"master"|"bgm"|"sfx"|"voice",value:number):void;
 pauseForBackground(isBackground:boolean):void;
 disposeScene(sceneId:string):void;
}
```

音声ファイルは既存`ASSET01`から読み込む。効果音の多重発火/ドラッグ中の連打はcue cooldownで抑制。画面離脱時の所属BGM/SEを解放。ユーザー操作前のWebブラウザ自動再生制限を考慮し、再生できなくてもUI/進行をブロックしない。

## 台詞・調理CFXへのマッピング

- `CFX002` 投入成功→短いslot_drop SE、`CFX003` 不正→柔らかいalert SE（文言必須）。
- `CFX006` 沸騰→ループSEだが停止トークン/上限あり。背景タブやシーン移動で止める。
- `CFX024` 完成→短い祝福音。料理の味の良し悪しを音だけで伝えない。
- 会話EFX009のきらきらSEは控えめにし、毎行で重ね掛けしない。
- 季節イベントと通常マップBGMは場面側に所有権を分け、イベント終了後に以前の曲へ戻る。

## 受入条件

- [ ] BGM切替で突然2曲が鳴り続けない。無音環境でもゲーム進行可能。
- [ ] 同じボタンの長押し/再入場でSEが大量に重ならない。
- [ ] BGM/SFX音量が設定で変化し、再起動・ロード後に保持。
- [ ] スキップ・会話中断・ブラウザ背景移行で所有音声が停止/抑制。
- [ ] 音声ファイル未制作でもプレースホルダー/無音で画面操作が続けられる。

## 合成音声キャスト5人との接続

使用する声の配役は[data/voices/casting.json](../../../data/voices/casting.json)を参照。音声ソフト所有だけでは利用権が決まらないため、録音/配布開始前に[ライセンス確認](../../assets/voice-cast-licensing.md)を実施。セリフは現在テキストのみ。音声未制作ならテキストで継続し、VOICE busやシーン停止ロジックは将来実装。
