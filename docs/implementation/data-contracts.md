# 型・データ契約（エンジン独立の例）

以下のTypeScriptは**契約の擬似コード**。実装ファイルではない。Godotを採用する場合は同じ構造をDictionary/Resource/C#型に対応させる。

## ID定義とゲーム設定

~~~typescript
type Locale = "ja" | "en";
type AssetId = string;          // CH001, EFX002, ING001 ...
type GameId = string;           // ingredient.*, region.*, dialogue.* etc
type FlavorVector = {
  sweet: number; salty: number; sour: number; bitter: number;
  umami: number; aroma: number; fat: number;
};                                // 規約値: 0..100
interface IngredientDef {
  id: GameId; nameKey: string; regionId: GameId;
  tags: string[]; baseFlavor: FlavorVector;
  costPerServing: number; techniques: GameId[]; visualAssetId: AssetId;
}
interface TechniqueDef {
  id: GameId; nameKey: string; allowedTags: string[];
  modifyFlavor: Partial<FlavorVector>; presentationAssetId?: AssetId;
}
~~~

## レシピと盛り付け

~~~typescript
type DishStyle = "ramen" | "tsukemen" | "mazesoba" | "cold" | "french_plate";
interface PlatingTransform {
  x: number; y: number;        // 器ローカル、正規化座標 (0..1)
  rotationDeg: number; scale: number; locked: boolean;
}
interface ToppingSlot {
  slotId: number;              // 0..11
  ingredientId: GameId;
  techniqueId?: GameId;
  cutId?: GameId;
  portion: number;             // 一食分を基準とする正値
  placement: PlatingTransform;
}
interface RecipeDraft {
  id: GameId; version: number; name: string;
  style: DishStyle; brothId?: GameId; tareId?: GameId;
  aromaOilId?: GameId; noodlesId?: GameId;
  vesselId: GameId; slots: Array<ToppingSlot | null>; // 必ず長さ12
  servingTemperature: "hot" | "cold";
}
interface TasteScores {
  taste: number; texture: number; visual: number;
  novelty: number; regionalIdentity: number; costEfficiency: number;
  diagnostics: Array<{ key: string; severity: number; }>;
  rulesVersion: string;
}
~~~

各配列 slotIdはインデックスと一致し、nullは空欄を意味する。器やソースの使い方が異なる場合も料理形式で表現し、具材上限は一律12（後から解放式にする場合は有効上限と表示12枠を分離）。正規化座標は画像ソースピクセルではなく**器の配置領域**に対して保持する。

## キャラクターと感情アニメ

~~~typescript
interface CharacterSpriteDefinition {
  characterId: string; portraitId: AssetId;
  expressions: Record<string, AssetId>;
  anchors: Record<
    "head_top" | "temple_left" | "temple_right" |
    "eye_left" | "eye_right" | "shoulder_right",
    { x: number; y: number }
  >;
}
interface DialogueLine {
  lineId: string; speakerId: string; textKey: string;
  expressionId?: AssetId; poseId?: AssetId;
  effect?: {
    assetId: AssetId; trigger: "line_start" | "after_text" | "on_choice";
    oncePerLine?: boolean; target?: "speaker" | "dish";
  };
  choices?: Array<{ choiceId: string; textKey: string; nextLineId: string }>;
  nextLineId?: string;
}
interface EmotionEffect {
  id: AssetId; playback: "play_once" | "loop";
  duration_seconds: number; frame_count: number;
  frame_rate: number; attachment: {
    anchor_type: string; offset: { x: number; y: number };
  };
  static_fallback: string; trigger_tags: string[];
}
~~~

## イベント/日付

~~~typescript
interface GameEventDef {
  id: GameId; regionId: GameId;
  condition: { flagsAll?: string[]; season?: string; requiredTags?: string[] };
  dialogueId?: GameId;
  onceKey: string; // イベントID + 開催回ID、報酬の重複防止
  rewards: Array<{ kind: "unlockIngredient" | "unlockTechnique" | "money" | "fame"; id?: string; amount?: number }>;
}
interface GameSave {
  schemaVersion: number; contentVersion: string;
  day: number; season: string; money: number;
  fame: number; reputation: number;
  inventory: Record<GameId, number>; recipes: RecipeDraft[];
  flags: Record<string, boolean>; completedEventKeys: string[];
  currentScene: string; sceneResume?: object;
  settings: { locale: Locale; effectsReducedMotion: boolean };
}
~~~

## コマンドの例

~~~typescript
type GameCommand =
 | { type: "RECIPE_ADD_TOPPING"; slotId: number; ingredientId: GameId }
 | { type: "RECIPE_SET_TECHNIQUE"; slotId: number; techniqueId: GameId }
 | { type: "PLATING_MOVE"; slotId: number; x: number; y: number }
 | { type: "PLATING_AUTO_ARRANGE"; seed: string }
 | { type: "DIALOGUE_ADVANCE"; lineId: string }
 | { type: "DIALOGUE_SKIP" }
 | { type: "LANGUAGE_SET"; locale: Locale }
 | { type: "EVENT_COMPLETE"; eventId: GameId; occurrenceId: string }
 | { type: "DAY_END" };
~~~

GameCommandはスキーマで検証した後Domainへ送る。UI要素はイベントの実装詳細を知らなくてよい。

## データ検証（CI対象）

- EFX001〜EFX024が専用エフェクト台帳と主台帳にすべて存在し、IDが一致。
- CHxxx/EFXxxxとセリフ行の参照が存在。jp/en のtextKeyが揃う。
- 食材と技法の参照が循環・不正状態でない。分量は正でレシピ12枠以内。
- RegionGeometryの描画ポリゴンとヒットマスクが一致し、島と本州が独立。
- セーブのschemaVersionは既知。旧版セーブの移行パスを必須にする。
- 宣言データに任意のJavaScriptコード文字列を埋め込まない。イベント条件は型の付いた演算子で定義。
