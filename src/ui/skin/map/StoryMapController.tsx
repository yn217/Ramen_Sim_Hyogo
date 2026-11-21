import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { HarvestTimingScene } from "../../minigames/HarvestTimingScene.js";
import type { StoryAcquisitionSession } from "../../../core/application/story-acquisition-session.js";
import type { HarvestTimingState } from "../../../systems/minigames/harvest-timing.js";
import { FiveRegionMapScreen, ingredientImage } from "./FiveRegionMapScreen.js";
import { StoryDialogueOverlay } from "./StoryDialogueOverlay.js";
import { StoryEventPresentation } from "./StoryEventPresentation.js";
import { StoryRewardReveal } from "./StoryRewardReveal.js";
import { effectiveMode, resolveStoryPresentation } from "./story-presentation.js";
import { STORY_MAP_LABELS, STORY_MAP_NOTICES, type StoryMapLang } from "./story-map-strings.js";
import { createHudTranslate } from "../hud/strings.js";
import { buildFiveRegionMapViewModel, type MapEventLike, type RegionEventRow, type RegionLike } from "../../screens/five-region-map-view-model.js";
import { StoryMapSession, describeStoryRewards, type StoryMapSessionEvent, type StoryObjectiveFacts, type StoryProgress, type StoryProgressPort, type StoryRewardSummary } from "../../screens/story-map-session.js";
import type { DialogueDefinition } from "../../../systems/dialogue/DialogueRunner.js";
import { validateRegionalSeasons, type RegionalSeasonData } from "../../../systems/map/regional-seasons.js";
import storyEvents from "../../../../data/events/story-events.json" with { type: "json" };
import storyRegions from "../../../../data/regions/story-regions.json" with { type: "json" };
import dialogueData from "../../../../data/dialogues/story-dialogues.json" with { type: "json" };
import characterData from "../../../../data/dialogues/story-characters.json" with { type: "json" };
import seasonData from "../../../../data/map/region-seasonal-ingredients.json" with { type: "json" };
import { findStoryAcquisition, pendingStoryAcquisitionStock } from "../../../core/application/story-acquisition-catalog.js";
import unlockIngredients from "../../../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import cookableCatalog from "../../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import markerLabelData from "../../../../data/map/region-marker-labels.json" with { type: "json" };
import scenery from "../../../../data/map/region-scenery.json" with { type: "json" };
import storyJa from "../../../../locales/ja/story.json" with { type: "json" };
import storyEn from "../../../../locales/en/story.json" with { type: "json" };
import bg017Url from "../../../../assets/backgrounds/bg017.png";

/**
 * THE integration surface for the game shell (Codex): mount this with a `StoryProgressPort` over the game's own story save.
 * The controller owns no persistent state; it keeps a `StoryMapSession` whose commands are saved through the port (rolled back
 * on failure). It reads repository data (events, regions, dialogues, seasons) itself, so the shell passes only:
 *   port, lang, gameDay, money, optional art URLs, and optional onChange / onSaveError / onTopMenu callbacks.
 */
export interface StoryMapControllerProps {
  port: StoryProgressPort;
  lang: StoryMapLang;
  gameDay: number;
  money: number;
  backgroundSrc?: string | undefined;
  portraitSrc?: string | undefined;
  /** Mirrors every saved change to the owner (so the game keeps one source of truth). */
  onChange?: (state: StoryProgress) => void;
  onSaveError?: (reason: string) => void;
  onTopMenu?: Parameters<NonNullable<React.ComponentProps<typeof FiveRegionMapScreen>["onTopMenu"]>>[0] extends infer T ? (id: T & string) => void : never;
  /** Cooking / contest results the game holds. Events with those objectives complete only when their fact is present. */
  objectiveFacts?: StoryObjectiveFacts;
  /** The player pressed an event that needs cooking / a contest: route to that screen. The map also shows a hint. */
  onRequestObjective?: (event: RegionEventRow) => void;
  /** The player pressed "back" on the region panel (e.g. return to the title / mode select). */
  onBack?: () => void;
  /** Initial selection (deep link / tests). */
  initialRegionId?: string | null;
  /** The player explicitly selected New Story after an existing valid save. */
  startNewStory?: boolean;
  /** Skip the event-start transition (defaults to the OS "reduce motion" setting). */
  reducedMotion?: boolean;
  /** Display-only sound hook for event shots (#94); the host maps the cue id to its audio service. */
  onSoundCue?: (cueId: string) => void;
}

