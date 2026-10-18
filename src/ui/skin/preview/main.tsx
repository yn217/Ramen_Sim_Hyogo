import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { CookingScreenPreview } from "./CookingScreenPreview.js";
import { TitleScreen } from "../title/TitleScreen.js";
import { makeTitleT, type TitleLocale } from "../title/strings.js";
import type { PreviewLang } from "./preview-strings.js";
import { QuestLog } from "../map/QuestLog.js";
import { buildQuestLogViewModel, type StoryEventLike } from "../../screens/quest-log-view-model.js";
import storyEvents from "../../../../data/events/story-events.json" with { type: "json" };
import storyJa from "../../../../locales/ja/story.json" with { type: "json" };
import storyEn from "../../../../locales/en/story.json" with { type: "json" };
import { Journal } from "../map/Journal.js";
import { buildJournalViewModel } from "../../screens/journal-view-model.js";
import { JournalService, type JournalKind } from "../../../systems/journal/journal-service.js";
import ingredientCatalog from "../../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueCatalog from "../../../../data/techniques/catalog.prototype.json" with { type: "json" };
import regionData from "../../../../data/regions/story-regions.json" with { type: "json" };
import uiJa from "../../../../locales/ja/ui.json" with { type: "json" };
import uiEn from "../../../../locales/en/ui.json" with { type: "json" };
import { createLocalStoragePort, STORY_MAP_SAVE_KEY } from "../../screens/story-map-session.js";
import { StoryMapController } from "../map/StoryMapController.js";
import { EventBanner, RegionInfoPanel } from "../map/FixedPanels.js";
import { DialogueBox } from "../hud/DialogueBox.js";
import { Hud } from "../hud/Hud.js";
import { TopMenuTabs } from "../hud/TopMenuTabs.js";
import { SpriteButton } from "../primitives.js";
import { createHudTranslate } from "../hud/strings.js";
import { StoryKitchenPanel } from "../map/StoryKitchenPanel.js";
import { GameSessionStoryProgressPort } from "../../screens/game-session-story-progress-port.js";
import { StoryMapSession, type StoryMapSessionEvent } from "../../screens/story-map-session.js";
import type { RegionalSeasonData } from "../../../systems/map/regional-seasons.js";
import { loadContestDefinitions } from "../../../systems/economy/contest-data.js";
import contestData from "../../../../data/contests/contests.json" with { type: "json" };
import seasonData from "../../../../data/map/region-seasonal-ingredients.json" with { type: "json" };
import { prototypeCatalog, prototypeRecipes, prototypeRules } from "../../cooking/prototype-data.js";
import "./cooking-preview.css";
import "../../fx/fx.css";

