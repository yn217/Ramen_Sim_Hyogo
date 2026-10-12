import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import effectsManifest from "../../data/assets/expression-effects-manifest.json" with { type: "json" };
import { findMissingKeys, type UiLocale } from "../../src/ui/shop/use-translate.js";
import {
  DIALOGUE_PREVIEW_DICTIONARIES,
  DialogueStage,
  DialoguePreviewSession,
  EffectStatusStore,
  PREVIEW_CLOCK,
  PREVIEW_DIALOGUES,
  createPreviewCatalog,
  createPreviewTranslate,
} from "../../src/ui/dialogue/DialogueStage.js";

const LOCALES: readonly UiLocale[] = ["ja", "en"];
const EVENT_IDS = PREVIEW_DIALOGUES.map((dialogue) => dialogue.eventId);

/** Every text key the preview can show for one dialogue: title, speakers, lines, question lines and options. */
function keysOf(eventId: string): string[] {
  const dialogue = PREVIEW_DIALOGUES.find((candidate) => candidate.eventId === eventId);
  if (!dialogue) throw new Error(`missing dialogue ${eventId}`);
  const keys = new Set<string>([`story.${eventId}.title`]);
  for (const node of dialogue.nodes) {
    if (node.type === "line") {
      keys.add(node.textKey);
      if (node.speakerId !== "narrator") keys.add(`story.character.${node.speakerId}`);
    } else {
      for (const option of node.options) keys.add(option.textKey);
    }
  }
  return [...keys];
}

/** Keys the stage renders itself, independent of the event. */
const STAGE_KEYS = [
  "preview.title", "preview.event_label", "preview.locale_label", "preview.reduce_motion", "preview.restart",
  "preview.end", "preview.keys_hint", "preview.placeholder_note", "preview.expression", "preview.placeholder_label",
  "dev.title", "dev.counts", "dev.reduced", "dev.on", "dev.off", "dev.fallback_note", "dev.audio_note",
  "dev.current", "dev.none", "dev.errors", "dev.end", "dev.column.asset", "dev.column.target", "dev.column.line",
  "dev.column.playback", "dev.column.status", "dev.column.frame", "dev.column.position",
  "dev.playback.loop", "dev.playback.play_once",
  "dev.status.playing", "dev.status.finished", "dev.status.replaced", "dev.status.skipped", "dev.status.advanced", "dev.status.left",
  // Shared dialog panel labels.
  "dialogue.aria_label", "dialogue.choices_aria_label", "dialogue.next", "dialogue.skip",
];

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function session(eventId: string, reducedMotion = false): { session: DialoguePreviewSession; store: EffectStatusStore } {
  const dialogue = PREVIEW_DIALOGUES.find((candidate) => candidate.eventId === eventId)!;
  const store = new EffectStatusStore(reducedMotion);
  return { session: new DialoguePreviewSession(dialogue, store, createPreviewCatalog(), reducedMotion), store };
}

function markupFor(locale: UiLocale, active: DialoguePreviewSession, store: EffectStatusStore, reducedMotion = false): string {
  return renderToStaticMarkup(
    <DialogueStage
      session={active}
      store={store}
      t={createPreviewTranslate(locale)}
      reducedMotion={reducedMotion}
      events={EVENT_IDS}
      eventId={active.dialogue.eventId}
      locale={locale}
      onSelectEvent={() => undefined}
      onSelectLocale={() => undefined}
      onToggleReducedMotion={() => undefined}
      onRestart={() => undefined}
    />,
  );
}

describe("dialogue preview: localization coverage", () => {
  it.each(LOCALES)("%s defines every key the 36 events and the stage use", (locale) => {
    const keys = [...EVENT_IDS.flatMap(keysOf), ...STAGE_KEYS];
    expect(findMissingKeys(locale, keys, DIALOGUE_PREVIEW_DICTIONARIES)).toEqual([]);
  });

  it("covers the 36 events of story-dialogues.json", () => {
    expect(PREVIEW_DIALOGUES).toHaveLength(36);
  });

  it("references only effects that exist in the expression-effects manifest with timing metadata", () => {
    const animated = new Set(effectsManifest.assets.filter((asset) => "animation" in asset).map((asset) => asset.id));
    const used = new Set<string>();
    for (const dialogue of PREVIEW_DIALOGUES) {
      for (const node of dialogue.nodes) if (node.type === "line" && node.effectId) used.add(node.effectId);
    }
    expect(used.size).toBeGreaterThan(0);
    for (const id of used) expect(animated.has(id)).toBe(true);
  });
});