type EventRecord = MapEventLike & StoryMapSessionEvent & { chapter?: string };
const REGIONS = (storyRegions as { regions: RegionLike[] }).regions;
const EVENTS = (storyEvents as { events: EventRecord[] }).events;
const HARVEST_BACKGROUND_BY_ASSET_ID: Readonly<Record<string, string>> = { BG017: bg017Url };
const DIALOGUES = (dialogueData as unknown as { dialogues: DialogueDefinition[] }).dialogues;
const CHARACTERS = (characterData as { characters: { id: string; nameJa: string; nameEn: string }[] }).characters;
const SEASONS = validateRegionalSeasons(seasonData as unknown as RegionalSeasonData, REGIONS.map((r) => r.id), (unlockIngredients as { items: { id: string }[] }).items.map((i) => i.id));
const VISUALS = Object.fromEntries((unlockIngredients as { items: { id: string; visualAssetId: string }[] }).items.map((i) => [i.id, i.visualAssetId]));
const COOKABLE = (cookableCatalog as { ingredients: { id: string }[] }).ingredients.map((i) => i.id);

// Region scenery for the UI012 window: region -> background asset id (data/map/region-scenery.json) -> assets/backgrounds/bgNNN.png.
const sceneFiles = import.meta.glob("../../../../assets/backgrounds/bg0*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const SCENE_BY_REGION: Record<string, string> = Object.fromEntries(
  Object.entries((scenery as { regions: Record<string, string> }).regions).flatMap(([regionId, assetId]) => {
    const url = sceneFiles[`../../../../assets/backgrounds/${assetId.toLowerCase()}.png`];
    return url ? [[regionId, url]] : [];
  }),
);

/** Short marker-plate names per language (falls back to the full name when a language has no entry). */
const markerLabelsFor = (lang: StoryMapLang): Record<string, string> =>
  Object.fromEntries(Object.entries((markerLabelData as { regions: Record<string, Partial<Record<StoryMapLang, string>>> }).regions).flatMap(([id, names]) => (names[lang] ? [[id, names[lang]!]] : [])));

const NO_FACTS: StoryObjectiveFacts = { completedRecipeExperiments: [], completedContestEntries: [] };

const toast: CSSProperties = { position: "absolute", left: "50%", top: "calc(var(--u) * 150)", transform: "translateX(-50%)", zIndex: 30, width: "calc(var(--u) * 760)", padding: "calc(var(--u) * 14) calc(var(--u) * 22)", borderRadius: "calc(var(--u) * 12)", border: "calc(var(--u) * 3) solid #a8321f", background: "rgba(255,244,228,.97)", color: "#4a2d17", font: "inherit", fontSize: "calc(var(--u) * 22)", boxShadow: "0 6px 18px rgba(0,0,0,.4)" };
const modal: CSSProperties = { position: "absolute", inset: 0, zIndex: 40, display: "grid", placeItems: "center", background: "rgba(20,10,4,.6)" };
const btn: CSSProperties = { font: "inherit", fontWeight: 700, fontSize: "calc(var(--u) * 24)", padding: "calc(var(--u) * 8) calc(var(--u) * 22)", borderRadius: "calc(var(--u) * 10)", border: "calc(var(--u) * 2) solid #c8892a", background: "rgba(255,248,230,.95)", color: "#4a2d17", cursor: "pointer" };

