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
import type { EvaluationResult, PrototypeRecipe, RecipeSlot, TechniqueTarget } from "../../systems/cooking/prototype/index.js";
import { LocalStoragePrototypeCookingSavePort } from "../../systems/save/local-storage-prototype-save.js";
import { createGameSessionStoryProgressPort, STORY_INITIAL_MONEY } from "../screens/game-session-story-progress-port.js";
import { MemoryPrototypeCookingSavePort, type PrototypeCookingSavePort } from "../../systems/save/prototype-cooking-save.js";
import { DEFAULT_SETTINGS, SettingsService, WebStorageSettingsPort, type UserSettings } from "../../systems/shell/settings-service.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import { containsPoint } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import { screenToVesselPoint } from "../../systems/plating/geometry/coordinate-transform.js";
import type { PlatingDragRelease } from "../../core/application/prototype-plating-drag.js";
import type { PlacementNudgeDirection } from "../../systems/plating/interaction/keyboard-nudge.js";
import { createArrangementGeometryScore } from "../../systems/plating/geometry/arrangement-geometry.js";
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
import { FlatGauge, MockActionButton, MockRoundButton } from "./MockControls.js";
import "./kitchen-stage.css";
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
  prototypeArrangementFootprints,
  prototypeFootprintCatalog,
  prototypeVesselMask,
} from "./prototype-data.js";
import { bowlOpeningViewport } from "./plating-canvas-geometry.js";

type Locale = "ja" | "en";
type Screen = "title" | "kitchen" | "settings" | "story-entry" | "story-map" | "story-kitchen";
type SaveAvailability = { exists: boolean; valid: boolean; error?: string; storageUnavailable?: boolean };