const storyImgs = import.meta.glob(["../../../../assets/backgrounds/bg001.png", "../../../../assets/characters/portraits/ch001/*.png"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const storyBg = Object.entries(storyImgs).find(([k]) => k.endsWith("bg001.png"))?.[1];
const storyPortrait = Object.entries(storyImgs).find(([k]) => k.includes("ch001"))?.[1];
const px = (n: number) => `calc(var(--u) * ${n})`;

/** Story/dialogue composition after the second mockup: date + top menu + money, portrait, name tab, text box, skip. */
function StoryPreview({ lang }: { lang: PreviewLang }) {
  const ht = createHudTranslate(lang);
  const ja = lang === "ja";
  return (
    <div style={{ position: "relative", width: px(1920), height: px(1080), overflow: "hidden", background: "#2a1c12" }}>
      {storyBg ? <img src={storyBg} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : null}
      {storyPortrait ? <img src={storyPortrait} alt="" style={{ position: "absolute", left: px(40), top: px(60), width: px(760) }} /> : null}
      <div style={{ position: "absolute", left: px(40), top: px(24) }}><Hud day={12} phase="morning" money={12340} t={ht} plateWidth={330} /></div>
      <div style={{ position: "absolute", left: px(1010), top: px(14), }}>
        <TopMenuTabs labels={ja ? { map: "マップ", cooking: "料理", shop: "お店", festival: "イベント" } : { map: "Map", cooking: "Cook", shop: "Shop", festival: "Events" }} />
      </div>
      <div style={{ position: "absolute", left: px(410), top: px(800) }}>
        <DialogueBox speaker={ja ? "六花" : "Rikka"} t={ht} width={1280} height={230}
          text={ja ? "今日は潮凪諸島の玉ねぎと白塩海岸のタコで、新しいラーメンを作ってみよう！" : "Today let's make a new ramen with Shionagi onions and Shirashio octopus!"} />
      </div>
    </div>
  );
}


const params = new URLSearchParams(location.search);

function TitlePreview({ lang, setLang }: { lang: TitleLocale; setLang: (l: TitleLocale) => void }) {
  const [hasSave, setHasSave] = useState(params.get("save") === "1");
  return (
    <div style={{ background: "#2a1a0e" }}>
      <TitleScreen t={makeTitleT(lang)} locale={lang} reducedMotion={false}
        onSettingsChange={(s) => { setLang(s.locale); }}
        hasStorySave={hasSave} hasCookingSave={hasSave}
        onStartStory={() => setHasSave(true)} onContinueStory={() => undefined}
        onStartCooking={() => setHasSave(true)} onContinueCooking={() => undefined} />
    </div>
  );
}

function QuestPreview({ lang }: { lang: PreviewLang }) {
  const dict = (lang === "ja" ? storyJa : storyEn) as Record<string, string>;
  const [completed, setCompleted] = useState<string[]>(["PRO001"]);
  const [tracked, setTracked] = useState<string | null>("quest.PRO002");
  const events = (storyEvents as { events: StoryEventLike[] }).events;
  const vm = buildQuestLogViewModel(events, { completedEventIds: completed, visitedRegionIds: [], submittedContestIds: [], recipeActions: [] }, (k) => dict[k] ?? k, tracked);
  const ja = lang === "ja";
  return (
    <div style={{ background: "#2a1a0e", width: px(1920), height: px(1080), display: "grid", placeItems: "center", overflow: "hidden", position: "relative" }}>
      <QuestLog vm={vm} width={940} labels={ja ? { title: "クエスト", complete: "達成", available: "受注可", locked: "未開放", tracking: "追跡中", track: "追跡" } : { title: "Quests", complete: "Done", available: "Available", locked: "Locked", tracking: "Tracking", track: "Track" }}
        onTrack={(id) => setTracked(id)} />
      {/* Demo-only: completing a quest (tracking itself never completes anything; a completed quest is no longer "tracked"). */}
      <button type="button" data-role="quest.preview-complete" disabled={!vm.tracked} style={{ position: "absolute", right: px(30), bottom: px(30), font: "inherit", fontSize: px(26), padding: `${px(8)} ${px(20)}` }}
        onClick={() => { if (tracked) { const evId = tracked.replace("quest.", ""); setCompleted((c) => (c.includes(evId) ? c : [...c, evId])); } }}>{ja ? "追跡中を達成にする" : "Complete tracked"}</button>
    </div>
  );
}

function JournalPreview({ lang }: { lang: PreviewLang }) {
  const dict = { ...((lang === "ja" ? uiJa : uiEn) as Record<string, string>), ...((lang === "ja" ? storyJa : storyEn) as Record<string, string>) };
  const [kind, setKind] = useState<JournalKind | "all">("all");
  const ingredients = ((ingredientCatalog as unknown as { ingredients: { id: string }[] }).ingredients).map((i) => ({ id: i.id, nameKey: `story.item.${i.id.replace("ingredient.", "ingredient.")}`, tags: [] as string[] }));
  const techniques = ((techniqueCatalog as unknown as { techniques: { id: string }[] }).techniques).map((x) => ({ id: x.id, nameKey: `story.technique.${x.id}`, tags: [] as string[] }));
  const regions = (regionData as { regions: { id: string; nameKey: string }[] }).regions.map((r) => ({ id: r.id, nameKey: r.nameKey }));
  const service = new JournalService({ ingredients, techniques, regions });
  const state = { gameDay: 5, catalog: { offers: {} }, recipeHistory: [], storyProgress: { unlockedIngredientIds: ingredients.slice(0, 3).map((i) => i.id), unlockedTechniqueIds: techniques.slice(0, 1).map((x) => x.id), visitedRegions: { [regions[0]!.id]: { firstVisitedGameDay: 1 } }, ingredientUnlockGameDays: { [ingredients[0]!.id]: 2 }, techniqueUnlockGameDays: {} } } as never;
  const vm = buildJournalViewModel(service.list(state, kind === "all" ? {} : { kind }), (k) => dict[k] ?? k, kind);
  const ja = lang === "ja";
  return (
    <div style={{ background: "#2a1a0e", width: px(1920), height: px(1080), display: "grid", placeItems: "center", overflow: "hidden" }}>
      <Journal vm={vm} width={1000} selectedKind={kind} onSelectKind={setKind}
        labels={ja ? { title: "研究ノート", all: "すべて", kinds: { recipe: "レシピ", ingredient: "食材", technique: "技法", region: "地域", tip: "ヒント" }, day: "{day}日目に発見" } : { title: "Research notes", all: "All", kinds: { recipe: "Recipes", ingredient: "Ingredients", technique: "Techniques", region: "Regions", tip: "Tips" }, day: "Found on day {day}" }} />
    </div>
  );
}

const mapImgs = import.meta.glob(["../../../../assets/backgrounds/harbor-kitchen-20261012.png", "../../../../assets/characters/portraits/ch001/*.png"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const mapBg = Object.entries(mapImgs).find(([k]) => k.endsWith("harbor-kitchen-20261012.png"))?.[1];
const mapReferenceBg = new URL("../../../../assets/maps/reference/hyogo-routes-illustrated-selected-v2.png", import.meta.url).href;
const mapPortrait = Object.entries(mapImgs).find(([k]) => k.includes("ch001"))?.[1];

/** Preview mount: the real controller over a localStorage port (the game replaces the port with its own save). */
function FiveMapPreview({ lang }: { lang: PreviewLang }) {
  const port = useMemo(() => createLocalStoragePort(window.localStorage, params.get("save") ?? STORY_MAP_SAVE_KEY), []);
  const backgroundSrc = params.get("mapRef") === "hyogo-v1" ? mapReferenceBg : mapBg;
  return <StoryMapController port={port} lang={lang} gameDay={Number(params.get("day") ?? 12)} money={12340} backgroundSrc={backgroundSrc} portraitSrc={mapPortrait} initialRegionId={params.get("region")}
    objectiveFacts={{ completedRecipeExperiments: (params.get("recipeDone") ?? "").split(",").filter(Boolean), completedContestEntries: (params.get("contestDone") ?? "").split(",").filter(Boolean) }} />;
}

/** Story kitchen over the real story GameSession save (localStorage). `seed=prologue` plays PRO001/PRO002 for real. */
function StoryKitchenPreview({ lang }: { lang: PreviewLang }) {
  const dict = (lang === "ja" ? storyJa : storyEn) as Record<string, string>;
  const [port] = useState(() => {
    const story = new GameSessionStoryProgressPort();
    const loaded = story.load();
    if (loaded.status === "empty" && params.get("seed") === "prologue") {
      const session = new StoryMapSession((storyEvents as unknown as { events: StoryMapSessionEvent[] }).events, (regionData as unknown as { regions: { id: string }[] }).regions, story, { gameDay: 1, initialMoney: story.money });
      session.playEvent("PRO001");
      session.playEvent("PRO002");
    }
    return story;
  });
  const [, setTick] = useState(0);
  const contests = useMemo(() => loadContestDefinitions(contestData), []);
  const completed = () => port.completedEventIds;
  return <StoryKitchenPanel port={port} catalogue={prototypeCatalog} rules={prototypeRules} startingRecipe={prototypeRecipes[0]!} contests={contests}
    calendar={(seasonData as unknown as RegionalSeasonData).calendar} completedEventIds={completed} lang={lang} text={(key) => dict[key] ?? key} onChanged={() => setTick((v) => v + 1)} />;
}

function MapPreview({ lang }: { lang: PreviewLang }) {
  const ja = lang === "ja";
  return (
    <div style={{ background: "#2a1a0e", minHeight: "100vh", position: "relative", width: "calc(var(--u) * 1920)", height: "calc(var(--u) * 1080)", display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "center", padding: "0 calc(var(--u) * 40)", gap: "calc(var(--u) * 20)", boxSizing: "border-box" }}>
      <RegionInfoPanel width={760} title={ja ? "青湖の国" : "Aoko"} description={ja ? "穏やかな湖畔の町。鶏ガラの旨味が自慢です。" : "A calm lakeside town known for chicken broth."}
        cards={["★★", "★★★", "★"]} buttons={[{ label: ja ? "戻る" : "Back" }, { label: ja ? "訪れる" : "Visit" }, { label: ja ? "詳細" : "Details" }]} />
      <EventBanner width={900} title={ja ? "秋の収穫祭" : "Autumn Harvest Festival"} body={ja ? "10月12日〜 港で開催" : "From Oct 12 at the harbor"} />
    </div>
  );
}

function App() {
  const [lang, setLang] = useState<PreviewLang>(params.get("lang") === "en" ? "en" : "ja");
  const screen = params.get("screen") ?? "cooking";
  return (
    <>
      {screen === "storykitchen" ? <StoryKitchenPreview lang={lang} /> : screen === "fivemap" ? <FiveMapPreview lang={lang} /> : screen === "journal" ? <JournalPreview lang={lang} /> : screen === "quests" ? <QuestPreview lang={lang} /> : screen === "story" ? <StoryPreview lang={lang} /> : screen === "map" ? <MapPreview lang={lang} /> : screen === "title" ? <TitlePreview lang={lang} setLang={setLang} /> : <CookingScreenPreview lang={lang} />}
      <div className="cp-toolbar"><button type="button" onClick={() => setLang(lang === "ja" ? "en" : "ja")}>{lang === "ja" ? "EN" : "JA"}</button></div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