export function StoryMapController({ port, lang, gameDay, money, backgroundSrc, portraitSrc, onChange, onSaveError, onTopMenu, objectiveFacts, onRequestObjective, onBack, initialRegionId = null, startNewStory = false, reducedMotion, onSoundCue }: StoryMapControllerProps) {
  const factsRef = useRef<StoryObjectiveFacts | undefined>(objectiveFacts);
  factsRef.current = objectiveFacts;
  const [reward, setReward] = useState<StoryRewardSummary | undefined>(undefined);
  const [hint, setHint] = useState<string | undefined>(undefined);
  const [saveError, setSaveError] = useState<string | undefined>(undefined);
  const [acquisition, setAcquisition] = useState<StoryAcquisitionSession<HarvestTimingState> | undefined>();
  const [acquisitionStarted, setAcquisitionStarted] = useState(false);
  const [acquisitionInfo, setAcquisitionInfo] = useState<{ eventId: string; eventTitle: string; target: string; targetIngredientId: string; targetImage?: string; backgroundSrc?: string; rewards: { id: string; name: string; amount: number; image?: string }[] } | undefined>();
  const [acquisitionRevision, setAcquisitionRevision] = useState(0);
  const session = useMemo(
    () => new StoryMapSession(EVENTS, REGIONS, port, { gameDay, initialMoney: money, calendar: SEASONS.calendar, objectiveFacts: () => factsRef.current ?? NO_FACTS, ...(onChange ? { onChange } : {}), onSaveError: (reason) => { setSaveError(reason); onSaveError?.(reason); } }),
    // The session is created once per port; gameDay changes are pushed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [port, acquisitionRevision],
  );
  session.setGameDay(gameDay);
  const [progress, setProgress] = useState<StoryProgress>(() => session.state());
  const [status, setStatus] = useState(() => session.status);
  const [selected, setSelected] = useState<string | null>(initialRegionId);
  // An objective hint belongs to the region it was asked from; drop it when the player moves on.
  useEffect(() => { setHint(undefined); }, [selected]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [prologueDeclined, setPrologueDeclined] = useState(false);
  const [retryAcquisitionEventIds, setRetryAcquisitionEventIds] = useState<string[]>(() => port.pendingAcquisitionEventIds?.() ?? []);
  const rememberPendingAcquisition = (eventId: string): void => setRetryAcquisitionEventIds((current) =>
    current.includes(eventId) ? current : [...current, eventId],
  );
  const startedNewStory = useRef(false);

  const ja = lang === "ja";
  const dict = useMemo(() => ({ ...(storyJa as Record<string, string>), ...(ja ? {} : (storyEn as Record<string, string>)) }), [ja]);
  const names = useMemo(() => new Map(CHARACTERS.map((c) => [c.id, ja ? c.nameJa : c.nameEn])), [ja]);
  const hudT = useMemo(() => createHudTranslate(lang), [lang]);
  const notices = STORY_MAP_NOTICES[lang];

  const done = new Set(progress.completedEventIds);
  // Prologue: the next available prologue event plays automatically (until the player chooses "later"). Not while the save is unreadable.
  const nextPrologue = status === "ready" ? EVENTS.find((e) => e.chapter === "prologue" && !done.has(e.id) && e.requiresCompleted.every((id) => done.has(id))) : undefined;
  const retryableAcquisitionEventIds = retryAcquisitionEventIds.filter((eventId) =>
    Boolean(findStoryAcquisition(eventId)) && EVENTS.some((event) => event.id === eventId) && DIALOGUES.some((dialogue) => dialogue.eventId === eventId));
  const unavailableAcquisitionRetryCount = retryAcquisitionEventIds.length - retryableAcquisitionEventIds.length;
  const retryAcquisitionEventId = retryableAcquisitionEventIds.at(-1);
  const activeId = playing ?? (!prologueDeclined && nextPrologue ? nextPrologue.id : null);
  const activeDialogue = activeId ? DIALOGUES.find((d) => d.eventId === activeId) : undefined;
  const activeEvent = activeId ? EVENTS.find((e) => e.id === activeId) : undefined;
  const presentation = activeEvent ? resolveStoryPresentation({ id: activeEvent.id, chapter: activeEvent.chapter, category: activeEvent.category, rewards: activeEvent.rewards }) : undefined;
  // No event CG has been delivered yet, so a full-screen CG always falls back to the portrait conversation.
  const presentationMode = presentation ? effectiveMode(presentation, () => false) : "portrait";
  const prefersReduced = reducedMotion ?? (typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const isPrologueRun = activeId !== null && activeId === nextPrologue?.id && playing === null;

  const sync = (): void => { setProgress(session.state()); setStatus(session.status); };
  useEffect(() => {
    if (!startNewStory || startedNewStory.current) return;
    startedNewStory.current = true;
    const result = session.startNewGame();
    if (result.ok) sync();
  }, [session, startNewStory]);
  const vm = buildFiveRegionMapViewModel(REGIONS, EVENTS, { completedEventIds: progress.completedEventIds, unlockedIngredientIds: progress.unlockedIngredientIds, occurrenceHistory: progress.occurrenceHistory ?? [], visitedRegions: progress.visitedRegions ?? {} }, (k) => dict[k] ?? k, selected,
    { lockedLabel: "???", ingredientVisuals: VISUALS, seasons: SEASONS, cookableIngredientIds: COOKABLE, gameDay, objectiveFacts: objectiveFacts ?? NO_FACTS });
  const saveIdentity = port.saveIdentity;

  const overlay = (
    <>
      {prologueDeclined && nextPrologue && !playing && !acquisition ? (
        <div style={toast}>
          <button type="button" style={btn} onClick={() => { setHint(undefined); setPrologueDeclined(false); }}>{notices.resumePrologue}</button>
        </div>
      ) : null}
      {!activeId && !acquisition && ((retryAcquisitionEventId && retryAcquisitionEventId !== nextPrologue?.id) || unavailableAcquisitionRetryCount > 0) ? (
        <div role="status" data-role="story.acquisition-retry" style={toast}>
          {unavailableAcquisitionRetryCount > 0 ? <p data-role="story.acquisition-retry-warning">{notices.unavailableAcquisitionRetry}</p> : null}
          {retryAcquisitionEventId && retryAcquisitionEventId !== nextPrologue?.id ? (
            <button type="button" style={btn} onClick={() => setPlaying(retryAcquisitionEventId)}>{notices.retryAcquisition}</button>
          ) : null}
        </div>
      ) : null}
      {acquisition && acquisitionInfo && !acquisitionStarted ? (
        <div role="dialog" aria-modal="true" data-role="story.acquisition-choice" style={{ ...modal, color: "#4a2d17" }}>
          <div style={{ ...toast, position: "static", transform: "none", width: "min(760px, 88vw)" }}>
            <strong>{acquisitionInfo.target}</strong>
            <p>{notices.acquisitionOptional}</p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "calc(var(--u) * 12)" }}>
              <button type="button" style={btn} onClick={() => { rememberPendingAcquisition(acquisitionInfo.eventId); setAcquisition(undefined); setAcquisitionInfo(undefined); }}>{notices.skipAcquisition}</button>
              <button type="button" style={btn} onClick={() => setAcquisitionStarted(true)}>{notices.playAcquisition}</button>
            </div>
          </div>
        </div>
      ) : null}
      {acquisition && acquisitionInfo && acquisitionStarted ? (
        <StoryEventPresentation key={`acquisition:${acquisitionInfo.eventTitle}`} lang={lang} eventTitle={acquisitionInfo.eventTitle} preset="minigame" mode="portrait" reducedMotion={prefersReduced}>
          <HarvestTimingScene acquisition={acquisition} lang={lang} targetName={acquisitionInfo.target} targetIngredientId={acquisitionInfo.targetIngredientId} rewards={acquisitionInfo.rewards}
            {...(acquisitionInfo.backgroundSrc ? { backgroundSrc: acquisitionInfo.backgroundSrc } : {})}
            {...(acquisitionInfo.targetImage ? { targetImage: acquisitionInfo.targetImage } : {})}
            onCancel={() => { rememberPendingAcquisition(acquisitionInfo.eventId); setAcquisition(undefined); setAcquisitionInfo(undefined); setAcquisitionStarted(false); setPlaying(null); }}
            onCommitted={() => {
              const loaded = port.load();
              if (loaded.status !== "ok") { setSaveError("save_load_failed"); return; }
              const summary = describeStoryRewards(progress, loaded.state);
              setProgress(loaded.state);
              onChange?.(loaded.state);
              setAcquisitionRevision((value) => value + 1);
              setAcquisition(undefined);
              setAcquisitionInfo(undefined);
              setAcquisitionStarted(false);
              setRetryAcquisitionEventIds((pending) => pending.filter((eventId) => eventId !== acquisitionInfo.eventId));
              setPlaying(null);
              setReward(summary);
            }} />
        </StoryEventPresentation>
      ) : null}
      {!acquisition && activeId && activeDialogue && presentation ? (
        <StoryEventPresentation key={activeId} lang={lang} eventTitle={dict[activeEvent?.titleKey ?? ""] ?? ""} preset={presentation.preset} mode={presentationMode} reducedMotion={prefersReduced}
          {...(presentation.shots ? { shots: presentation.shots } : {})} shotText={(key) => dict[key] ?? ""} {...(onSoundCue ? { onSoundCue } : {})}>
        <StoryDialogueOverlay key={activeId} dialogue={activeDialogue} text={(k) => dict[k] ?? k} speakerName={(id) => names.get(id)} hudT={hudT} labels={{ close: isPrologueRun ? notices.prologueLater : notices.close }}
          onCancel={() => { if (isPrologueRun) setPrologueDeclined(true); setPlaying(null); }}
          onComplete={() => {
            const before = session.state();
            const result = session.playEvent(activeId);
            if (result.applied) {
              const summary = describeStoryRewards(before, result.state);
              if (summary.ingredientIds.length || summary.techniqueIds.length || summary.moneyDelta !== 0) setReward(summary);
              sync();
              setPlaying(null);
            } else {
              if (result.reason === "objective_not_met") setHint(notices.objectiveHint.other.replace("{what}", dict[activeEvent?.titleKey ?? ""] ?? ""));
              sync();
              setPlaying(null);
            }
            if ((result.applied || result.reason === "already_applied") && activeEvent) {
              const current = session.state();
              const hasOptionalBonus = activeEvent.rewards?.some((item) => item.kind === "unlockIngredient");
              if (hasOptionalBonus) {
                const config = findStoryAcquisition(activeEvent.id);
                const pending = port.createAcquisition?.(activeEvent, {
                  completedDialogues: activeEvent.dialogueId ? [activeEvent.dialogueId] : [],
                  ...(factsRef.current ?? NO_FACTS),
                });
                if (pending && config) {
                  rememberPendingAcquisition(activeEvent.id);
                  const targetImage = ingredientImage(VISUALS[config.contextIngredientId]);
                  const backgroundSrc = config.backgroundAssetId ? HARVEST_BACKGROUND_BY_ASSET_ID[config.backgroundAssetId] : undefined;
                  setAcquisitionInfo({
                    eventId: activeEvent.id,
                    eventTitle: dict[activeEvent.titleKey] ?? activeEvent.id,
                    target: dict[`story.item.${config.contextIngredientId}`] ?? config.contextIngredientId,
                    targetIngredientId: config.contextIngredientId,
                    ...(targetImage ? { targetImage } : {}),
                    ...(backgroundSrc ? { backgroundSrc } : {}),
                    rewards: pendingStoryAcquisitionStock(config, current.unlockedIngredientIds).map(({ id, amount }) => {
                      const image = ingredientImage(VISUALS[id]);
                      return { id, amount, name: dict[`story.item.${id}`] ?? id, ...(image ? { image } : {}) };
                    }),
                  });
                  setAcquisition(pending);
                  setAcquisitionStarted(false);
                } else {
                  // Missing mini-game content must never hold back the narrative.
                  setHint(notices.acquisitionUnavailable);
                }
              }
            }
          }} />
        </StoryEventPresentation>
      ) : null}
      {reward ? (
        <StoryRewardReveal key={`${reward.ingredientIds.join(",")}|${reward.techniqueIds.join(",")}|${reward.moneyDelta}`} summary={reward} reducedMotion={prefersReduced}
          labels={{ title: notices.rewardTitle, ingredient: notices.rewardIngredients, technique: notices.rewardTechniques, money: notices.rewardMoney, dismiss: notices.dismiss }} /* Koharu reward line (#83) is off until its timing interaction with the prologue chain is resolved. */
          itemName={(id) => dict[`story.item.${id}`] ?? id} techniqueName={(id) => dict[`story.technique.${id}`] ?? id}
          ingredientImage={(id) => ingredientImage(VISUALS[id])} onClose={() => setReward(undefined)} />
      ) : null}
      {hint ? (
        <div role="status" data-role="story.objective-hint" style={{ ...toast, border: "calc(var(--u) * 3) solid #c8892a" }}>
          <div style={{ marginBottom: "calc(var(--u) * 10)" }}>{hint}</div>
          <button type="button" style={btn} onClick={() => setHint(undefined)}>{notices.dismiss}</button>
        </div>
      ) : null}
      {saveError ? (
        <div role="alert" data-role="story.save-error" style={toast}>
          <strong>{notices.saveFailedTitle}</strong>
          <div style={{ margin: "calc(var(--u) * 6) 0 calc(var(--u) * 10)" }}>{notices.saveFailedBody}</div>
          <button type="button" style={btn} onClick={() => { session.clearSaveError(); setSaveError(undefined); }}>{notices.dismiss}</button>
        </div>
      ) : null}
      {status === "corrupt" ? (
        <div role="alertdialog" aria-modal="true" data-role="story.save-corrupt" style={modal}>
          <div style={{ ...toast, position: "static", transform: "none", width: "calc(var(--u) * 820)" }}>
            <strong style={{ fontSize: "calc(var(--u) * 28)" }}>{notices.corruptTitle}</strong>
            <p style={{ margin: "calc(var(--u) * 10) 0 calc(var(--u) * 16)" }}>{notices.corruptBody}</p>
            <div style={{ display: "flex", gap: "calc(var(--u) * 12)", justifyContent: "flex-end" }}>
              <button type="button" style={btn} data-role="story.keep-corrupt" onClick={() => { if (onBack) onBack(); else setStatus("ready"); }}>{notices.keepAsIs}</button>
              <button type="button" style={{ ...btn, background: "#e8b64a" }} data-role="story.start-fresh" onClick={() => { session.startFresh(); sync(); }}>{notices.startFresh}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );

  return (
    <FiveRegionMapScreen reducedMotion={prefersReduced} vm={vm} {...(saveIdentity !== undefined ? { saveIdentity } : {})} selectedId={selected} onSelect={setSelected}
      onVisit={(id) => { session.visit(id); sync(); }}
      onPlayEvent={(id) => { if (status === "ready") setPlaying(id); }}
      onRequestObjective={(event) => {
        // No display name exists for contests, so the event title stands in (an internal id is never shown).
        const what = event.techniqueId ? (dict[`story.technique.${event.techniqueId}`] ?? event.title) : event.title;
        setHint(notices.objectiveHint[event.objective === "dialogue" ? "other" : event.objective].replace("{what}", what));
        onRequestObjective?.(event);
      }}
      {...(onTopMenu ? { onTopMenu } : {})}
      onBack={() => onBack?.()}
      day={gameDay} money={money} hudT={hudT} backgroundSrc={backgroundSrc} portraitSrc={portraitSrc}
      sceneSrcByRegion={SCENE_BY_REGION} markerLabels={markerLabelsFor(lang)} labels={STORY_MAP_LABELS[lang]} overlay={overlay} />
  );
}