const SAVE_SLOT = "browser-prototype";
const dictionaries = {
  ja: { ...uiJa, ...storyJa, ...cookingJa, ...titleJa },
  en: { ...uiEn, ...storyEn, ...cookingEn, ...titleEn },
};
const scoreAxes = ["taste", "texture", "visual", "novelty", "regionalIdentity", "costEfficiency"] as const;
const PlatingCanvasBoundary = lazy(() => import("./PlatingCanvas.js").then((module) => ({ default: module.PlatingCanvas })));
const bowlPreviewUrls = import.meta.glob("../../../assets/food/bowls/*/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const foodImageUrls = import.meta.glob("../../../assets/food/**/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const storyMapImages = import.meta.glob(["../../../assets/backgrounds/harbor-kitchen-20261012.png", "../../../assets/characters/portraits/ch001/*.png"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const storyMapBackground = Object.entries(storyMapImages).find(([path]) => path.endsWith("harbor-kitchen-20261012.png"))?.[1];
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

export function CookingWorkbenchScreen() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const locale = settings.locale;
  const skinText = useMemo(() => createSkinCookingText(locale), [locale]);
  const [screen, setScreen] = useState<Screen>("title");
  const storyPort = useMemo(() => createGameSessionStoryProgressPort(), []);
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
  const [addQuantity, setAddQuantity] = useState(8);
  const [selectedSeasoningId, setSelectedSeasoningId] = useState("ingredient.salt");
  const [seasoningQuantity, setSeasoningQuantity] = useState(1);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed">("idle");
  const sessionRef = useRef<PrototypeCookingSession | null>(null);
  /** "story" = the shared kitchen over the story GameSession (committed through the story port, never the free-cooking slot). */
  const kitchenModeRef = useRef<"free" | "story">("free");
  const [kitchenMode, setKitchenMode] = useState<"free" | "story">("free");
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
  }, [text]);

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

  const updateSettings = useCallback((patch: Partial<Omit<UserSettings, "schemaVersion">>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    const result = settingsServiceRef.current?.save(next);
    if (result && !result.ok) setNotice(text("proto.play.settings_save_failed"));
    else setNotice("");
  }, [settings, text]);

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

  const persistAndRefresh = useCallback((session = sessionRef.current): boolean => {
    if (!session) return false;
    audioServiceRef.current?.disposeScene("tasting");
    setSnapshot(session.snapshot);
    if (kitchenModeRef.current === "story") {
      const committed = storyPort.commitKitchen({ cooking: session.snapshot, consume: {}, transactionId: null });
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
    const opened = openLiveStorySession(storyDeps());
    if (!opened.ok) { setScreen("story-kitchen"); return; }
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
  }, [storyDeps]);

  const leaveStoryKitchen = useCallback(() => {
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
  }, []);

  /** The shop panel changes the committed story kitchen (packs, tastings, contest, day); reload the live session from it. */
  const reloadStorySession = useCallback(() => {
    const opened = openLiveStorySession(storyDeps());
    if (!opened.ok) return;
    sessionRef.current = opened.value;
    dragBridgeRef.current = new PrototypePlatingDrag(opened.value);
    setSnapshot(opened.value.snapshot);
    setStoryTick((value) => value + 1);
  }, [storyDeps]);

  const returnToTitle = useCallback(() => {
    if (saveState === "failed" && sessionRef.current) setShowLeaveDialog(true);
    else setScreen("title");
  }, [saveState]);

  const saveAndReturnToTitle = useCallback(() => {
    if (!persistAndRefresh()) return;
    setShowLeaveDialog(false);
    setScreen("title");
  }, [persistAndRefresh]);

  const discardAndReturnToTitle = useCallback(() => {
    try { recoveryPort?.remove(SAVE_SLOT); }
    catch { setNotice(text("proto.play.save_failed")); return; }
    sessionRef.current = null;
    dragBridgeRef.current = null;
    setSnapshot(null);
    setSelectedSlotId(null);
    setShowLeaveDialog(false);
    setSaveState("idle");
    setScreen("title");
  }, [recoveryPort, text]);

  const installSession = useCallback((session: PrototypeCookingSession) => {
    kitchenModeRef.current = "free";
    setKitchenMode("free");
    sessionRef.current = session;
    dragBridgeRef.current = new PrototypePlatingDrag(session);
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

  const changeComponentQuantity = useCallback((component: "brothSource" | "brothVolume" | "noodles", quantity: number) => {
    const session = sessionRef.current;
    if (!session || !Number.isFinite(quantity) || quantity <= 0) return;
    try {
      if (component === "brothSource") session.setBrothSourceQuantity(0, quantity);
      else if (component === "brothVolume") session.setBrothVolume(quantity);
      else session.setNoodleQuantity(quantity);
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
      session.setBrothSourceIngredient(0, ingredientId);
      persistAndRefresh(session);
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

  const addSeasoningNow = useCallback((ingredientId = selectedSeasoningId) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      session.addSeasoning(ingredientId, Number(seasoningQuantity));
      persistAndRefresh(session);
      setNotice("");
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, seasoningQuantity, selectedSeasoningId, text]);

  const changeSeasoningQuantity = useCallback((index: number, quantity: number) => {
    const session = sessionRef.current;
    if (!session || !Number.isFinite(quantity) || quantity <= 0) return;
    try {
      session.setSeasoningQuantity(index, quantity);
      persistAndRefresh(session);
      setNotice("");
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);

  const removeSeasoning = useCallback((index: number) => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      session.removeSeasoning(index);
      persistAndRefresh(session);
      setNotice("");
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);

  /** Step tabs move the right-hand window to the matching section; they never change the recipe. */
  const jumpTo = useCallback((step: KitchenStep, sectionId: string) => {
    setKitchenStep(step);
    const scroller = rightScrollRef.current;
    const section = scroller?.querySelector<HTMLElement>(`#${sectionId}`);
    if (scroller && section) scroller.scrollTo({ top: section.offsetTop, behavior: settings.reducedMotion ? "auto" : "smooth" });
  }, [settings.reducedMotion]);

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
      persistAndRefresh(session);
      setNotice("");
    } catch (error) {
      const code = error instanceof Error ? error.message : "operation_failed";
      setNotice(code === "topping_slots_full" ? text("proto.play.error.slots_full") : code.includes("locked") ? text("proto.play.error.locked") : text("proto.play.error.generic"));
    }
  }, [addQuantity, persistAndRefresh, selectedIngredientId, text]);

  const addToppingAtDrop = useCallback((ingredientId: string, point: Point2, canvasViewport: ViewportRect): void => {
    const session = sessionRef.current;
    if (!session) return;
    const placement = screenToVesselPoint(point, bowlOpeningViewport(canvasViewport));
    if (!containsPoint(prototypeVesselMask, placement)) {
      setNotice(text("proto.play.error.outside"));
      return;
    }
    try {
      const slotId = session.snapshot.recipe.slots.findIndex((slot) => slot === null);
      session.addTopping(ingredientId, Number(addQuantity), placement);
      setSelectedIngredientId(ingredientId);
      setSelectedSlotId(slotId);
      persistAndRefresh(session);
      setNotice("");
    } catch (error) {
      const code = error instanceof Error ? error.message : "operation_failed";
      setNotice(code === "topping_slots_full" ? text("proto.play.error.slots_full") : code.includes("locked") ? text("proto.play.error.locked") : text("proto.play.error.generic"));
    }
  }, [addQuantity, persistAndRefresh, text]);

  const autoArrangeNow = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    const layouts = prototypeArrangementCatalog.vessels["vessel.indigo_bowl"] ?? [];
    try {
      const result = session.autoArrange({
        layoutVersion: prototypeArrangementCatalog.layoutVersion,
        mask: prototypeVesselMask,
        templates: layouts,
        // Alpha footprints are measured from the actual sprites, while vessel geometry and weights
        // remain explicitly prototype-only. The catalog and score are not production tuning.
        score: createArrangementGeometryScore({
          footprints: prototypeArrangementFootprints,
          vesselMask: prototypeVesselMask,
          resolution: 48,
          weights: prototypeFootprintCatalog.geometryLossWeights,
        }),
      });
      if (result.templateId === null) return;
      if (!persistAndRefresh(session)) return;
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
    setNotice("");
  }, [persistAndRefresh]);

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
        const committed = storyPort.commitKitchen({ cooking: session.snapshot, consume: required, transactionId: requestId });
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
        return;
      }
      session.confirmTasting(requestId);
      audioServiceRef.current?.play("sfx.taste", { ownerScene: "cooking" });
      const diagnosticKey = session.tastingFeedback().diagnosticTextKey;
      const persisted = persistAndRefresh(session);
      if (persisted) audioServiceRef.current?.transitionBgm("bgm.tasting", 450, { ownerScene: "tasting" });
      setNotice(persisted ? `${text("proto.play.confirmed")}${diagnosticKey ? ` ${text(diagnosticKey)}` : ""}` : text("proto.play.save_failed"));
    } catch (error) {
      const code = error instanceof Error ? error.message : "tasting_failed";
      setNotice(code.startsWith("insufficient_inventory") ? text("proto.play.error.insufficient") : text("proto.play.error.generic"));
    }
  }, [persistAndRefresh, reloadStorySession, storyPort, text]);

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
      persistAndRefresh();
      setNotice("");
    } else if (!result.accepted && result.reason === "outside_mask") {
      audioServiceRef.current?.play("sfx.alert", { ownerScene: "cooking" });
      setNotice(text("proto.play.error.outside"));
    } else if (!result.accepted) {
      setNotice(text("proto.play.error.generic"));
    }
    return result;
  }, [persistAndRefresh, text]);

  const handleDragCancel = useCallback(() => {
    dragBridgeRef.current?.cancel();
  }, []);

  const nudgeSelected = useCallback((direction: PlacementNudgeDirection) => {
    if (selectedSlotId === null) return;
    const result = dragBridgeRef.current?.nudge(selectedSlotId, direction, prototypeVesselMask);
    if (!result?.accepted) {
      if (result?.reason === "outside_mask") setNotice(text("proto.play.error.outside"));
      else if (result?.reason === "locked") setNotice(text("proto.play.error.locked"));
      return;
    }
    if (result.changed) { persistAndRefresh(); setNotice(""); }
  }, [persistAndRefresh, selectedSlotId, text]);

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
    } catch { setNotice(text("proto.play.error.generic")); }
  }, [persistAndRefresh, text]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(100);
  const closeZoom = useCallback(() => setZoomOpen(false), []);
  const saveNow = useCallback(() => { persistAndRefresh(); }, [persistAndRefresh]);
  let previewEvaluation: EvaluationResult | undefined;
  if (sessionRef.current && snapshot) {
    try { previewEvaluation = sessionRef.current.preview().evaluation; } catch { previewEvaluation = snapshot.lastEvaluation; }
  }

  // The cooking screen is entered from free cooking today; the story branch reads the real story GameSession values.
  const hudSource: KitchenHudSource = kitchenMode === "story"
    ? { kind: "story", gameDay: storyPort.gameDay, money: storyPort.money, calendar: (storySeasonData as unknown as RegionalSeasonData).calendar }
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
    return <StoryMapController
      port={storyPort}
      lang={locale}
      gameDay={storyPort.gameDay}
      objectiveFacts={readStoryObjectiveFacts(storyPort)}
      onRequestObjective={openStoryKitchen}
      money={startNewStory ? STORY_INITIAL_MONEY : storyProgress?.money ?? storyPort.money}
      startNewStory={startNewStory}
      {...(storyMapBackground ? { backgroundSrc: storyMapBackground } : {})}
      {...(storyMapPortrait ? { portraitSrc: storyMapPortrait } : {})}
      onChange={(progress) => {
        setStoryProgress(progress);
        setStorySave({ exists: true, valid: true });
      }}
      onBack={() => { setStartNewStory(false); setScreen("title"); }}
    />;
  }

  if (screen === "title") {
    return (
      <TitleScreenLayout>
        <main className="title-screen" data-reduced-motion={settings.reducedMotion}>
          <header className="title-topbar"><span className="brand-mark" aria-hidden="true">湯</span><span>兵庫・港町のラーメン屋台</span><span className="title-topbar-spacer" /></header>
          <div className="title-main-grid">
            <TitleHeroCharacter />
            <div className="title-center-column">
              <TitleLogoBlock text={text} />
              <ModeSelectionArea>
                <StoryModeCard action={{
                  label: text(storySave.valid ? "proto.play.story_choose" : storySave.exists ? "proto.play.story_check_save" : "proto.play.story_start"),
                  onClick: openStoryMode,
                }} progress={<SaveProgressBadge
                  label={text(storySave.valid ? "proto.play.story_saved" : storySave.exists ? "proto.play.story_save_needs_check" : "proto.play.story_no_save")}
                  detail={storySave.valid ? `${Object.keys(storyProgress?.visitedRegions ?? {}).length} / 5` : text("proto.play.story_map_intro")}
                />} />
                <FreeCookingModeCard action={{ label: titleActionPending ? text("proto.play.loading") : canContinueFree ? text("proto.play.continue") : text("proto.play.free_mode"), onClick: canContinueFree ? continueGame : startNewGame, disabled: Boolean(!savePort || titleActionPending || saveAvailability.storageUnavailable), tone: "primary" }} />
              </ModeSelectionArea>
              <div className="title-recipe-choice"><label htmlFor="recipe-choice">{text("proto.play.choose_recipe")}</label><select id="recipe-choice" value={selectedRecipeId} onChange={(event) => setSelectedRecipeId(event.target.value)}>{prototypeRecipes.map((recipe) => <option key={recipe.id} value={recipe.id}>{text(getRecipeNameKey(recipe.id))}</option>)}</select></div>
              {saveAvailability.storageUnavailable && <p className="inline-warning">{text("proto.play.save_storage_unavailable")}</p>}
              {saveAvailability.exists && !saveAvailability.valid && !saveAvailability.storageUnavailable && <p className="inline-warning">{text(saveAvailability.error === "save_rules_version_mismatch" ? "proto.play.save_rules_mismatch" : "proto.play.save_corrupt")}</p>}
              {notice && <p className="inline-notice">{notice}</p>}
            </div>
          </div>
          <TitleFooterMenu><GameButton action={{ label: text("proto.play.settings_open"), onClick: () => openSettings("title") }} /><GameButton action={{ label: "クレジット" }} /><label className="title-language"><span>◎</span><select aria-label="Language" value={locale} onChange={(event) => updateSettings({ locale: event.target.value as Locale })}><option value="ja">日本語</option><option value="en">English</option></select></label></TitleFooterMenu>
          <p className="title-footer">{text("proto.cooking.notice.provisional")}</p>
        </main>
      </TitleScreenLayout>
    );
  }

  if (!snapshot || !activeRecipe || !inventory) return <main className="loading-screen">{text("proto.play.error.generic")}</main>;

  const selectedSlot: RecipeSlot | null = selectedSlotId === null ? null : activeRecipe.slots[selectedSlotId] ?? null;
  const occupiedSlots = activeRecipe.slots.filter(Boolean).length;
  const paletteCards: PaletteCardView[] = paletteItems(prototypeCatalog, paletteCategory).map((item) => {
    const imageSrc = visualAssetUrl(item.visualAssetId);
    const storyStock = kitchenMode === "story" ? storyPort.stock() : null;
    const amount = storyStock
      ? `×${storyStock[item.id] ?? 0}`
      : snapshot.inventoryPolicy === "unlimited" ? "∞" : `${formatQuantity(inventory?.[item.id] ?? 0)}g`;
    // The catalogue category decides the command: toppings take a slot, soup/noodle replace the base, seasoning adds a line.
    const byCategory: Record<string, Pick<PaletteCardView, "selected" | "locked" | "draggable" | "onSelect">> = {
      topping: { selected: selectedIngredientId === item.id, locked: occupiedSlots >= 12, draggable: true, onSelect: () => { setSelectedIngredientId(item.id); addToppingNow(item.id); } },
      seasoning: { selected: selectedSeasoningId === item.id, locked: false, draggable: false, onSelect: () => { setSelectedSeasoningId(item.id); addSeasoningNow(item.id); } },
      broth_source: { selected: activeRecipe.broth.sourceItems[0]?.ingredientId === item.id, locked: false, draggable: false, onSelect: () => changeBrothIngredient(item.id) },
      noodle: { selected: activeRecipe.noodles.ingredientId === item.id, locked: false, draggable: false, onSelect: () => changeNoodleIngredient(item.id) },
    };
    const behaviour = byCategory[item.category] ?? { selected: false, locked: true, draggable: false, onSelect: () => undefined };
    return { id: item.id, name: ingredientName(item.id, text), ...(imageSrc ? { imageSrc } : {}), amount, ...behaviour };
  });
  const tutorialHintKey = snapshot.lastEvaluation
    ? "proto.play.help.improve"
    : occupiedSlots > 0
      ? "proto.play.help.taste"
      : "proto.play.help.add_topping";

  return (
    <main className="kitchen-screen ks-root" data-reduced-motion={settings.reducedMotion}>
      <div className="ks-stage">
        <div className="ks-utility">
        <button className="text-button back-button" onClick={() => { if (kitchenMode === "story") { leaveStoryKitchen(); return; } audioServiceRef.current?.disposeScene("tasting"); audioServiceRef.current?.disposeScene("cooking"); returnToTitle(); }}>← {text(kitchenMode === "story" ? "proto.play.story_back_to_map" : "proto.play.back_title")}</button>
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
        <header className="ks-date" data-role="kitchen.date">
          <MockFrame kind="plate"><div className="ks-date-text"><strong data-role="kitchen.hud-title">{hud.title}</strong>{hud.subtitle ? <small data-role="kitchen.hud-subtitle">{hud.subtitle}</small> : null}</div></MockFrame>
        </header>
        <div className="ks-nav" data-role="kitchen.topnav">
      <GameTopNav label={text("proto.ui.game_navigation")} cooking={text("proto.ui.nav.cooking")} map={text("proto.ui.nav.map")} shop={text("proto.ui.nav.shop")} events={text("proto.ui.nav.events")} currency={hud.right} showCoin={hud.showCoin}{...(kitchenMode === "story" ? { onMap: leaveStoryKitchen, onShop: () => setStoryShopOpen(true) } : {})} />
        </div>
        <div className="ks-sign" data-role="kitchen.sign">
          <MockFrame kind="plate"><div className="ks-sign-text"><strong>{text("proto.ui.sign_title")}</strong><small>{text("proto.ui.sign_subtitle")}</small></div></MockFrame>
        </div>
        <div className="ks-tabs" data-role="kitchen.tabs">
          <StepTabs selected={kitchenStep} onSelect={(id) => jumpTo(id, KITCHEN_STEP_SECTION[id])} label={text("proto.play.kitchen")} labels={stepLabels} />
        </div>
        <CharacterSidebar label={text("proto.ui.koharu_panel")} name={text("proto.ui.koharu_name")} portrait="/assets/characters/portraits/ch001/CH001_base_standing.png">{text(tutorialHintKey)}</CharacterSidebar>
        <GamePanelFrame className="ingredient-panel ks-palette" id="toppings-panel">
            <div className="panel-title-row"><h2>{text("proto.play.select_ingredient")}</h2><span>{text("proto.ui.palette_hint")}</span></div>
            <IngredientPalette
              category={paletteCategory}
              onCategory={(id) => { setPaletteCategory(id); setPalettePage(1); audioServiceRef.current?.play("sfx.tab_switch", { ownerScene: "cooking" }); }}
              page={palettePage}
              onPage={setPalettePage}
              cards={paletteCards}
              skinText={skinText}
              labels={{ categories: { all: text("proto.palette.all"), soup: text("proto.palette.soup"), noodle: text("proto.palette.noodle"), seasoning: text("proto.palette.seasoning"), topping: text("proto.palette.topping"), aroma: text("proto.palette.aroma") }, notReady: text("proto.palette.not_ready"), ariaLabel: text("proto.play.select_ingredient"), prev: text("proto.palette.prev"), next: text("proto.palette.next"), selectIngredient: text("proto.play.select_ingredient") }}
            >
            {(paletteCategory === "topping" || paletteCategory === "all") && <label className="palette-quantity">{text("proto.play.quantity")}<input aria-label={text("proto.play.quantity")} type="number" min="1" step="1" value={addQuantity} onChange={(event) => setAddQuantity(Number(event.target.value))} /></label>}
            {(paletteCategory === "seasoning" || paletteCategory === "all") && <label className="palette-quantity">{text("proto.play.seasoning_quantity")}<input aria-label={text("proto.play.seasoning_quantity")} type="number" min="0.1" max="5" step="0.1" value={seasoningQuantity} onChange={(event) => setSeasoningQuantity(Number(event.target.value))} /></label>}
            {(paletteCategory === "seasoning" || paletteCategory === "all") && activeRecipe.seasonings.map((line, index) => <div className="seasoning-line" key={`${line.ingredientId}-${index}`}><span>{ingredientName(line.ingredientId, text)}</span><input aria-label={`${ingredientName(line.ingredientId, text)} ${text("proto.play.quantity")}`} type="number" min="0.1" max="5" step="0.1" value={line.quantityGrams} onChange={(event) => changeSeasoningQuantity(index, Number(event.target.value))} />{prototypeCatalog.techniques.filter((technique) => technique.allowedIngredientIds.includes(line.ingredientId)).map((technique) => <button key={technique.id} className="secondary-button" onClick={() => applyTechnique({ kind: "seasoning", index }, technique.id)} disabled={line.techniqueId === technique.id}>{techniqueName(technique.id, text)}</button>)}<button className="danger-button" onClick={() => removeSeasoning(index)}>{text("proto.play.remove_seasoning")}</button></div>)}
            </IngredientPalette>
        </GamePanelFrame>
        <section className="dish-column ks-bowl" id="recipe-panel" aria-label={text("proto.play.kitchen")}>
          <BowlStage><Suspense fallback={<div className="dish-canvas" role="img" aria-label={text("proto.play.bowl")} />}>
            <PlatingCanvasBoundary
              recipe={activeRecipe}
              selectedSlotId={selectedSlotId}
              vesselMask={prototypeVesselMask}
              vesselLabel={text("proto.play.bowl")}
              onDragStart={handleDragStart}
              onDragMove={handleDragMove}
              onDragEnd={handleDragEnd}
              onDragCancel={handleDragCancel}
              onSelectSlot={setSelectedSlotId}
              onDropIngredient={addToppingAtDrop}
            />
          </Suspense></BowlStage>
          <p className="prototype-layout-note" role="note">{text("proto.play.auto_arrange_draft_note")}</p>
          {settings.showInputHelp && <div className="canvas-hint" role="note" aria-live="polite">
            <FlavorMemoPanel><p>{text("proto.play.drag_hint")}</p></FlavorMemoPanel>
          </div>}
        </section>
        <div className="ks-bowlbar" role="group" aria-label={text("proto.play.bowl")}>
          <MockRoundButton icon="swapVessel" onPress={() => setBowlPanelOpen(true)} ariaLabel={text("proto.bowl.open")} />
          <MockRoundButton icon="sparkle" disabled={!activeRecipe.slots.some((slot) => slot && !slot.placement.locked)} onPress={autoArrangeNow} ariaLabel={text("proto.cooking.action.auto_arrange")} />
          <MockRoundButton icon="refresh" disabled={!differsFromInitialArrangement(activeRecipe, prototypeRecipes.find((candidate) => candidate.id === activeRecipe.id))} onPress={resetPlacementNow} ariaLabel={text("proto.reset.button")} />
          <MockRoundButton icon="inspect" onPress={() => setZoomOpen(true)} ariaLabel={text("proto.zoom.open")} />
          <div className="history-actions">
            <button className="secondary-button" onClick={() => applyHistory("undo")} disabled={snapshot.undoRecipes.length === 0}>{text("proto.play.undo")}</button>
            <button className="secondary-button" onClick={() => applyHistory("redo")} disabled={snapshot.redoRecipes.length === 0}>{text("proto.play.redo")}</button>
          </div>
        </div>
        {bowlPanelOpen ? <BowlSelectPanel title={text("proto.bowl.title")} closeLabel={text("proto.bowl.close")} preparingLabel={text("proto.bowl.preparing")} currentLabel={text("proto.bowl.current")}
          options={bowlOptions(vesselSource.vessels, activeRecipe.vesselId)} name={text}
          previewUrl={(assetId, file) => Object.entries(bowlPreviewUrls).find(([path]) => path.endsWith(`/${assetId.toLowerCase()}/${file}`))?.[1]}
          onSelect={selectBowl} onClose={closeBowlPanel} /> : null}
        {zoomOpen && activeRecipe ? <BowlZoomModal title={text("proto.zoom.title")} closeLabel={text("proto.zoom.close")} zoomLabel={text("proto.zoom.levels")} zoom={zoomLevel} onZoom={setZoomLevel} onClose={closeZoom}>
          <Suspense fallback={<div className="dish-canvas" role="img" aria-label={text("proto.play.bowl")} />}>
            <PlatingCanvasBoundary key={zoomLevel} recipe={activeRecipe} selectedSlotId={null} vesselMask={prototypeVesselMask} vesselLabel={text("proto.zoom.title")}
              onDragStart={() => false} onDragMove={() => { throw new Error("zoom_view_only"); }} onDragEnd={() => { throw new Error("zoom_view_only"); }} onDragCancel={() => undefined} onSelectSlot={() => undefined} />
          </Suspense>
        </BowlZoomModal> : null}
        {storyShopOpen && kitchenMode === "story" ? <div className="zoom-backdrop" data-role="story-shop-backdrop" onClick={(event) => { if (event.target === event.currentTarget) { setStoryShopOpen(false); reloadStorySession(); } }}>
          <div className="zoom-dialog story-shop mock-frame mock-panel" role="dialog" aria-modal="true" aria-label={text("proto.ui.nav.shop")} data-role="story.shop">
            <header className="zoom-header"><strong>{text("proto.ui.nav.shop")}</strong><button type="button" className="secondary-button zoom-close" data-role="story.shop-close" onClick={() => { setStoryShopOpen(false); reloadStorySession(); }}>{text("proto.zoom.close")}</button></header>
            <StoryKitchenPanel port={storyPort} catalogue={prototypeCatalog} rules={prototypeRules} startingRecipe={prototypeRecipes[0]!} contests={storyContests}
              calendar={(storySeasonData as unknown as RegionalSeasonData).calendar} completedEventIds={() => storyPort.completedEventIds} lang={locale} text={text}
              onChanged={() => setStoryTick((value) => value + 1)} />
          </div>
        </div> : null}
        <aside className="control-column ks-right" aria-label={text("proto.play.score")}>
          <GamePanelFrame className="evaluation-panel" id="evaluation-panel">
            <div className="ks-scroll" ref={rightScrollRef}>
              <section className="ks-section" id="ks-sec-recipe">
          <RecipeSummaryPanel><div className="dish-heading">
            <div>
              <p className="eyebrow">{text("proto.play.recipe")}</p>
              <select value={activeRecipe.id} onChange={(event) => {
                const recipe = prototypeRecipes.find((candidate) => candidate.id === event.target.value);
                if (recipe) updateRecipe(recipe);
              }}>
                {prototypeRecipes.map((recipe) => <option key={recipe.id} value={recipe.id}>{text(getRecipeNameKey(recipe.id))}</option>)}
              </select>
            </div>
            <span className="slot-counter">{occupiedSlots} / 12</span>
          </div></RecipeSummaryPanel>
              </section>
              <section className="ks-section" id="ks-sec-tasting">
            <div className="panel-title-row"><h2>{text("proto.play.score")}</h2><span className={snapshot.lastEvaluation ? "confirmed-tag" : "preview-tag"}>{snapshot.lastEvaluation ? text("proto.play.tasted") : text("proto.play.preview")}</span></div>
            <div className="ks-gauges" role="group" aria-label={text("proto.play.score")}>
              {scoreAxes.map((axis, index) => <FlatGauge key={axis} tone={(["red", "amber", "blue", "purple", "green", "amber"] as const)[index]!} value={(previewEvaluation?.scores[axis] ?? 0) / 100} label={text(`proto.play.axes.${axis}`)} valueText={String(previewEvaluation?.scores[axis] ?? "—")} />)}
            </div>
            <div className="cost-row"><span>{text("proto.play.total_cost")}</span><strong>{previewEvaluation?.totalIngredientCostCoins ?? "—"} coin</strong></div>
            {snapshot.lastEvaluation && <p className="improve-hint">{text("proto.play.improve")}</p>}
              </section>
              <section className="ks-section" id="ks-sec-plating">
            <div className="used-ingredients-heading"><strong>{text("proto.ui.used_ingredients")}</strong><span>{occupiedSlots} / 12</span></div>
            <UsedIngredientGrid label={text("proto.play.toppings")}>
            <div className="slot-grid" onKeyDown={(event) => {
              const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".slot-tile"));
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
              if (event.key === "Escape") { setSelectedSlotId(null); return; }
              const destination = getSlotGridDestination(index, event.key, buttons.length);
              if (destination === null) return;
              event.preventDefault(); buttons[destination]?.focus(); setSelectedSlotId(destination);
            }}>
              {activeRecipe.slots.map((slot, index) => <button key={index} className={`slot-tile ${slot ? "occupied" : "empty"} ${selectedSlotId === index ? "selected" : ""}`} onClick={() => setSelectedSlotId(index)} aria-pressed={selectedSlotId === index}>
                <SkinImage className="slot-frame-art" partId={statePart(toppingSlotSkin, "slot", selectedSlotId === index ? "selected" : "empty")} />
                {slot && prototypeCatalog.ingredients.find((item) => item.id === slot.ingredientId)?.visualAssetId && <img className="slot-food-art" src={visualAssetUrl(prototypeCatalog.ingredients.find((item) => item.id === slot.ingredientId)?.visualAssetId)} alt="" />}
                <span className="slot-number">{String(index + 1).padStart(2, "0")}</span><span className="slot-name">{slot ? ingredientName(slot.ingredientId, text) : "+"}</span>
              </button>)}
            </div></UsedIngredientGrid>
            {selectedSlot && <div className="selected-slot-tools">
              <div className="quantity-field">
                <label className="field-label" htmlFor="selected-quantity">{text("proto.play.quantity")}</label>
                <input id="selected-quantity" type="number" min="1" step="1" value={selectedSlot.quantityGrams} onChange={(event) => changeToppingQuantity(selectedSlot.slotId, Number(event.target.value))} />
              </div>
              <div className="placement-adjustment" role="group" aria-label={text("proto.play.placement_controls")}>
                <span>{text("proto.play.placement_controls")}</span>
                <div className="placement-pad">
                  <span />
                  <button className="secondary-button" aria-label={text("proto.play.move_up")} onClick={() => nudgeSelected("up")} disabled={selectedSlot.placement.locked}>↑</button>
                  <span />
                  <button className="secondary-button" aria-label={text("proto.play.move_left")} onClick={() => nudgeSelected("left")} disabled={selectedSlot.placement.locked}>←</button>
                  <button className="secondary-button" aria-label={text("proto.play.move_down")} onClick={() => nudgeSelected("down")} disabled={selectedSlot.placement.locked}>↓</button>
                  <button className="secondary-button" aria-label={text("proto.play.move_right")} onClick={() => nudgeSelected("right")} disabled={selectedSlot.placement.locked}>→</button>
                </div>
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
          <div className="dish-components">
            <BowlInfoPanel><span>{text("proto.play.bowl")}</span><strong>{text("proto.play.vessel.indigo")}</strong></BowlInfoPanel>
            <div className="component-editor" id="broth-component">
              <span>{text("proto.play.broth")}</span>
              <select aria-label={text("proto.play.broth_ingredient")} value={activeRecipe.broth.sourceItems[0]?.ingredientId ?? ""} onChange={(event) => changeBrothIngredient(event.target.value)}>
                {prototypeCatalog.ingredients.filter((item) => item.category === "broth_source").map((item) => <option key={item.id} value={item.id}>{ingredientName(item.id, text)}</option>)}
              </select>
              <label><span>{text("proto.play.broth_source_quantity")}</span><input type="number" min="1" step="1" value={activeRecipe.broth.sourceItems[0]?.quantityGrams ?? 1} onChange={(event) => changeComponentQuantity("brothSource", Number(event.target.value))} /></label>
              <label><span>{text("proto.play.broth_volume")}</span><input type="number" min="1" step="1" value={activeRecipe.broth.volumeMl} onChange={(event) => changeComponentQuantity("brothVolume", Number(event.target.value))} /></label>
              <div className="technique-actions">
                {prototypeCatalog.techniques.filter((technique) => technique.allowedIngredientIds.includes(activeRecipe.broth.sourceItems[0]?.ingredientId ?? "")).map((technique) => (
                  <button key={technique.id} className="secondary-button" onClick={() => applyTechnique({ kind: "broth", sourceIndex: 0 }, technique.id)} disabled={activeRecipe.broth.sourceItems[0]?.techniqueId === technique.id}>{techniqueName(technique.id, text)}</button>
                ))}
              </div>
            </div>
            <div className="component-editor">
              <span>{text("proto.play.noodles")}</span>
              <select aria-label={text("proto.play.noodles")} value={activeRecipe.noodles.ingredientId} onChange={(event) => changeNoodleIngredient(event.target.value)}>
                {prototypeCatalog.ingredients.filter((item) => item.category === "noodle").map((item) => <option key={item.id} value={item.id}>{ingredientName(item.id, text)}</option>)}
              </select>
              <label><span>{text("proto.play.noodle_quantity")}</span><input type="number" min="1" step="1" value={activeRecipe.noodles.quantityGrams} onChange={(event) => changeComponentQuantity("noodles", Number(event.target.value))} /></label>
            </div>
          </div>
              </section>
          <div className="notice-area" role="status" aria-live="polite">{notice}</div>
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
          <MockActionButton tone="taste" label={text("proto.play.taste")} disabled={!previewEvaluation || currentRecipeAlreadyTasted} onPress={() => { tasteNow(); jumpTo("tasting", KITCHEN_STEP_SECTION.tasting); }} className="kitchen-taste" />
          <MockActionButton tone="save" label={text("proto.play.save")} onPress={saveNow} className="kitchen-save" />
          <MockActionButton tone="sale" label={text("proto.ui.sale_short")} ariaLabel={text("proto.ui.sale_unavailable")} disabled />
        </div>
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