describe("dialogue preview: server render", () => {
  it.each(LOCALES)("%s renders the first line as text with placeholder portraits and no image or audio", async (locale) => {
    const { session: active, store } = session("PRO001");
    await flush();
    const html = markupFor(locale, active, store);
    const firstLine = createPreviewTranslate(locale)("story.PRO001.l1");
    expect(html).toContain(firstLine);
    expect(html).not.toMatch(/story\.[A-Z]/);
    expect(html).not.toMatch(/<(img|audio|video)\b/);
    expect(html).toContain('data-testid="dialogue-stage"');
    expect(html).toContain('data-testid="dev-effects"');
  });

  it("renders the choice question and both options on a choice node", async () => {
    const { session: active, store } = session("PRO003");
    active.advance(); // l1 -> l2
    active.advance(); // l2 -> l3
    active.advance(); // l3 -> choice
    expect(active.view()?.type).toBe("choice");
    // Choices appear after the text reveal; reduced motion shows the full text at once, so the markup has them.
    const html = markupFor("en", active, store, true);
    const translate = createPreviewTranslate("en");
    expect(html).toContain(translate("story.PRO003.l3"));
    expect(html).toContain(translate("story.PRO003.choice1"));
    // React escapes apostrophes in text nodes.
    expect(html).toContain(translate("story.PRO003.choice2").replace(/'/g, "&#x27;"));
  });
});

describe("dialogue preview: session transitions", () => {
  it("plays a line's effect, records it, and stops it on advance", async () => {
    const { session: active, store } = session("PRO003");
    active.advance(); // l1 (zunko) -> l2 (koharu, EFX002 play once)
    await flush();
    const playing = store.getSnapshot().rows.find((row) => row.assetId === "EFX002");
    expect(playing?.status).toBe("playing");
    expect(playing?.frameCount).toBe(12);

    active.advance(); // l2 -> l3 must end the EFX002 presentation
    const after = store.getSnapshot().rows.find((row) => row.assetId === "EFX002");
    expect(after?.status).toBe("advanced");
    expect(store.getSnapshot().stopped).toBeGreaterThanOrEqual(1);
  });

  it("skip ends the current effect at once and leaves the conversation on the same path as advance", async () => {
    const advanced = session("PRO003");
    const skipped = session("PRO003");
    // l1 -> l2 -> l3 -> choice, once by advance and once by skip. The runner must land in the same place.
    for (let step = 0; step < 3; step += 1) {
      advanced.session.advance();
      skipped.session.skip();
      await flush();
      expect(skipped.session.view()?.nodeId).toBe(advanced.session.view()?.nodeId);
    }
    expect(advanced.session.view()?.nodeId).toBe("choice");
    const skippedRow = skipped.store.getSnapshot().rows.find((row) => row.assetId === "EFX002");
    expect(skippedRow?.status).toBe("skipped");
  });

  it("choosing an option moves through the branch and the conversation reaches the end", async () => {
    const { session: active } = session("PRO003");
    active.advance();
    active.advance();
    active.advance();
    active.choose("c1");
    expect(active.view()).toMatchObject({ nodeId: "r1", speakerId: "koharu" });
    active.advance();
    expect(active.view()).toMatchObject({ nodeId: "l4" });
    active.advance();
    expect(active.view()).toBeNull();
    expect(active.view()).toBeNull();
  });

  it("records the anchored screen position of a looping effect and keeps it looping", async () => {
    const { session: active, store } = session("PRO001");
    active.advance(); // l1 narrator -> l2 koharu, EFX009 loop
    await flush();
    store.tick(PREVIEW_CLOCK.nowSeconds());
    const row = store.getSnapshot().rows.find((candidate) => candidate.assetId === "EFX009");
    expect(row?.status).toBe("playing");
    expect(row?.position).not.toBeNull();
    store.tick(PREVIEW_CLOCK.nowSeconds() + 10);
    expect(store.getSnapshot().rows.find((candidate) => candidate.assetId === "EFX009")?.status).toBe("playing");
  });

  it("reduced motion keeps the effect as a static placeholder frame instead of an animation", async () => {
    const { session: active, store } = session("PRO001", true);
    active.advance();
    await flush();
    store.tick(PREVIEW_CLOCK.nowSeconds());
    const row = store.getSnapshot().rows.find((candidate) => candidate.assetId === "EFX009");
    expect(row?.status).toBe("playing");
    expect(row?.frameIndex).toBe(0);
    expect(store.getSnapshot().reducedMotion).toBe(true);
  });

  it("dispose stops the run's effects with the left reason", async () => {
    const { session: active, store } = session("PRO003");
    active.advance();
    await flush();
    active.dispose();
    expect(store.getSnapshot().rows.find((row) => row.assetId === "EFX002")?.status).toBe("left");
  });

  it("does not let a stale pending load present an effect after the line has moved on", async () => {
    const { session: active, store } = session("PRO003");
    active.advance(); // l2 starts loading EFX002
    active.advance(); // l3 cancels it before any await settles
    await flush();
    expect(store.getSnapshot().rows.filter((row) => row.assetId === "EFX002").every((row) => row.status !== "playing")).toBe(true);
  });
});
