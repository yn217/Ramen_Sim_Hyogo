import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import cookingJa from "../../../locales/ja/cooking-prototype.json" with { type: "json" };
import cookingEn from "../../../locales/en/cooking-prototype.json" with { type: "json" };
import uiJa from "../../../locales/ja/ui.json" with { type: "json" };
import uiEn from "../../../locales/en/ui.json" with { type: "json" };
import storyJa from "../../../locales/ja/story.json" with { type: "json" };
import storyEn from "../../../locales/en/story.json" with { type: "json" };
import titleJa from "../../../locales/ja/title.json" with { type: "json" };
import titleEn from "../../../locales/en/title.json" with { type: "json" };
import assetManifest from "../../../data/assets/asset-manifest.json" with { type: "json" };
import vesselSource from "../../../data/dishes/vessels.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../core/application/prototype-cooking-session.js";
import { PrototypePlatingDrag } from "../../core/application/prototype-plating-drag.js";
import type { GameCommand } from "../../core/state/commands.js";
import type { RecipeCommand } from "../../systems/cooking/recipes/recipe-editor.js";
import type { EvaluationResult, PrototypeRecipe, RecipeSlot, TechniqueTarget } from "../../systems/cooking/prototype/index.js";
import { LocalStoragePrototypeCookingSavePort } from "../../systems/save/local-storage-prototype-save.js";
import { storyProgressPort, STORY_INITIAL_MONEY } from "../screens/game-session-story-progress-port.js";
import { MemoryPrototypeCookingSavePort, type PrototypeCookingSavePort } from "../../systems/save/prototype-cooking-save.js";
import { DEFAULT_SETTINGS, SettingsService, WebStorageSettingsPort, type UserSettings } from "../../systems/shell/settings-service.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import type { PlatingDragRelease } from "../../core/application/prototype-plating-drag.js";
import { createArrangementGeometryScore } from "../../systems/plating/geometry/arrangement-geometry.js";
import { prototypeArrangementFootprintsFor } from "../../systems/plating/geometry/prototype-footprints.js";
import { AudioService } from "../../systems/audio/audio-service.js";
import { BrowserAudioPlaybackPort } from "../../systems/audio/browser-audio-port.js";
import { createManifestAvailability } from "../../systems/audio/audio-catalog.js";
import { StoryKitchenPanel } from "../skin/map/StoryKitchenPanel.js";
import { differsFromInitialArrangement, resetToInitialArrangement } from "../../systems/cooking/prototype/initial-arrangement.js";
import { BowlSelectPanel } from "./BowlSelectPanel.js";
import { bowlOptions, vesselIdForSelection, type BowlOption } from "./bowl-registry.js";
import { BowlZoomModal, type ZoomLevel } from "./BowlZoomModal.js";
import { describeKitchenHud, type KitchenHudSource } from "./kitchen-hud-view-model.js";
import { openLiveStorySession, readStoryObjectiveFacts } from "../screens/story-cooking-session.js";
import { missingPacks, packsRequired } from "../screens/story-pack-inventory.js";
import { loadContestDefinitions } from "../../systems/economy/contest-data.js";
import storyContestData from "../../../data/contests/contests.json" with { type: "json" };
import storySeasonData from "../../../data/map/region-seasonal-ingredients.json" with { type: "json" };
import type { RegionalSeasonData } from "../../systems/map/regional-seasons.js";
import { getSlotGridDestination } from "./slot-grid-navigation.js";
import { IngredientPalette, type PaletteCardView } from "./IngredientPalette.js";
import { paletteItems, type PaletteCategoryId } from "./palette-view-model.js";
import { StepTabs } from "./StepTabs.js";
import { BowlInfoPanel, BowlStage, CharacterSidebar, FlavorMemoPanel, GamePanelFrame, GameTopNav, MockFrame, IngredientCardGrid, RecipeSummaryPanel, UsedIngredientGrid } from "./CookingScreenParts.js";
import { NineSliceFrame } from "../skin/primitives.js";
import { FlatGauge, MockActionButton } from "./MockControls.js";
import { SeasoningPanel, ToolButton, type SeasoningChoice } from "./KitchenParts.js";
import { planSeasoningCount, seasoningCountLimits, seasoningCountState } from "./seasoning-count.js";
import "./kitchen-stage.css";
import "./tasting-presentation.css";
import "../fx/fx.css";
import "../fx/palette-fx.css";
import { emitFx, useFxEvents } from "../fx/fx-bus.js";
import { CookingFxOverlay } from "../fx/CookingFxOverlay.js";
import { KoharuReactions } from "../fx/KoharuReactions.js";
import { DialogFocusScope } from "../shared/DialogFocusScope.js";
import { IdleNudge } from "../fx/IdleNudge.js";
import { TastingPresentation, type TastingGauge } from "./TastingPresentation.js";
import { createTasteFeedback } from "../../systems/cooking/tasting/taste-feedback.js";
import { diffSlotFeedback, type SlotFeedback } from "./action-feedback.js";
import tastingRankData from "../../../data/balance/tasting-rank.json" with { type: "json" };
import { loadTastingRankConfig, rankTasting } from "../../systems/cooking/tasting/tasting-rank.js";
import { nextStoryGoal } from "../screens/story-goal.js";
import storyEventData from "../../../data/events/story-events.json" with { type: "json" };
import storyJaStrings from "../../../locales/ja/story.json" with { type: "json" };
import storyEnStrings from "../../../locales/en/story.json" with { type: "json" };
import { compareTastings, formatDelta, tastingHintKey, tastingTrendKey } from "./tasting-compare.js";
import { FreeCookingModeCard, GameButton, ModeSelectionArea, SaveProgressBadge, StoryModeCard, TitleFooterMenu, TitleHeroCharacter, TitleLogoBlock, TitleScreenLayout } from "../title/TitleScreenComponents.js";
import { IngredientCard as SkinIngredientCard } from "../skin/cooking/IngredientCard.js";
import { ToppingSlotGrid12 } from "../skin/cooking/ToppingSlotGrid12.js";
import { createT as createSkinCookingText } from "../skin/cooking/strings.js";
import { SkinImage } from "../skin/primitives.js";
import { StoryMapController } from "../skin/map/StoryMapController.js";
import type { StoryProgress } from "../screens/story-map-session.js";
import { getRole, statePart } from "../skin/skin-data.js";
import {
  getRecipeNameKey,
  prototypeCatalog,
  prototypeIngredientSeeds,
  prototypeRecipes,
  prototypeRules,
  prototypeStartingInventory,
  prototypeFreeUnlockedEvents,
  prototypeArrangementCatalog,
  prototypeFootprintCatalog,
  prototypeVesselMask,
  prototypeVesselForId,
} from "./prototype-data.js";
import { pointerToVesselPlacement } from "./plating-canvas-geometry.js";

type Locale = "ja" | "en";
type Screen = "title" | "kitchen" | "settings" | "story-entry" | "story-map" | "story-kitchen";
type SaveAvailability = { exists: boolean; valid: boolean; error?: string; storageUnavailable?: boolean };

const SAVE_SLOT = "browser-prototype";
/** Grams a newly added topping starts with; the amount is then changed in portion steps, never typed in grams. */
const DEFAULT_TOPPING_GRAMS = 8;
const dictionaries = {
  ja: { ...uiJa, ...storyJa, ...cookingJa, ...titleJa },
  en: { ...uiEn, ...storyEn, ...cookingEn, ...titleEn },
};
// Rank thresholds and weights are BAL01 decisions; while they are unset this is null and no rank is shown (Issue #76).
const tastingRankConfig = loadTastingRankConfig(tastingRankData);
/**
 * Development-only review fixture for the Stage-2 reaction (#96 E07): `?reviewRank=SSS|S|A|B|C` on the dev server forces a rank
 * display so the presentation can be reviewed while BAL01 is pending. Never active in production builds, never a judgement.
 */
function reviewRankFixture(): { label: string; index: number; line: string; reviewFixture: true } | null {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  const label = new URLSearchParams(window.location.search).get("reviewRank");
  const index = label ? (tastingRankData.ranks as string[]).indexOf(label) : -1;
  return label && index >= 0 ? { label, index, line: "", reviewFixture: true } : null;
}
function reviewCompositeFixture(vesselId: string): string | undefined {
  if (!import.meta.env.DEV || typeof window === "undefined") return undefined;
  const requested = new URLSearchParams(window.location.search).get("reviewComposite");
  if (vesselId === "vessel.french_soup_plate" && requested === "NSC014") return "NSC014";
  if (vesselId === "vessel.indigo_bowl" && requested === "NSC013") return "NSC013";
  if (vesselId === "vessel.indigo_bowl" && requested === "NSC013V1") return "NSC013V1";
  if (vesselId === "vessel.indigo_bowl" && requested === "NSC013V2") return "NSC013V2";
  if (vesselId === "vessel.indigo_bowl" && requested === "NSC013V3") return "NSC013V3";
  if (vesselId === "vessel.indigo_bowl" && requested === "NSC013V4") return "NSC013V4";
  return undefined;
}
function reviewToppingRecipe(recipe: PrototypeRecipe): PrototypeRecipe {
  if (!import.meta.env.DEV || typeof window === "undefined" || new URLSearchParams(window.location.search).get("reviewTopping") !== "TOP039") return recipe;
  const slotIndex = recipe.slots.findIndex((slot) => slot !== null);
  if (slotIndex < 0) return recipe;
  return {
    ...recipe,
    slots: recipe.slots.map((slot, index) => index === slotIndex && slot
      ? { ...slot, visualAssetId: "TOP039", placement: { ...slot.placement, x: 0.42, y: 0.68, scale: 2.8 } }
      : slot),
  };
}
const scoreAxes = ["taste", "texture", "visual", "novelty", "regionalIdentity", "costEfficiency"] as const;
const PlatingCanvasBoundary = lazy(() => import("./PlatingCanvas.js").then((module) => ({ default: module.PlatingCanvas })));
const TastingPixiStageBoundary = lazy(() => import("./TastingPixiStage.js").then((module) => ({ default: module.TastingPixiStage })));
const bowlPreviewUrls = import.meta.glob("../../../assets/food/bowls/*/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const foodImageUrls = import.meta.glob("../../../assets/food/**/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const storyMapImages = import.meta.glob(["../../../assets/backgrounds/harbor-kitchen-20261012.png", "../../../assets/characters/portraits/ch001/*.png"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const mapReferenceBackground = new URL("../../../assets/maps/reference/hyogo-routes-illustrated-selected-v2.png", import.meta.url).href;
const storyMapBackground = mapReferenceBackground;
const storyMapPortrait = Object.entries(storyMapImages).find(([path]) => path.includes("CH001_base_standing.png"))?.[1];
const manifestAudioAssets = (assetManifest.assets as { id: string; group: string; status: string; deliverable: string; releaseAllowed?: boolean; licenseStatus?: string; placeholder?: boolean }[]).filter((asset) => asset.group === "audio");
const toppingSlotSkin = getRole("slot.topping", "stateSprite");

function visualAssetUrl(assetId: string | undefined): string | undefined {
  if (!assetId) return undefined;
  const suffix = `/${assetId.toLowerCase()}.png`;
  return Object.entries(foodImageUrls).find(([path]) => path.toLowerCase().endsWith(suffix))?.[1];
}

type KitchenStep = "recipe" | "cooking" | "plating" | "tasting";
const KITCHEN_STEP_SECTION: Readonly<Record<KitchenStep, string>> = { recipe: "ks-sec-recipe", cooking: "ks-sec-cooking", plating: "ks-sec-plating", tasting: "ks-sec-tasting" };

/** Same-topping palette presses closer together than this are treated as one (double-click / key repeat). */
const PALETTE_REPEAT_MS = 250;

export function CookingWorkbenchScreen() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  // Large reading text (#85): one root attribute that the text-size stylesheet keys on.
  useEffect(() => { document.documentElement.dataset.largeText = String(settings.largeText); }, [settings.largeText]);
  const locale = settings.locale;
  const skinText = useMemo(() => createSkinCookingText(locale), [locale]);
  const [screen, setScreen] = useState<Screen>("title");
  // Screen transitions (display only): announce every top-level screen switch to the transition overlay.
  const previousScreenRef = useRef<Screen>("title");
  useEffect(() => {
    if (previousScreenRef.current === screen) return;
    emitFx({ type: "screen_changed", screen, from: previousScreenRef.current });
    previousScreenRef.current = screen;
  }, [screen]);
  const storyPort = useMemo(() => storyProgressPort, []);
  const [storySave, setStorySave] = useState<{ exists: boolean; valid: boolean }>({ exists: false, valid: false });
  const [storyProgress, setStoryProgress] = useState<StoryProgress | null>(null);
  const [startNewStory, setStartNewStory] = useState(false);
  const [, setStoryTick] = useState(0);
  const [kitchenStep, setKitchenStep] = useState<KitchenStep>("recipe");
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const storyContests = useMemo(() => loadContestDefinitions(storyContestData), []);
  const [savePort, setSavePort] = useState<PrototypeCookingSavePort | null>(null);
  const [recoveryPort, setRecoveryPort] = useState<LocalStoragePrototypeCookingSavePort | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [persistentStorage, setPersistentStorage] = useState(false);
  const [saveAvailability, setSaveAvailability] = useState<SaveAvailability>({ exists: false, valid: false });
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [titleActionPending, setTitleActionPending] = useState(false);
  const [snapshot, setSnapshot] = useState<PrototypeCookingSnapshot | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState(prototypeRecipes[0]!.id);
  const [selectedIngredientId, setSelectedIngredientId] = useState("ingredient.scallion");
  const [paletteCategory, setPaletteCategory] = useState<PaletteCategoryId>("all");
  const [palettePage, setPalettePage] = useState(1);
  // Palette transition hooks: set the grid direction before commit (new cards animate from the right side), and restart the page-indicator flip after commit.
  const setPaletteGridDir = (dir: "next" | "prev" | "cat") => {
    const grid = document.querySelector<HTMLElement>("#toppings-panel .ingredient-card-grid");
    if (grid) grid.dataset.dir = dir;
  };
  useEffect(() => {
    const indicator = document.querySelector<HTMLElement>("#toppings-panel .palette-page-indicator");
    if (!indicator) return;
    indicator.classList.remove("is-flipping");
    void indicator.offsetWidth;
    indicator.classList.add("is-flipping");
  }, [palettePage]);
  const addQuantity = DEFAULT_TOPPING_GRAMS;
  const [selectedSeasoningId, setSelectedSeasoningId] = useState("ingredient.salt");
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  /** Display-only tasting reveal (Issue #50). Holds a read-only copy of a committed tasting; closing it never touches cooking state. */
  // Brief per-slot reaction after an add / cook (Issue #81). View state only; cleared by a timer and ignored by the game rules.
  const [slotPulses, setSlotPulses] = useState<ReadonlyMap<number, SlotFeedback>>(new Map());
  const previousSlotsRef = useRef<PrototypeRecipe["slots"] | undefined>(undefined);
  /** Last palette add, so a double-click or held Enter/Space does not stack copies of the same topping. */
  const lastPaletteAddRef = useRef<{ id: string; at: number } | null>(null);
  // Sound cues for effects that the action handlers do not already play (#81). Silent until the audio files are committed.
  useFxEvents((event) => {
    const cue = event.type === "vessel_changed" ? "sfx.button_confirm"
      : event.type === "history_navigated" ? "sfx.tab_switch"
      : event.type === "portion_changed" ? "sfx.ingredient_pick"
      : event.type === "recipe_saved" ? "sfx.recipe_complete"
      : event.type === "technique_applied" && event.techniqueId === "tech.clear_stock" ? "sfx.pot_bubble"
      : event.type === "technique_applied" && event.techniqueId === "tech.salt_balance" ? "sfx.ingredient_pick"
      : null;
    if (cue) audioServiceRef.current?.play(cue, { ownerScene: "cooking" });
  });
  const [presentation, setPresentation] = useState<{ key: string; recipe: PrototypeRecipe; evaluation: EvaluationResult; previous: EvaluationResult | undefined } | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed">("idle");
  const sessionRef = useRef<PrototypeCookingSession | null>(null);
  /** "story" = the shared kitchen over the story GameSession (committed through the story port, never the free-cooking slot). */
  const kitchenModeRef = useRef<"free" | "story">("free");
  const [kitchenMode, setKitchenMode] = useState<"free" | "story">("free");
  useEffect(() => {
    storyPort.setTutorialScene(screen === "story-map" ? "map" : kitchenMode === "story" && screen === "kitchen" ? "cooking" : "story");
  }, [kitchenMode, screen, storyPort]);
  const [storyShopOpen, setStoryShopOpen] = useState(false);
  const titleActionLockRef = useRef(false);
  const settingsServiceRef = useRef<SettingsService | null>(null);
  const audioServiceRef = useRef<AudioService | null>(null);
  const settingsReturnScreenRef = useRef<Screen>("title");
  const dragBridgeRef = useRef<PrototypePlatingDrag | null>(null);
  const inventory = snapshot?.inventory.quantitiesGrams;

  const text = useCallback((key: string) => {
    const value = (dictionaries[locale] as Record<string, unknown>)[key];
    return typeof value === "string" ? value : key;
  }, [locale]);

  useEffect(() => {
    try {
      setSavePort(new LocalStoragePrototypeCookingSavePort());
      setPersistentStorage(true);
    } catch {
      setSavePort(new MemoryPrototypeCookingSavePort());
      setSaveState("failed");
    }
    try {
      setRecoveryPort(new LocalStoragePrototypeCookingSavePort(window.sessionStorage));
    } catch {
      setRecoveryPort(null);
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    try {
      const service = new SettingsService(new WebStorageSettingsPort(window.localStorage));
      settingsServiceRef.current = service;
      const loaded = service.load();
      if (loaded.ok) setSettings(loaded.settings);
      else setNotice(text("proto.play.settings_load_failed"));
    } catch {
      setNotice(text("proto.play.settings_storage_failed"));
    }
    // Load once: re-running on a language change would overwrite unsaved in-memory settings with the stored ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const availableById = new Map(manifestAudioAssets.map((asset) => [asset.id, asset] as const));
    const resolveUrl = (assetId: string): string | undefined => {
      const asset = availableById.get(assetId);
      if (!asset || !["approved", "integrated"].includes(asset.status) || asset.releaseAllowed !== true || asset.licenseStatus !== "approved" || asset.placeholder === true) return undefined;
      return new URL(`${import.meta.env.BASE_URL}${asset.deliverable}`, window.location.href).toString();
    };
    const availability = createManifestAvailability(manifestAudioAssets);
    const audio = new AudioService({
      port: new BrowserAudioPlaybackPort(resolveUrl),
      clock: { now: () => performance.now() },
      isPlayable: (assetId) => availability(assetId) && resolveUrl(assetId) !== undefined,
      volumes: { master: settings.masterVolume, bgm: settings.bgmVolume, sfx: settings.seVolume, voice: settings.voiceVolume, muted: settings.muted },
    });
    audioServiceRef.current = audio;
    const onVisibilityChange = (): void => audio.pauseForBackground(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibilityChange);
    // Apply the current state once: a page opened in a background tab must not start BGM until it is shown.
    onVisibilityChange();
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      audio.dispose();
      if (audioServiceRef.current === audio) audioServiceRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioServiceRef.current?.setVolume("master", settings.masterVolume);
    audioServiceRef.current?.setVolume("bgm", settings.bgmVolume);
    audioServiceRef.current?.setVolume("sfx", settings.seVolume);
    audioServiceRef.current?.setVolume("voice", settings.voiceVolume);
    audioServiceRef.current?.setMuted(settings.muted);
  }, [settings.masterVolume, settings.bgmVolume, settings.seVolume, settings.voiceVolume, settings.muted]);

  useEffect(() => {
    if (screen === "title") {
      // Attempt title music on entry; if autoplay is denied, the next user-triggered
      // transition retries this cue through AudioService without blocking the UI.
      audioServiceRef.current?.transitionBgm("bgm.title", 350, { ownerScene: "title" });
    }
  }, [screen]);

  /** Latest settings, so two patches in one batch both apply (the callback never reads a stale closure). */
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const updateSettings = useCallback((patch: Partial<Omit<UserSettings, "schemaVersion">>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    const result = settingsServiceRef.current?.save(next);
    if (result && !result.ok) setNotice(text("proto.play.settings_save_failed"));
    else setNotice("");
  }, [text]);

  const openSettings = useCallback((from: Screen) => {
    settingsReturnScreenRef.current = from;
    if (from === "title") audioServiceRef.current?.transitionBgm("bgm.title", 0, { ownerScene: "title" });
    audioServiceRef.current?.play("sfx.button_confirm", { ownerScene: from === "kitchen" ? "cooking" : "title" });
    setScreen("settings");
    setNotice("");
  }, []);

  const closeSettings = useCallback(() => {
    audioServiceRef.current?.play("sfx.button_cancel", { ownerScene: settingsReturnScreenRef.current === "kitchen" ? "cooking" : "title" });
    setScreen(settingsReturnScreenRef.current);
    setNotice("");
  }, []);

  useEffect(() => {
    if (!savePort || !storageReady) return;
    let persistentSession: PrototypeCookingSession | null = null;
    let persistentSavedAt = Number.NEGATIVE_INFINITY;
    let persistentError: string | undefined;
    let recoveredSession: PrototypeCookingSession | null = null;
    let recoveredSavedAt = Number.NEGATIVE_INFINITY;
    let recoveryError: string | undefined;
    try {
      const record = savePort.read(SAVE_SLOT);
      if (record) {
        persistentSession = PrototypeCookingSession.load(savePort, SAVE_SLOT, prototypeCatalog, prototypeRules, prototypeFreeUnlockedEvents, "unlimited");
        persistentSavedAt = Date.parse(record.savedAt);
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : "save_load_failed";
      persistentError = code;
    }
    try {
      const record = recoveryPort?.read(SAVE_SLOT);
      if (record && recoveryPort) {
        recoveredSession = PrototypeCookingSession.load(recoveryPort, SAVE_SLOT, prototypeCatalog, prototypeRules, prototypeFreeUnlockedEvents, "unlimited");
        recoveredSavedAt = Date.parse(record.savedAt);
      }
    } catch (error) {
      recoveryError = error instanceof Error ? error.message : "save_load_failed";
    }

    if (recoveredSession && recoveredSavedAt > persistentSavedAt) {
      sessionRef.current = recoveredSession;
      dragBridgeRef.current = new PrototypePlatingDrag(recoveredSession);
      setSnapshot(recoveredSession.snapshot);
      setSaveAvailability({ exists: true, valid: true });
      setSaveState("failed");
      return;
    }
    if (persistentSession) {
      setSaveAvailability({ exists: true, valid: true });
      return;
    }
    if (recoveryError && !persistentError) persistentError = recoveryError;
    const code = persistentError;
    const storageFailure = code?.startsWith("save_storage_") ?? false;
    setSaveAvailability({ exists: Boolean(code && !storageFailure), valid: false, ...(code ? { error: code } : {}), ...(storageFailure ? { storageUnavailable: true } : {}) });
  }, [recoveryPort, savePort, storageReady]);

  useEffect(() => {
    if (saveState !== "failed" || !sessionRef.current) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [saveState]);

  const hasResumableDraft = Boolean(sessionRef.current && snapshot && saveState === "failed");
  const canContinueFree = saveAvailability.valid || hasResumableDraft;

  useEffect(() => {
    const loaded = storyPort.load();
    setStorySave({ exists: loaded.status !== "empty", valid: loaded.status === "ok" });
    setStoryProgress(loaded.status === "ok" ? loaded.state : null);
  }, [storyPort]);

  const openStoryMode = useCallback(() => {
    setStartNewStory(false);
    setScreen(storySave.valid ? "story-entry" : "story-map");
  }, [storySave.valid]);

  const continueStory = useCallback(() => {
    setStartNewStory(false);
    setScreen("story-map");
  }, []);

  const beginNewStory = useCallback(() => {
    if (!window.confirm(text("proto.play.overwrite_confirm"))) return;
    setStartNewStory(true);
    setScreen("story-map");
  }, [text]);

  const persistAndRefresh = useCallback((session = sessionRef.current, tutorialCommand?: RecipeCommand | GameCommand): boolean => {
    if (!session) return false;
    audioServiceRef.current?.disposeScene("tasting");
    setSnapshot(session.snapshot);
    if (kitchenModeRef.current === "story") {
      const committed = storyPort.commitKitchen({ cooking: session.snapshot, consume: {}, transactionId: null, ...(tutorialCommand ? { tutorialCommand } : {}) });
      setSaveState(committed.ok ? "saved" : "failed");
      setNotice(text(committed.ok ? "proto.play.save_ok" : "proto.play.save_failed"));
      setStoryTick((value) => value + 1);
      return committed.ok;
    }
    try {
      if (!savePort || !persistentStorage) throw new Error("save_storage_unavailable");
      session.save(savePort, SAVE_SLOT);
      try { recoveryPort?.remove(SAVE_SLOT); } catch { /* A newer durable save wins when recovery is read on the next launch. */ }
      setSaveAvailability({ exists: true, valid: true });
      setSaveState("saved");
      setNotice(text("proto.play.save_ok"));
      return true;
    } catch {
      try {
        if (recoveryPort) {
          session.save(recoveryPort, SAVE_SLOT);
          setSaveAvailability((current) => ({ ...current, exists: true, valid: true }));
        }
      } catch { /* The in-memory session and unload warning remain the final fallback. */ }
      setSaveState("failed");
      setNotice(text("proto.play.save_failed"));
      return false;
    }
  }, [persistentStorage, recoveryPort, savePort, storyPort, text]);

  const storyDeps = useCallback(() => ({
    host: storyPort,
    catalogue: prototypeCatalog,
    rules: prototypeRules,
    startingRecipe: prototypeRecipes[0]!,
    completedEventIds: () => storyPort.completedEventIds,
  }), [storyPort]);

  /** Opens the shared cooking screen over the committed story kitchen. The locked kitchen keeps its short notice screen. */
  const openStoryKitchen = useCallback(() => {
    // The new-story reset already ran on the map; leaving the map must not let a remount run it again.
    setStartNewStory(false);
    audioServiceRef.current?.disposeScene("story");
    const opened = openLiveStorySession(storyDeps());
    if (!opened.ok) { setScreen("story-kitchen"); return; }
    if (!storyPort.readKitchen()) {
      const initialized = storyPort.commitKitchen({ cooking: opened.value.snapshot, consume: {}, transactionId: null });
      if (!initialized.ok) { setScreen("story-kitchen"); setNotice(text("proto.play.save_failed")); return; }
    }
    kitchenModeRef.current = "story";
    setKitchenMode("story");
    sessionRef.current = opened.value;
    dragBridgeRef.current = new PrototypePlatingDrag(opened.value);
    setSnapshot(opened.value.snapshot);
    setSelectedSlotId(null);
    setStoryShopOpen(false);
    setSaveState("idle");
    setNotice("");
    setScreen("kitchen");
    audioServiceRef.current?.transitionBgm("bgm.title", 0, { ownerScene: "title" });
    audioServiceRef.current?.transitionBgm("bgm.cooking", 350, { ownerScene: "cooking" });
  }, [storyDeps, storyPort, text]);

  /** A story draft whose save failed must not be dropped silently: retry the save, and stay if it still fails. */
  const storyDraftSafe = useCallback((): boolean => {
    if (saveState !== "failed" || !sessionRef.current) return true;
    if (persistAndRefresh()) return true;
    setNotice(text("title.error.write_failed"));
    return false;
  }, [persistAndRefresh, saveState, text]);

  const leaveStoryKitchen = useCallback(() => {
    if (!storyDraftSafe()) return;
    audioServiceRef.current?.disposeScene("tasting");
    audioServiceRef.current?.disposeScene("cooking");
    kitchenModeRef.current = "free";
    setKitchenMode("free");
    sessionRef.current = null;
    dragBridgeRef.current = null;
    setSnapshot(null);
    setSelectedSlotId(null);
    setStoryShopOpen(false);
    setSaveState("idle");
    setScreen("story-map");
  }, [storyDraftSafe]);

  /** The shop panel changes the committed story kitchen (packs, tastings, contest, day); reload the live session from it. */
  const reloadStorySession = useCallback(() => {
    const opened = openLiveStorySession(storyDeps());
    // A live session that could not be re-read from the save may hold unsaved changes (e.g. a tasting whose commit failed):
    // drop it and show the story-kitchen fallback instead of keeping unpaid state.
    if (!opened.ok) { sessionRef.current = null; dragBridgeRef.current = null; setSnapshot(null); setScreen("story-kitchen"); return; }
    sessionRef.current = opened.value;
    dragBridgeRef.current = new PrototypePlatingDrag(opened.value);
    setSnapshot(opened.value.snapshot);
    setStoryTick((value) => value + 1);
  }, [storyDeps]);

  /** Kitchen audio is released only when the kitchen is actually left (not when the leave dialog merely opens). */
  const disposeKitchenAudio = (): void => {
    audioServiceRef.current?.disposeScene("tasting");
    audioServiceRef.current?.disposeScene("cooking");
  };
  const returnToTitle = useCallback(() => {
    if (saveState === "failed" && sessionRef.current) setShowLeaveDialog(true);
    else { disposeKitchenAudio(); setScreen("title"); }
  }, [saveState]);

  const saveAndReturnToTitle = useCallback(() => {
    if (!persistAndRefresh()) return;
    setShowLeaveDialog(false);
    disposeKitchenAudio();
    setScreen("title");
  }, [persistAndRefresh]);

  const discardAndReturnToTitle = useCallback(() => {
    // The recovery slot belongs to free mode; a story kitchen discard must never touch it.
    const storyMode = kitchenModeRef.current === "story";
    try { if (!storyMode) recoveryPort?.remove(SAVE_SLOT); }
    catch { setNotice(text("proto.play.save_failed")); return; }
    kitchenModeRef.current = "free";
    setKitchenMode("free");
    // The discarded recovery draft no longer backs "Continue"; fall back to whatever the persistent slot holds.
    let persisted = false;
    try { persisted = Boolean(savePort?.read(SAVE_SLOT)); } catch { persisted = false; }
    setSaveAvailability(persisted ? { exists: true, valid: true } : { exists: false, valid: false });
    disposeKitchenAudio();
    sessionRef.current = null;
    dragBridgeRef.current = null;
    setSnapshot(null);
    setSelectedSlotId(null);
    setShowLeaveDialog(false);
    setSaveState("idle");
    setScreen("title");
  }, [recoveryPort, savePort, text]);

  const installSession = useCallback((session: PrototypeCookingSession) => {
    kitchenModeRef.current = "free";
    setKitchenMode("free");
    sessionRef.current = session;
    dragBridgeRef.current = new PrototypePlatingDrag(session);
    previousSlotsRef.current = undefined;
    setSnapshot(session.snapshot);
    setSelectedSlotId(null);
    setScreen("kitchen");
    audioServiceRef.current?.transitionBgm("bgm.title", 0, { ownerScene: "title" });
    audioServiceRef.current?.transitionBgm("bgm.cooking", 350, { ownerScene: "cooking" });
    setSaveState("idle");
    persistAndRefresh(session);
  }, [persistAndRefresh]);

  const startNewGame = useCallback(() => {
    if (!savePort || titleActionLockRef.current || saveAvailability.storageUnavailable) return;
    titleActionLockRef.current = true;
    setTitleActionPending(true);
    try {
      if (saveAvailability.exists && !window.confirm(text("proto.play.overwrite_confirm"))) return;
      const recipe = prototypeRecipes.find((item) => item.id === selectedRecipeId) ?? prototypeRecipes[0]!;
      installSession(new PrototypeCookingSession(recipe, prototypeStartingInventory, prototypeCatalog, prototypeRules, prototypeFreeUnlockedEvents, "unlimited"));
      setNotice(persistentStorage ? text("proto.play.notice") : `${text("proto.play.notice")} ${text("proto.play.save_failed")}`);
    } catch {
      setNotice(text("proto.play.error.generic"));
    } finally {
      titleActionLockRef.current = false;
      setTitleActionPending(false);
    }
  }, [installSession, persistentStorage, saveAvailability.exists, saveAvailability.storageUnavailable, savePort, selectedRecipeId, text, titleActionPending]);

  const continueGame = useCallback(() => {
    if (titleActionLockRef.current) return;
    if (sessionRef.current && saveState === "failed") {
      setSnapshot(sessionRef.current.snapshot);
      setShowLeaveDialog(false);
      setScreen("kitchen");
      setNotice(text("proto.play.save_failed"));
      return;
    }
    if (!savePort || !saveAvailability.valid) {
      setNotice(text("proto.play.save_missing"));
      return;
    }
    titleActionLockRef.current = true;
    setTitleActionPending(true);
    try {
      installSession(PrototypeCookingSession.load(savePort, SAVE_SLOT, prototypeCatalog, prototypeRules, prototypeFreeUnlockedEvents, "unlimited"));
      setNotice("");
    } catch (error) {
      const code = error instanceof Error ? error.message : "save_load_failed";
      setSaveAvailability({ exists: true, valid: false, error: code });
      setNotice(text(code === "save_rules_version_mismatch" ? "proto.play.save_rules_mismatch" : "proto.play.save_corrupt"));
    } finally {
      titleActionLockRef.current = false;
      setTitleActionPending(false);
    }
  }, [installSession, saveAvailability.valid, savePort, saveState, text, titleActionPending]);

  const updateRecipe = useCallback((recipe: PrototypeRecipe) => {
    try {
      const session = sessionRef.current;
      if (!session) return;
      const next = session.setRecipe(recipe);
      setSelectedRecipeId(next.recipe.id);
      setSelectedSlotId(null);
      persistAndRefresh(session);
      setNotice("");
    } catch {
      setNotice(text("proto.play.error.generic"));
    }
  }, [persistAndRefresh, text]);

  const changeBrothIngredient = useCallback((ingredientId: string) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      const previousIngredientId = session.snapshot.recipe.broth.sourceItems[0]?.ingredientId;
      session.setBrothSourceIngredient(0, ingredientId);
      const changed = previousIngredientId !== session.snapshot.recipe.broth.sourceItems[0]?.ingredientId;
      const tutorialCommand = changed ? { type: "SET_COMPONENT", component: "soup", value: ingredientId } as const : undefined;
      if (persistAndRefresh(session, tutorialCommand) && changed) emitFx({ type: "broth_changed", ingredientId });
      setNotice("");
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);

  const changeNoodleIngredient = useCallback((ingredientId: string) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      session.setNoodleIngredient(ingredientId);
      persistAndRefresh(session);
      setNotice("");
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);

  /** Seasonings are set by count (0..3); the adapter turns that into the one rules command (see seasoning-count.ts). */
  const setSeasoningCountNow = useCallback((ingredientId: string, count: number) => {
    const session = sessionRef.current;
    if (!session) return;
    const plan = planSeasoningCount(session.snapshot.recipe, ingredientId, count);
    if (plan.kind === "none") return;
    try {
      if (plan.kind === "add") session.addSeasoning(ingredientId, plan.quantityGrams);
      else if (plan.kind === "set") session.setSeasoningQuantity(plan.index, plan.quantityGrams);
      else session.removeSeasoning(plan.index);
      persistAndRefresh(session);
      setNotice("");
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);

  const selectSeasoning = useCallback((ingredientId: string) => {
    setSelectedSeasoningId(ingredientId);
  }, []);

  /** Step tabs move the right-hand window to the matching section; they never change the recipe. */
  const jumpTo = useCallback((step: KitchenStep, sectionId: string) => {
    setKitchenStep(step);
    emitFx({ type: "step_changed", step });
    const scroller = rightScrollRef.current;
    const section = scroller?.querySelector<HTMLElement>(`#${sectionId}`);
    if (scroller && section) scroller.scrollTo({ top: section.offsetTop, behavior: settings.reducedMotion ? "auto" : "smooth" });
  }, [settings.reducedMotion]);
  const jumpToRef = useRef(jumpTo);
  jumpToRef.current = jumpTo;

  const stepLabels = {
    recipe: text("proto.play.recipe"),
    cooking: text("proto.ui.step.cooking"),
    plating: text("proto.ui.step.plating"),
    tasting: text("proto.ui.step.tasting"),
  } as const;

  const applyTechnique = useCallback((target: TechniqueTarget, techniqueId: string) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      session.applyTechnique(target, techniqueId);
      if (techniqueId === "tech.roast_onion") audioServiceRef.current?.play("sfx.roast", { ownerScene: "cooking" });
      emitFx({ type: "technique_applied", techniqueId });
      persistAndRefresh(session);
      setNotice(techniqueId === "tech.roast_onion" ? text("proto.cooking.dialogue.onion") : text("proto.play.technique_applied"));
    } catch { setNotice(text("proto.play.error.locked")); }
  }, [persistAndRefresh, text]);

  const addToppingNow = useCallback((ingredientId = selectedIngredientId) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      const occupied = session.snapshot.recipe.slots.filter(Boolean).length;
      const angle = occupied * 2.399963229728653;
      const placement = {
        x: 0.5 + Math.cos(angle) * 0.18,
        y: 0.5 + Math.sin(angle) * 0.15,
      };
      const next = session.addTopping(ingredientId, Number(addQuantity), placement);
      audioServiceRef.current?.play("sfx.slot_drop", { ownerScene: "cooking" });
      const addedSlot = next.recipe.slots.find((slot) => slot?.ingredientId === ingredientId && slot.placement.x === placement.x && slot.placement.y === placement.y);
      setSelectedSlotId(addedSlot?.slotId ?? null);
      if (persistAndRefresh(session, addedSlot ? { type: "ADD_TOPPING", slot: addedSlot.slotId, ingredientId } : undefined)) emitFx({ type: "topping_added", ingredientId });
      setNotice("");
    } catch (error) {
      const code = error instanceof Error ? error.message : "operation_failed";
      setNotice(code === "topping_slots_full" ? text("proto.play.error.slots_full") : code.includes("locked") ? text("proto.play.error.locked") : text("proto.play.error.generic"));
    }
  }, [addQuantity, persistAndRefresh, selectedIngredientId, text]);

  const addToppingAtDrop = useCallback((ingredientId: string, point: Point2, canvasViewport: ViewportRect): void => {
    const session = sessionRef.current;
    if (!session) return;
    const vessel = prototypeVesselForId(session.snapshot.recipe.vesselId);
    const placement = vessel ? pointerToVesselPlacement(point, canvasViewport, vessel) : null;
    if (!placement) {
      setNotice(text("proto.play.error.outside"));
      return;
    }
    try {
      const next = session.addTopping(ingredientId, Number(addQuantity), placement);
      audioServiceRef.current?.play("sfx.slot_drop", { ownerScene: "cooking" });
      const addedSlot = next.recipe.slots.find((slot) => slot?.ingredientId === ingredientId && slot.placement.x === placement.x && slot.placement.y === placement.y);
      setSelectedIngredientId(ingredientId);
      setSelectedSlotId(addedSlot?.slotId ?? null);
      if (persistAndRefresh(session, addedSlot ? { type: "ADD_TOPPING", slot: addedSlot.slotId, ingredientId } : undefined)) emitFx({ type: "topping_added", ingredientId });
      setNotice("");
    } catch (error) {
      const code = error instanceof Error ? error.message : "operation_failed";
      setNotice(code === "topping_slots_full" ? text("proto.play.error.slots_full") : code.includes("locked") ? text("proto.play.error.locked") : text("proto.play.error.generic"));
    }
  }, [addQuantity, persistAndRefresh, text]);

  const autoArrangeNow = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    const vesselId = session.snapshot.recipe.vesselId;
    const vessel = prototypeVesselForId(vesselId);
    const layouts = prototypeArrangementCatalog.vessels[vesselId] ?? [];
    if (!vessel || layouts.length === 0) {
      setNotice(text("proto.play.auto_arrange_unavailable"));
      return;
    }
    try {
      const result = session.autoArrange({
        layoutVersion: prototypeArrangementCatalog.layoutVersion,
        mask: vessel.placementMask,
        templates: layouts,
        // Alpha footprints are measured from the actual sprites, while vessel geometry and weights
        // remain explicitly prototype-only. The catalog and score are not production tuning.
        score: createArrangementGeometryScore({
          footprints: prototypeArrangementFootprintsFor(vesselId),
          vesselMask: vessel.placementMask,
          resolution: 48,
          weights: prototypeFootprintCatalog.geometryLossWeights,
        }),
      });
      if (result.templateId === null) return;
      if (!persistAndRefresh(session)) return;
      emitFx({ type: "auto_arranged" });
      setNotice(text("proto.play.auto_arrange_draft_notice"));
    } catch {
      setNotice(text("proto.play.error.generic"));
    }
  }, [persistAndRefresh, text]);

  const resetPlacementNow = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    const recipe = session.snapshot.recipe;
    const base = prototypeRecipes.find((candidate) => candidate.id === recipe.id);
    if (!differsFromInitialArrangement(recipe, base)) return;
    if (!window.confirm(text("proto.reset.confirm"))) return;
    try {
      session.setRecipe(resetToInitialArrangement(recipe, base));
      if (!persistAndRefresh(session)) return;
      setNotice(text("proto.reset.done"));
    } catch {
      setNotice(text("proto.play.error.generic"));
    }
  }, [persistAndRefresh, text]);

  const removeSelectedTopping = useCallback(() => {
    const session = sessionRef.current;
    if (!session || selectedSlotId === null) return;
    try {
      session.removeTopping(selectedSlotId);
      setSelectedSlotId(null);
      persistAndRefresh(session);
      setNotice("");
    } catch {
      setNotice(text("proto.play.error.generic"));
    }
  }, [persistAndRefresh, selectedSlotId, text]);

  const changeToppingQuantity = useCallback((slotId: number, quantity: number) => {
    const session = sessionRef.current;
    if (!session || !Number.isFinite(quantity) || quantity <= 0) return;
    try {
      session.setToppingQuantity(slotId, quantity);
      emitFx({ type: "portion_changed" });
      persistAndRefresh(session);
      setNotice("");
    } catch {
      setNotice(text("proto.play.error.generic"));
    }
  }, [persistAndRefresh, text]);

  const applyHistory = useCallback((direction: "undo" | "redo") => {
    const session = sessionRef.current;
    if (!session) return;
    direction === "undo" ? session.undo() : session.redo();
    persistAndRefresh(session);
    emitFx({ type: "history_navigated", direction });
    setNotice("");
  }, [persistAndRefresh]);

  /** Opens the reveal scene for the tasting of the CURRENT recipe (already committed; this never confirms anything). */
  const openTastingPresentation = useCallback((snap: PrototypeCookingSnapshot) => {
    const fingerprint = JSON.stringify(snap.recipe);
    const entry = snap.tastingHistory.find((candidate) => candidate.recipeFingerprint === fingerprint);
    if (!entry) return;
    // Compare with the tasting that came right before THIS entry, so replaying an older one stays consistent.
    const entryIndex = snap.tastingHistory.indexOf(entry);
    const previous = entryIndex > 0 ? structuredClone(snap.tastingHistory[entryIndex - 1]!.evaluation) : undefined;
    setPresentation({ key: `${entry.transactionId}:${Date.now()}`, recipe: structuredClone(entry.recipe), evaluation: structuredClone(entry.evaluation), previous });
  }, []);
  const closeTastingPresentation = useCallback(() => {
    setPresentation(null);
    audioServiceRef.current?.disposeScene("tasting");
    audioServiceRef.current?.transitionBgm("bgm.cooking", 350, { ownerScene: "cooking" });
    jumpToRef.current("tasting", KITCHEN_STEP_SECTION.tasting);
  }, []);

  const feedbackSlots = snapshot?.recipe.slots;
  useEffect(() => {
    if (!feedbackSlots) return undefined;
    const pulses = diffSlotFeedback(previousSlotsRef.current, feedbackSlots);
    previousSlotsRef.current = feedbackSlots;
    if (pulses.size === 0) return undefined;
    setSlotPulses(pulses);
    const timer = setTimeout(() => setSlotPulses(new Map()), 800);
    return () => clearTimeout(timer);
  }, [feedbackSlots]);

  const tasteNow = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    const currentRecipeFingerprint = JSON.stringify(session.snapshot.recipe);
    if (session.snapshot.tastingHistory.some((entry) => entry.recipeFingerprint === currentRecipeFingerprint)) return;
    try {
      const preview = session.preview();
      if (!preview.inventory.sufficient) {
        setNotice(`${text("proto.play.error.insufficient")} ${Object.entries(preview.inventory.missing).map(([id, grams]) => `${ingredientName(id, text)}: ${grams}g`).join(", ")}`);
        return;
      }
      const requestId = `browser-taste-${session.snapshot.revision}-${crypto.randomUUID()}`;
      if (kitchenModeRef.current === "story") {
        const required = packsRequired(session.snapshot.recipe, prototypeCatalog);
        if (Object.keys(missingPacks(storyPort.stock(), required)).length > 0) { setNotice(text("proto.play.error.insufficient")); return; }
        session.confirmTasting(requestId);
        const committed = storyPort.commitKitchen({ cooking: session.snapshot, consume: required, transactionId: requestId, tutorialCommand: { type: "CONFIRM_TASTING", transactionId: requestId, recipeId: session.snapshot.recipe.id, recipeRevision: session.snapshot.revision } });
        if (!committed.ok) {
          // Not committed, nothing consumed: restore the draft from the committed story kitchen.
          reloadStorySession();
          setNotice(text("proto.play.save_failed"));
          return;
        }
        audioServiceRef.current?.play("sfx.taste", { ownerScene: "cooking" });
        setSnapshot(session.snapshot);
        setSaveState("saved");
        setStoryTick((value) => value + 1);
        audioServiceRef.current?.transitionBgm("bgm.tasting", 450, { ownerScene: "tasting" });
        const storyKey = session.tastingFeedback().diagnosticTextKey;
        setNotice(`${text("proto.play.confirmed")}${storyKey ? ` ${text(storyKey)}` : ""}`);
        emitFx({ type: "taste_confirmed", scores: { ...(session.snapshot.lastEvaluation?.scores ?? {}) } });
        openTastingPresentation(session.snapshot);
        return;
      }
      session.confirmTasting(requestId);
      audioServiceRef.current?.play("sfx.taste", { ownerScene: "cooking" });
      const diagnosticKey = session.tastingFeedback().diagnosticTextKey;
      const persisted = persistAndRefresh(session);
      if (persisted) audioServiceRef.current?.transitionBgm("bgm.tasting", 450, { ownerScene: "tasting" });
      setNotice(persisted ? `${text("proto.play.confirmed")}${diagnosticKey ? ` ${text(diagnosticKey)}` : ""}` : text("proto.play.save_failed"));
      if (persisted) emitFx({ type: "taste_confirmed", scores: { ...(session.snapshot.lastEvaluation?.scores ?? {}) } });
      if (persisted) openTastingPresentation(session.snapshot); // a failed save never shows the success scene
    } catch (error) {
      const code = error instanceof Error ? error.message : "tasting_failed";
      setNotice(code.startsWith("insufficient_inventory") ? text("proto.play.error.insufficient") : text("proto.play.error.generic"));
    }
  }, [openTastingPresentation, persistAndRefresh, reloadStorySession, storyPort, text]);

  const handleDragStart = useCallback((slotId: number, point: Point2, viewport: ViewportRect) => {
    const result = dragBridgeRef.current?.begin(slotId, point, viewport);
    if (!result?.accepted) {
      setSelectedSlotId(slotId);
      return false;
    }
    return true;
  }, []);

  const handleDragMove = useCallback((point: Point2) => {
    const bridge = dragBridgeRef.current;
    if (!bridge) throw new Error("plating_drag_unavailable");
    return bridge.move(point, prototypeVesselMask);
  }, []);

  const handleDragEnd = useCallback((): PlatingDragRelease => {
    const bridge = dragBridgeRef.current;
    if (!bridge) throw new Error("plating_drag_unavailable");
    const result = bridge.release(prototypeVesselMask);
    if (result.accepted && result.changed) {
      audioServiceRef.current?.play("sfx.slot_drop", { ownerScene: "cooking" });
      if (persistAndRefresh()) emitFx({ type: "drop_valid" });
      setNotice("");
    } else if (!result.accepted && result.reason === "outside_mask") {
      audioServiceRef.current?.play("sfx.alert", { ownerScene: "cooking" });
      emitFx({ type: "drop_invalid" });
      setNotice(text("proto.play.error.outside"));
    } else if (!result.accepted) {
      setNotice(text("proto.play.error.generic"));
    }
    return result;
  }, [persistAndRefresh, text]);

  const handleDragCancel = useCallback(() => {
    dragBridgeRef.current?.cancel();
  }, []);

  /** Topping amount changes in quarter-portion steps; the UI never asks for grams. */
  const stepToppingPortion = useCallback((slot: RecipeSlot, direction: -1 | 1) => {
    const item = prototypeCatalog.ingredients.find((candidate) => candidate.id === slot.ingredientId);
    if (!item) return;
    const step = item.referenceQuantityGrams * 0.25;
    const next = Math.max(step, slot.quantityGrams + direction * step);
    if (next === slot.quantityGrams) return;
    changeToppingQuantity(slot.slotId, next);
  }, [changeToppingQuantity]);

  const activeRecipe = snapshot?.recipe;
  const currentRecipeAlreadyTasted = Boolean(activeRecipe && snapshot?.tastingHistory.some((entry) => entry.recipeFingerprint === JSON.stringify(activeRecipe)));
  const [bowlPanelOpen, setBowlPanelOpen] = useState(false);
  const closeBowlPanel = useCallback(() => setBowlPanelOpen(false), []);
  const selectBowl = useCallback((option: BowlOption) => {
    const session = sessionRef.current;
    const vesselId = vesselIdForSelection(option);
    if (!session || vesselId === null) return; // unsupported bowls never touch the recipe
    setBowlPanelOpen(false);
    if (session.snapshot.recipe.vesselId === vesselId) return;
    try {
      session.setRecipe({ ...session.snapshot.recipe, vesselId });
      persistAndRefresh(session);
      emitFx({ type: "vessel_changed", vesselId });
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(100);
  const closeZoom = useCallback(() => setZoomOpen(false), []);
  const saveNow = useCallback(() => { if (persistAndRefresh()) emitFx({ type: "recipe_saved" }); }, [persistAndRefresh]);
  let previewEvaluation: EvaluationResult | undefined;
  if (sessionRef.current && snapshot) {
    try { previewEvaluation = sessionRef.current.preview().evaluation; } catch { previewEvaluation = snapshot.lastEvaluation; }
  }

  // The cooking screen is entered from free cooking today; the story branch reads the real story GameSession values.
  // Current story goal (Issue #82): read-only view of the save; shown only in Story mode.
  const storyGoal = kitchenMode === "story" ? nextStoryGoal((storyEventData as { events: { id: string; category: string; titleKey: string; requiresCompleted: string[] }[] }).events, storyProgress?.completedEventIds ?? []) : null;
  const storyGoalTitle = storyGoal ? ((locale === "ja" ? storyJaStrings : { ...storyJaStrings, ...storyEnStrings }) as Record<string, string>)[storyGoal.titleKey] : undefined;
  const hudSource: KitchenHudSource = kitchenMode === "story"
    ? { kind: "story", gameDay: storyPort.gameDay, money: storyPort.money, calendar: (storySeasonData as unknown as RegionalSeasonData).calendar, goalTitle: storyGoalTitle }
    : { kind: "free" };
  const hud = describeKitchenHud(hudSource, text);

  if (screen === "settings") {
    return (
      <main className="settings-screen" data-reduced-motion={settings.reducedMotion}>
        <header className="topbar">
          <button className="text-button" onClick={closeSettings}>← {text("proto.play.settings_back")}</button>
          <strong>{text("proto.play.settings_title")}</strong>
          <span />
        </header>
        <section className="settings-card">
          <label className="field-label" htmlFor="settings-language">{text("proto.play.settings_language")}</label>
          <select id="settings-language" value={locale} onChange={(event) => updateSettings({ locale: event.target.value as Locale })}>
            <option value="ja">日本語</option><option value="en">English</option>
          </select>
          <label className="setting-range" htmlFor="settings-master">
            <span>{text("proto.play.settings_master")}</span><strong>{Math.round(settings.masterVolume * 100)}%</strong>
            <input id="settings-master" type="range" min="0" max="100" value={Math.round(settings.masterVolume * 100)} onChange={(event) => updateSettings({ masterVolume: Number(event.target.value) / 100 })} />
          </label>
          <label className="setting-range" htmlFor="settings-bgm">
            <span>{text("proto.play.settings_bgm")}</span><strong>{Math.round(settings.bgmVolume * 100)}%</strong>
            <input id="settings-bgm" type="range" min="0" max="100" value={Math.round(settings.bgmVolume * 100)} onChange={(event) => updateSettings({ bgmVolume: Number(event.target.value) / 100 })} />
          </label>
          <label className="setting-range" htmlFor="settings-se">
            <span>{text("proto.play.settings_se")}</span><strong>{Math.round(settings.seVolume * 100)}%</strong>
            <input id="settings-se" type="range" min="0" max="100" value={Math.round(settings.seVolume * 100)} onChange={(event) => updateSettings({ seVolume: Number(event.target.value) / 100 })} />
          </label>
          <label className="setting-range" htmlFor="settings-voice">
            <span>{text("proto.play.settings_voice")}</span><strong>{Math.round(settings.voiceVolume * 100)}%</strong>
            <input id="settings-voice" type="range" min="0" max="100" value={Math.round(settings.voiceVolume * 100)} onChange={(event) => updateSettings({ voiceVolume: Number(event.target.value) / 100 })} />
          </label>
          <label className="setting-toggle">
            <input id="settings-muted" type="checkbox" checked={settings.muted} onChange={(event) => updateSettings({ muted: event.target.checked })} />
            <span><strong>{text("proto.play.settings_muted")}</strong></span>
          </label>
          <label className="setting-toggle">
            <input type="checkbox" checked={settings.reducedMotion} onChange={(event) => updateSettings({ reducedMotion: event.target.checked })} />
            <span><strong>{text("proto.play.settings_reduced_motion")}</strong><small>{text("proto.play.settings_reduced_motion_help")}</small></span>
          </label>
          <label className="setting-toggle">
            <input type="checkbox" checked={settings.largeText} onChange={(event) => updateSettings({ largeText: event.target.checked })} />
            <span><strong>{text("proto.play.settings_large_text")}</strong><small>{text("proto.play.settings_large_text_help")}</small></span>
          </label>
          <label className="setting-toggle">
            <input type="checkbox" checked={settings.showInputHelp} onChange={(event) => updateSettings({ showInputHelp: event.target.checked })} />
            <span><strong>{text("proto.play.settings_input_help")}</strong><small>{text("proto.play.settings_input_help_desc")}</small></span>
          </label>
          {notice && <p className="inline-notice" role="status">{notice}</p>}
          <p className="settings-save-note">{text("proto.play.settings_saved_separately")}</p>
        </section>
      </main>
    );
  }

  if (screen === "story-entry") {
    return (
      <main className="story-entry-screen" data-reduced-motion={settings.reducedMotion}>
        <section className="story-entry-panel" aria-labelledby="story-entry-title">
          <p className="eyebrow">{text("proto.play.story_mode")}</p>
          <h1 id="story-entry-title">{text("proto.play.story_entry_title")}</h1>
          <p>{text("proto.play.story_entry_help")}</p>
          <div className="story-entry-actions">
            <button className="primary-button" type="button" onClick={continueStory}>{text("proto.play.story_resume")}</button>
            <button className="secondary-button" type="button" onClick={beginNewStory}>{text("proto.play.story_new_game")}</button>
            <button className="text-button" type="button" onClick={() => setScreen("title")}>{text("proto.play.back_title")}</button>
          </div>
        </section>
      </main>
    );
  }

  if (screen === "story-kitchen") {
    return (
      <main className="story-kitchen-screen" data-role="story.kitchen-screen">
        <button className="text-button back-button" type="button" onClick={() => setScreen("story-map")}>← {text("proto.play.story_back_to_map")}</button>
        <StoryKitchenPanel
          port={storyPort}
          catalogue={prototypeCatalog}
          rules={prototypeRules}
          startingRecipe={prototypeRecipes[0]!}
          contests={storyContests}
          calendar={(storySeasonData as unknown as RegionalSeasonData).calendar}
          completedEventIds={() => storyPort.completedEventIds}
          lang={locale}
          text={text}
          onChanged={() => setStoryTick((value) => value + 1)}
        />
      </main>
    );
  }

  if (screen === "story-map") {
    // display: contents keeps layout unchanged while giving every story overlay the in-app reduced-motion attribute.
    return <div style={{ display: "contents" }} data-reduced-motion={settings.reducedMotion ? "true" : undefined}><StoryMapController
      {...(settings.reducedMotion ? { reducedMotion: true } : {})}
      port={storyPort}
      lang={locale}
      gameDay={storyPort.gameDay}
      objectiveFacts={readStoryObjectiveFacts(storyPort)}
      onRequestObjective={openStoryKitchen}
      money={startNewStory ? STORY_INITIAL_MONEY : storyPort.money}
      startNewStory={startNewStory}
      {...(storyMapBackground ? { backgroundSrc: storyMapBackground } : {})}
      {...(storyMapPortrait ? { portraitSrc: storyMapPortrait } : {})}
      onChange={(progress) => {
        setStoryProgress(progress);
        setStorySave({ exists: true, valid: true });
      }}
      onSoundCue={(cueId) => { audioServiceRef.current?.play(cueId, { ownerScene: "story" }); }}
      onBack={() => { setStartNewStory(false); audioServiceRef.current?.disposeScene("story"); setScreen("title"); }}
    /></div>;
  }

  if (screen === "title") {
    return (
      <TitleScreenLayout>
        <main className="title-screen" data-reduced-motion={settings.reducedMotion}>
          <header className="title-topbar"><span className="brand-mark" aria-hidden="true">湯</span><span>{text("title.topbar.tagline")}</span><span className="title-topbar-spacer" /></header>
          <div className="title-main-grid">
            <TitleHeroCharacter text={text} />
            <div className="title-center-column">
              <TitleLogoBlock text={text} />
              <ModeSelectionArea>
                <StoryModeCard text={text} action={{
                  label: text(storySave.valid ? "proto.play.story_choose" : storySave.exists ? "proto.play.story_check_save" : "proto.play.story_start"),
                  onClick: openStoryMode,
                }} progress={<SaveProgressBadge
                  label={text(storySave.valid ? "proto.play.story_saved" : storySave.exists ? "proto.play.story_save_needs_check" : "proto.play.story_no_save")}
                  detail={storySave.valid ? `${Object.keys(storyProgress?.visitedRegions ?? {}).length} / 5` : text("proto.play.story_map_intro")}
                />} />
                <FreeCookingModeCard text={text} action={{ label: titleActionPending ? text("proto.play.loading") : canContinueFree ? text("proto.play.continue") : text("proto.play.free_mode"), onClick: canContinueFree ? continueGame : startNewGame, disabled: Boolean(!savePort || titleActionPending || saveAvailability.storageUnavailable), tone: "primary" }} />
              </ModeSelectionArea>
              <div className="title-recipe-choice"><label htmlFor="recipe-choice">{text("proto.play.choose_recipe")}</label><select id="recipe-choice" value={selectedRecipeId} onChange={(event) => setSelectedRecipeId(event.target.value)}>{prototypeRecipes.map((recipe) => <option key={recipe.id} value={recipe.id}>{text(getRecipeNameKey(recipe.id))}</option>)}</select></div>
              {saveAvailability.storageUnavailable && <p className="inline-warning">{text("proto.play.save_storage_unavailable")}</p>}
              {saveAvailability.exists && !saveAvailability.valid && !saveAvailability.storageUnavailable && <p className="inline-warning">{text(saveAvailability.error === "save_rules_version_mismatch" ? "proto.play.save_rules_mismatch" : "proto.play.save_corrupt")}</p>}
              {notice && <p className="inline-notice">{notice}</p>}
            </div>
          </div>
          <TitleFooterMenu><GameButton action={{ label: text("proto.play.settings_open"), onClick: () => openSettings("title") }} />{/* No credits screen exists yet: shown disabled rather than as a dead button. */}<GameButton action={{ label: text("title.common.credits"), disabled: true }} /><label className="title-language"><span aria-hidden="true">◎</span><select aria-label={text("title.language")} value={locale} onChange={(event) => updateSettings({ locale: event.target.value as Locale })}><option value="ja">日本語</option><option value="en">English</option></select></label></TitleFooterMenu>
          <p className="title-footer">{text("proto.cooking.notice.provisional")}</p>
        </main>
      </TitleScreenLayout>
    );
  }

  if (!snapshot || !activeRecipe || !inventory) return <main className="loading-screen">{text("proto.play.error.generic")}</main>;

  const selectedSlot: RecipeSlot | null = selectedSlotId === null ? null : activeRecipe.slots[selectedSlotId] ?? null;
  const occupiedSlots = activeRecipe.slots.filter(Boolean).length;
  const selectedSeasoningCount = seasoningCountState(activeRecipe, selectedSeasoningId);
  const seasoningMasterLabel = selectedSeasoningCount.kind !== "legacy-quantity"
    ? ""
    : selectedSeasoningCount.masterVersion === "unversioned"
      ? text("proto.season.master_unversioned")
      : selectedSeasoningCount.masterVersion === "mixed"
        ? text("proto.season.master_mixed")
        : selectedSeasoningCount.masterVersion;
  const seasoningStatusMessage = selectedSeasoningCount.kind === "legacy-quantity"
    ? text("proto.season.legacy").replace("{grams}", String(selectedSeasoningCount.quantityGrams)).replace("{version}", seasoningMasterLabel)
    : selectedSeasoningCount.kind === "unsupported" ? text("proto.season.unsupported") : undefined;
  const paletteCards: PaletteCardView[] = paletteItems(prototypeCatalog, paletteCategory).map((item) => {
    const imageSrc = visualAssetUrl(item.visualAssetId);
    const storyStock = kitchenMode === "story" ? storyPort.stock() : null;
    const amount = storyStock
      ? `×${storyStock[item.id] ?? 0}`
      : snapshot.inventoryPolicy === "unlimited" ? "" : `${formatQuantity(inventory?.[item.id] ?? 0)}g`;
    // The catalogue category decides the command: toppings take a slot, soup/noodle replace the base, seasoning adds a line.
    const byCategory: Record<string, Pick<PaletteCardView, "selected" | "locked" | "draggable" | "onSelect">> = {
      topping: { selected: selectedIngredientId === item.id, locked: occupiedSlots >= 12, draggable: true, onSelect: () => { setSelectedIngredientId(item.id); const now = performance.now(); const last = lastPaletteAddRef.current; if (last && last.id === item.id && now - last.at < PALETTE_REPEAT_MS) return; lastPaletteAddRef.current = { id: item.id, at: now }; addToppingNow(item.id); } },
      seasoning: { selected: selectedSeasoningId === item.id, locked: seasoningCountLimits(item.id) === null, draggable: false, onSelect: () => selectSeasoning(item.id) },
      broth_source: { selected: activeRecipe.broth.sourceItems[0]?.ingredientId === item.id, locked: false, draggable: false, onSelect: () => changeBrothIngredient(item.id) },
      noodle: { selected: activeRecipe.noodles.ingredientId === item.id, locked: false, draggable: false, onSelect: () => changeNoodleIngredient(item.id) },
    };
    const behaviour = byCategory[item.category] ?? { selected: false, locked: true, draggable: false, onSelect: () => undefined };
    return { id: item.id, name: ingredientName(item.id, text), ...(imageSrc ? { imageSrc } : {}), amount, ...behaviour };
  });
  const bubbleKey = snapshot.lastEvaluation ? "proto.bubble.tasted" : occupiedSlots > 0 ? "proto.bubble.placed" : "proto.bubble.start";
  const seasoningChoices: SeasoningChoice[] = prototypeCatalog.ingredients.filter((item) => item.category === "seasoning" && seasoningCountLimits(item.id) !== null).map((item) => {
    const imageSrc = visualAssetUrl(item.visualAssetId);
    return { id: item.id, name: ingredientName(item.id, text), description: text(`proto.season.desc.${item.id}`), ...(imageSrc ? { imageSrc } : {}) };
  });
  const selectedSeasoningLimits = seasoningCountLimits(selectedSeasoningId);
  const tutorialHintKey = snapshot.lastEvaluation
    ? "proto.play.help.improve"
    : occupiedSlots > 0
      ? "proto.play.help.taste"
      : "proto.play.help.add_topping";

  return (
    <main className="kitchen-screen ks-root" data-mode={kitchenMode} data-reduced-motion={settings.reducedMotion}>
      <div className="ks-stage" data-tasting={presentation ? "true" : undefined} inert={showLeaveDialog}>
        <CookingFxOverlay reducedMotion={settings.reducedMotion} />
        <KoharuReactions reducedMotion={settings.reducedMotion} />
        <IdleNudge hintKey={tutorialHintKey} targetSelector={occupiedSlots > 0 && !snapshot.lastEvaluation ? ".kitchen-taste" : snapshot.lastEvaluation ? undefined : ".ingredient-panel"} text={text} reducedMotion={settings.reducedMotion} disabled={Boolean(presentation)} />
        <div className="ks-utility">
          <button className="text-button back-button" onClick={() => { if (kitchenMode === "story") { leaveStoryKitchen(); return; } returnToTitle(); }}>← {text(kitchenMode === "story" ? "proto.play.story_back_to_map" : "proto.play.back_title")}</button>
          <div className="header-actions">
            <button className="text-button" onClick={() => openSettings("kitchen")}>{text("proto.play.settings_open")}</button>
            <select aria-label={text("proto.play.settings_language")} value={locale} onChange={(event) => updateSettings({ locale: event.target.value as Locale })}>
              <option value="ja">日本語</option><option value="en">English</option>
            </select>
            <span className={`save-indicator ${saveState}`} role="status" aria-live="polite" aria-label={text(`proto.play.save_state.${saveState}`)} title={text(`proto.play.save_state.${saveState}`)}>
              {saveState === "saved" ? "●" : saveState === "failed" ? "!" : "○"}
            </span>
          </div>
        </div>

        <header className="ks-sign" data-role="kitchen.sign">
          <MockFrame kind="plate"><div className="ks-sign-text"><strong data-role="kitchen.hud-title">{hud.title}</strong>{hud.subtitle ? <small data-role="kitchen.hud-subtitle">{hud.subtitle}</small> : <small>{text("proto.ui.sign_subtitle")}</small>}</div></MockFrame>
        </header>
        {hud.goal ? <p className="ks-goal" data-role="kitchen.goal">{hud.goal}</p> : null}
        <div className="ks-nav" data-role="kitchen.topnav">
          <GameTopNav label={text("proto.ui.game_navigation")} cooking={text("proto.ui.nav.cooking")} map={text("proto.ui.nav.map")} shop={text("proto.ui.nav.shop")} events={text("proto.ui.nav.events")} currency={hud.right} showCoin={hud.showCoin}{...(kitchenMode === "story" ? { onMap: leaveStoryKitchen, onShop: () => (storyDraftSafe() && setStoryShopOpen(true)) } : {})} />
        </div>
        <div className="ks-tabs" data-role="kitchen.tabs">
          <StepTabs selected={kitchenStep} onSelect={(id) => jumpTo(id, KITCHEN_STEP_SECTION[id])} label={text("proto.play.kitchen")} labels={stepLabels} />
        </div>

        <CharacterSidebar label={text("proto.ui.koharu_panel")} name={text("proto.ui.koharu_name")} portrait={storyMapPortrait ?? ""}>{text(bubbleKey)}</CharacterSidebar>

        <GamePanelFrame className="ingredient-panel ks-palette" id="toppings-panel">
          <div className="panel-title-row"><h2><span aria-hidden="true" className="ks-title-icon">🧺</span>{text("proto.ui.palette_title")}</h2></div>
          <IngredientPalette
            category={paletteCategory}
            onCategory={(id) => { setPaletteGridDir("cat"); setPaletteCategory(id); setPalettePage(1); audioServiceRef.current?.play("sfx.tab_switch", { ownerScene: "cooking" }); }}
            page={palettePage}
            onPage={(next) => { setPaletteGridDir(next > palettePage ? "next" : "prev"); setPalettePage(next); }}
            cards={paletteCards}
            skinText={skinText}
            labels={{ categories: { all: text("proto.palette.all"), soup: text("proto.palette.soup"), noodle: text("proto.palette.noodle"), seasoning: text("proto.palette.seasoning"), topping: text("proto.palette.topping"), aroma: text("proto.palette.aroma") }, notReady: text("proto.palette.not_ready"), ariaLabel: text("proto.play.select_ingredient"), prev: text("proto.palette.prev"), next: text("proto.palette.next"), selectIngredient: text("proto.play.select_ingredient") }}
          />
        </GamePanelFrame>

        <section className="dish-column ks-bowl" id="recipe-panel" aria-label={text("proto.play.kitchen")}>
          <BowlStage><Suspense fallback={<div className="dish-canvas" role="img" aria-label={text("proto.play.bowl")} />}>
            <PlatingCanvasBoundary
              recipe={reviewToppingRecipe(activeRecipe)}
              reviewCompositeAssetId={reviewCompositeFixture(activeRecipe.vesselId)}
              selectedSlotId={selectedSlotId}
              vesselMask={prototypeVesselMask}
              vesselLabel={text("proto.play.bowl")}
              compositePendingLabel={text("proto.play.noodle_soup_composite_pending")}
              onDragStart={handleDragStart}
              onDragMove={handleDragMove}
              onDragEnd={handleDragEnd}
              onDragCancel={handleDragCancel}
              onSelectSlot={setSelectedSlotId}
              onDropIngredient={addToppingAtDrop}
            />
          </Suspense></BowlStage>
        </section>
        <div className="ks-bowlbar" role="group" aria-label={text("proto.play.bowl")}>
          <ToolButton icon="undo" label={text("proto.tool.undo")} onPress={() => applyHistory("undo")} disabled={snapshot.undoRecipes.length === 0} role="kitchen.undo" />
          <ToolButton icon="redo" label={text("proto.tool.redo")} onPress={() => applyHistory("redo")} disabled={snapshot.redoRecipes.length === 0} role="kitchen.redo" />
          <ToolButton icon="auto" label={text("proto.tool.auto")} disabled={!activeRecipe.slots.some((slot) => slot && !slot.placement.locked)} onPress={autoArrangeNow} role="kitchen.auto" />
          <ToolButton icon="reset" label={text("proto.tool.reset")} disabled={!differsFromInitialArrangement(activeRecipe, prototypeRecipes.find((candidate) => candidate.id === activeRecipe.id))} onPress={resetPlacementNow} role="kitchen.reset" />
          <ToolButton icon="zoom" label={text("proto.tool.zoom")} onPress={() => setZoomOpen(true)} role="kitchen.zoom" />
        </div>
        <p className="ks-dragnote" role="note" data-role="kitchen.dragnote">{text("proto.play.drag_note")}</p>

        <SeasoningPanel
          title={text("proto.season.title")} usesLabel={text("proto.season.uses")} hint={text("proto.season.hint")}
          choices={seasoningChoices} selectedId={selectedSeasoningId} onSelectId={setSelectedSeasoningId}
          count={selectedSeasoningCount.kind === "count" ? selectedSeasoningCount.count : -1}
          countMin={selectedSeasoningLimits?.minCount ?? 0} countMax={selectedSeasoningLimits?.maxCount ?? 0}
          statusMessage={seasoningStatusMessage} countDisabled={selectedSeasoningCount.kind === "unsupported"}
          countLabel={(n) => text("proto.season.count").replace("{n}", String(n))}
          onCount={(n) => setSeasoningCountNow(selectedSeasoningId, n)} prevLabel={text("proto.season.prev")} nextLabel={text("proto.season.next")}
        />

        {bowlPanelOpen ? <BowlSelectPanel title={text("proto.bowl.title")} closeLabel={text("proto.bowl.close")} preparingLabel={text("proto.bowl.preparing")} currentLabel={text("proto.bowl.current")}
          options={bowlOptions(vesselSource.vessels, activeRecipe.vesselId)} name={text}
          previewUrl={(assetId, file) => Object.entries(bowlPreviewUrls).find(([path]) => path.endsWith(`/${assetId.toLowerCase()}/${file}`))?.[1]}
          onSelect={selectBowl} onClose={closeBowlPanel} /> : null}
        {zoomOpen && activeRecipe ? <BowlZoomModal title={text("proto.zoom.title")} closeLabel={text("proto.zoom.close")} zoomLabel={text("proto.zoom.levels")} zoom={zoomLevel} onZoom={setZoomLevel} onClose={closeZoom}>
          <Suspense fallback={<div className="dish-canvas" role="img" aria-label={text("proto.play.bowl")} />}>
            <PlatingCanvasBoundary key={zoomLevel} recipe={reviewToppingRecipe(activeRecipe)} reviewCompositeAssetId={reviewCompositeFixture(activeRecipe.vesselId)} selectedSlotId={null} vesselMask={prototypeVesselMask} vesselLabel={text("proto.zoom.title")}
              compositePendingLabel={text("proto.play.noodle_soup_composite_pending")}
              onDragStart={() => false} onDragMove={() => { throw new Error("zoom_view_only"); }} onDragEnd={() => { throw new Error("zoom_view_only"); }} onDragCancel={() => undefined} onSelectSlot={() => undefined} />
          </Suspense>
        </BowlZoomModal> : null}
        {storyShopOpen && kitchenMode === "story" ? <DialogFocusScope onClose={() => { setStoryShopOpen(false); reloadStorySession(); }}><div className="zoom-backdrop" data-role="story-shop-backdrop" onClick={(event) => { if (event.target === event.currentTarget) { setStoryShopOpen(false); reloadStorySession(); } }}>
          <div className="zoom-dialog story-shop mock-frame mock-panel" role="dialog" aria-modal="true" aria-label={text("proto.ui.nav.shop")} data-role="story.shop">
            <header className="zoom-header"><strong>{text("proto.ui.nav.shop")}</strong><button type="button" className="secondary-button zoom-close" data-role="story.shop-close" onClick={() => { setStoryShopOpen(false); reloadStorySession(); }}>{text("proto.zoom.close")}</button></header>
            <StoryKitchenPanel port={storyPort} catalogue={prototypeCatalog} rules={prototypeRules} startingRecipe={prototypeRecipes[0]!} contests={storyContests}
              calendar={(storySeasonData as unknown as RegionalSeasonData).calendar} completedEventIds={() => storyPort.completedEventIds} lang={locale} text={text}
              onChanged={() => setStoryTick((value) => value + 1)} />
          </div>
        </div></DialogFocusScope> : null}

        <aside className="control-column ks-right" aria-label={text("proto.play.score")}>
          <GamePanelFrame className="evaluation-panel" id="evaluation-panel">
            <div className="ks-scroll" ref={rightScrollRef}>
              <section className="ks-section" id="ks-sec-recipe">
                <RecipeSummaryPanel><div className="dish-heading">
                  <select aria-label={text("proto.play.recipe")} value={activeRecipe.id} onChange={(event) => {
                    const recipe = prototypeRecipes.find((candidate) => candidate.id === event.target.value);
                    if (recipe) updateRecipe(recipe);
                  }}>
                    {prototypeRecipes.map((recipe) => <option key={recipe.id} value={recipe.id}>{text(getRecipeNameKey(recipe.id))}</option>)}
                  </select>
                  <span className="ks-edit-mark" aria-hidden="true">✎</span>
                </div></RecipeSummaryPanel>
                <p className="ks-recipe-desc">{text("proto.ui.recipe_desc")}</p>
              </section>
              <section className="ks-section" id="ks-sec-tasting">
                <div className="panel-title-row"><h2><span aria-hidden="true" className="ks-title-icon">🍲</span>{text("proto.play.score")}</h2><span className={snapshot.lastEvaluation ? "confirmed-tag" : "preview-tag"}>{snapshot.lastEvaluation ? text("proto.play.tasted") : text("proto.play.preview")}</span></div>
                <div className="ks-gauges" role="group" aria-label={text("proto.play.score")}>
                  {scoreAxes.map((axis, index) => <FlatGauge key={axis} tone={(["red", "amber", "blue", "purple", "green", "amber"] as const)[index]!} value={(previewEvaluation?.scores[axis] ?? 0) / 100} label={text(`proto.play.axes.${axis}`)} valueText={String(previewEvaluation?.scores[axis] ?? "—")} />)}
                </div>
                {currentRecipeAlreadyTasted ? <button type="button" className="secondary-button ks-replay" data-role="tasting.open-replay" onClick={() => snapshot && openTastingPresentation(snapshot)}>{text("proto.tasting.replay_from_panel")}</button> : null}
                <div className="cost-row"><span>{text("proto.play.total_cost")}</span><strong>{previewEvaluation?.totalIngredientCostCoins ?? "—"} coin</strong></div>
              </section>
              <section className="ks-section" id="ks-sec-plating">
                <div className="used-ingredients-heading"><strong><span aria-hidden="true" className="ks-title-icon">🧺</span>{text("proto.ui.used_items")}</strong><span className="slot-counter">{occupiedSlots} / 12</span></div>
                <UsedIngredientGrid label={text("proto.play.toppings")}>
                  <div className="slot-grid" onKeyDown={(event) => {
                    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".slot-tile"));
                    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
                    if (event.key === "Escape") { setSelectedSlotId(null); return; }
                    const destination = getSlotGridDestination(index, event.key, buttons.length);
                    if (destination === null) return;
                    event.preventDefault(); buttons[destination]?.focus(); setSelectedSlotId(destination);
                  }}>
                    {activeRecipe.slots.map((slot, index) => {
                      const art = slot ? visualAssetUrl(prototypeCatalog.ingredients.find((item) => item.id === slot.ingredientId)?.visualAssetId) : undefined;
                      return <button key={index} className={`slot-tile ${slot ? "occupied" : "empty"} ${selectedSlotId === index ? "selected" : ""}`} data-pulse={slotPulses.get(index)} onClick={() => setSelectedSlotId(index)} aria-pressed={selectedSlotId === index} aria-label={`${String(index + 1).padStart(2, "0")} ${slot ? ingredientName(slot.ingredientId, text) : "+"}`}>
                        <span className="slot-number">{String(index + 1).padStart(2, "0")}</span>
                        {art ? <img className="slot-food-art" src={art} alt="" /> : null}
                        <span className="slot-name">{slot ? ingredientName(slot.ingredientId, text) : "+"}</span>
                      </button>;
                    })}
                  </div>
                </UsedIngredientGrid>
                {selectedSlot && <div className="selected-slot-tools" data-role="kitchen.slot-tools">
                  <div className="portion-stepper" role="group" aria-label={text("proto.play.portion")}>
                    <span>{text("proto.play.portion")}</span>
                    <button className="secondary-button" aria-label={text("proto.play.portion_less")} onClick={() => stepToppingPortion(selectedSlot, -1)}>−</button>
                    <strong data-role="kitchen.portion">×{Number(selectedSlot.portion.toFixed(2))}</strong>
                    <button className="secondary-button" aria-label={text("proto.play.portion_more")} onClick={() => stepToppingPortion(selectedSlot, 1)}>＋</button>
                  </div>
                  <div className="selected-actions">
                    {prototypeCatalog.techniques.filter((technique) => technique.allowedIngredientIds.includes(selectedSlot.ingredientId)).map((technique) => (
                      <button key={technique.id} className="secondary-button" onClick={() => applyTechnique({ kind: "topping", slotId: selectedSlot.slotId }, technique.id)} disabled={selectedSlot.techniqueId === technique.id}>{technique.id === "tech.roast_onion" ? text("proto.play.roast") : techniqueName(technique.id, text)}</button>
                    ))}
                    <button className="danger-button" onClick={removeSelectedTopping}>{text("proto.play.remove_topping")}</button>
                  </div>
                </div>}
              </section>
              <section className="ks-section" id="ks-sec-cooking">
                <div className="ks-baseinfo">
                  <div className="ks-baseinfo-row"><span>{text("proto.play.bowl")}</span><strong>{text("proto.play.vessel.indigo")}</strong><button type="button" className="secondary-button" data-role="kitchen.bowl-change" onClick={() => setBowlPanelOpen(true)}>{text("proto.ui.bowl_change")}</button></div>
                  <div className="ks-baseinfo-pair">
                    <div className="ks-baseinfo-row" id="broth-component"><span>{text("proto.play.broth")}</span><strong>{ingredientName(activeRecipe.broth.sourceItems[0]?.ingredientId ?? "", text)}</strong></div>
                    <div className="ks-baseinfo-row"><span>{text("proto.play.noodles")}</span><strong>{ingredientName(activeRecipe.noodles.ingredientId, text)}</strong></div>
                  </div>
                  <div className="technique-actions">
                    {prototypeCatalog.techniques.filter((technique) => technique.allowedIngredientIds.includes(activeRecipe.broth.sourceItems[0]?.ingredientId ?? "")).map((technique) => (
                      <button key={technique.id} className="secondary-button" onClick={() => applyTechnique({ kind: "broth", sourceIndex: 0 }, technique.id)} disabled={activeRecipe.broth.sourceItems[0]?.techniqueId === technique.id}>{techniqueName(technique.id, text)}</button>
                    ))}
                  </div>
                </div>
              </section>
              <section className="ks-hintbox" aria-label={text("proto.ui.hint_title")}>
                <h3><span aria-hidden="true" className="ks-title-icon">💡</span>{text("proto.ui.hint_title")}</h3>
                <p>{text(snapshot.lastEvaluation ? "proto.play.help.improve" : tutorialHintKey)}</p>
                <p className="ks-draftnote" role="note">{text("proto.play.auto_arrange_draft_note")}</p>
                <div className="notice-area" role="status" aria-live="polite">{notice}</div>
              </section>
              {snapshot.tastingHistory.length > 0 && (
                <section className="tasting-history" aria-label={text("proto.play.history_title")}>
                  <h3>{text("proto.play.history_title")}</h3>
                  <ol>
                    {snapshot.tastingHistory.slice().reverse().map((entry, reverseIndex) => {
                      const prior = snapshot.tastingHistory[snapshot.tastingHistory.length - reverseIndex - 2];
                      const change = prior ? entry.evaluation.scores.taste - prior.evaluation.scores.taste : null;
                      return (
                        <li key={entry.transactionId}>
                          <span>{entry.recipeRevision}: {text("proto.play.axes.taste")} {entry.evaluation.scores.taste}</span>
                          {change !== null && <strong className={change > 0 ? "score-improved" : change < 0 ? "score-decreased" : ""}>{change > 0 ? "+" : ""}{change}</strong>}
                          {entry.changesFromPrevious.length > 0 && <small>{entry.changesFromPrevious.map(formatRecipeChange).map((key) => text(`proto.play.change.${key}`)).join(" · ")}</small>}
                          {entry.changesFromPrevious.length === 0 && prior && <small>{text("proto.play.no_recipe_changes")}</small>}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}
            </div>
          </GamePanelFrame>
        </aside>
        <div className="ks-actions" data-role="kitchen.actions">
          <MockActionButton tone="taste" label={text("proto.play.taste")} disabled={!previewEvaluation || currentRecipeAlreadyTasted} disabledReason={currentRecipeAlreadyTasted ? text("proto.play.taste_disabled.already") : text("proto.play.taste_disabled.empty")} onPress={tasteNow} className="kitchen-taste" />
          <MockActionButton tone="save" label={text("proto.play.save")} onPress={saveNow} className="kitchen-save" />
          <MockActionButton tone="sale" label={text("proto.ui.sale_short")} ariaLabel={text("proto.ui.sale_unavailable")} disabledReason={text("proto.ui.sale_unavailable")} disabled />
        </div>
        {presentation ? <TastingPresentation key={presentation.key} recipe={presentation.recipe} reducedMotion={settings.reducedMotion}
          {...(tastingRankConfig ? (() => { const result = rankTasting(presentation.evaluation.scores, tastingRankConfig); return { rank: { label: result.rank, index: result.rankIndex, line: text(`proto.tasting.rank.${result.rank}`) } }; })() : reviewRankFixture() ? { rank: { ...reviewRankFixture()!, line: text(`proto.tasting.rank.${reviewRankFixture()!.label}`) } } : {})}
          gauges={scoreAxes.map((axis, index): TastingGauge => {
            const delta = compareTastings(presentation.evaluation.scores, presentation.previous?.scores).deltas?.[axis];
            return { axis, label: text(`proto.play.axes.${axis}`), value: presentation.evaluation.scores[axis], tone: (["red", "amber", "blue", "purple", "green", "amber"] as const)[index]!, ...(delta === undefined ? {} : { delta: { text: formatDelta(delta), direction: delta > 0 ? "up" as const : delta < 0 ? "down" as const : "same" as const } }) };
          })}
          portraitSrc={storyMapPortrait ?? ""} speakerName={text("proto.ui.koharu_name")}
          trendKind={compareTastings(presentation.evaluation.scores, presentation.previous?.scores).trend}
          lines={{ intro: text("proto.tasting.line.intro"), reveal: text("proto.tasting.line.reveal"), result: text("proto.tasting.line.result"), comment: (() => { const key = createTasteFeedback(presentation.evaluation).diagnosticTextKey; return text(key ?? "proto.tasting.comment_default"); })(), trend: text(tastingTrendKey(compareTastings(presentation.evaluation.scores, presentation.previous?.scores).trend)), hint: text(tastingHintKey(compareTastings(presentation.evaluation.scores, presentation.previous?.scores).weakestAxis)) }}
          labels={{ dialog: text("proto.tasting.title"), stage: text("proto.tasting.stage"), skip: text("proto.tasting.skip"), replay: text("proto.tasting.replay"), back: text("proto.tasting.back"), commentTitle: text("proto.tasting.comment_title"), deltaLabel: text("proto.tasting.delta_label"), stampImproved: text("proto.tasting.stamp.improved") }}
          renderStage={(stageProps) => (
            <Suspense fallback={<div className="dish-canvas" role="img" aria-label={text("proto.play.bowl")} />}>
              <TastingPixiStageBoundary {...stageProps} vesselLabel={text("proto.tasting.stage")} compositePendingLabel={text("proto.play.noodle_soup_composite_pending")} />
            </Suspense>
          )}
          onBackToEdit={closeTastingPresentation} /> : null}
      </div>
      {showLeaveDialog && <div className="save-confirm-backdrop">
        <section className="save-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="leave-unsaved-title" onKeyDown={(event) => { if (event.key === "Escape") setShowLeaveDialog(false); }}>
          <h2 id="leave-unsaved-title">{text("title.confirm.leave_unsaved")}</h2>
          <p>{text("title.error.write_failed")}</p>
          <div className="save-confirm-actions">
            <button className="primary-button" type="button" onClick={saveAndReturnToTitle}>{text("title.confirm.save_and_leave")}</button>
            <button className="secondary-button" type="button" onClick={discardAndReturnToTitle}>{text("title.confirm.discard_and_leave")}</button>
            <button className="text-button" type="button" autoFocus onClick={() => setShowLeaveDialog(false)}>{text("title.common.cancel")}</button>
          </div>
        </section>
      </div>}
    </main>
  );
}

function formatRecipeChange(change: string): string {
  if (change.startsWith("slot:")) return `topping_${Number(change.slice(5)) + 1}`;
  if (change === "vesselId") return "vessel";
  return change;
}

function ingredientName(ingredientId: string, text: (key: string) => string): string {
  const seed = prototypeIngredientSeeds.find((item) => item.id === ingredientId);
  return seed ? text(seed.nameKey) : ingredientId;
}

function formatQuantity(quantity: number): string {
  return Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(1);
}

function techniqueName(techniqueId: string, text: (key: string) => string): string {
  const keys: Readonly<Record<string, string>> = {
    "tech.clear_stock": "proto.play.technique.clear_stock",
    "tech.roast_onion": "proto.play.technique.roast_onion",
    "tech.salt_balance": "proto.play.technique.salt_balance",
  };
  return text(keys[techniqueId] ?? techniqueId);
}
