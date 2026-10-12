import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DialogPanel,
  countChars,
  resolveAdvance,
  restChars,
  revealIntervalMs,
  shouldIgnoreRepeatClick,
  sliceChars,
  type DialogChoice,
  type DialogLine,
  type SharedTranslate,
} from "../../src/ui/shared/index.js";

const dictionary: Record<string, string> = {
  "line.short": "Hello there",
  "line.long": "Ramen is ready, enjoy it!",
  "speaker.koharu": "Koharu",
  "choice.yes": "Yes, please",
  "choice.no": "No thanks",
};

/** Looks up dictionary entries and marks missing keys, so a hard-coded literal would show up as a mismatch. */
const dictionaryT: SharedTranslate = (key) => dictionary[key] ?? `⟦${key}⟧`;

const shortLine: DialogLine = { lineId: "L1", speakerKey: "speaker.koharu", textKey: "line.short" };
const narrationLine: DialogLine = { lineId: "L2", textKey: "line.long" };
const choices: DialogChoice[] = [
  { id: "yes", labelKey: "choice.yes" },
  { id: "no", labelKey: "choice.no", disabled: true },
];

describe("resolveAdvance", () => {
  it("completes the reveal first and does not advance while text is still revealing", () => {
    expect(resolveAdvance({ revealing: true, hasChoices: false, canAdvance: true })).toBe("complete_reveal");
    expect(resolveAdvance({ revealing: true, hasChoices: true, canAdvance: false })).toBe("complete_reveal");
  });

  it("advances when the text is done, there are no choices and advancing is allowed", () => {
    expect(resolveAdvance({ revealing: false, hasChoices: false, canAdvance: true })).toBe("advance");
  });

  it("does nothing when choices are shown or advancing is not allowed", () => {
    expect(resolveAdvance({ revealing: false, hasChoices: true, canAdvance: true })).toBe("none");
    expect(resolveAdvance({ revealing: false, hasChoices: false, canAdvance: false })).toBe("none");
  });
});

describe("shouldIgnoreRepeatClick", () => {
  it("ignores the second and later clicks of a multi-click", () => {
    expect(shouldIgnoreRepeatClick(2)).toBe(true);
    expect(shouldIgnoreRepeatClick(3)).toBe(true);
  });

  it("keeps single clicks and keyboard activation (detail 0 or 1)", () => {
    expect(shouldIgnoreRepeatClick(1)).toBe(false);
    expect(shouldIgnoreRepeatClick(0)).toBe(false);
  });
});

describe("text reveal helpers", () => {
  it("counts code points, so a surrogate pair is one character", () => {
    expect(countChars("𠮷a")).toBe(2);
    expect(countChars("")).toBe(0);
  });

  it("slices and returns the rest by code point without splitting pairs", () => {
    expect(sliceChars("𠮷ab", 1)).toBe("𠮷");
    expect(restChars("𠮷ab", 1)).toBe("ab");
    expect(sliceChars("abc", 0)).toBe("");
    expect(sliceChars("abc", 99)).toBe("abc");
    expect(restChars("abc", 99)).toBe("");
  });

  it("derives the reveal interval from characters per second", () => {
    expect(revealIntervalMs(40)).toBe(25);
    expect(revealIntervalMs(0)).toBe(0);
    expect(revealIntervalMs(Number.NaN)).toBe(0);
  });
});

describe("DialogPanel markup", () => {
  it("shows the full text at once when reduced motion is on", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={shortLine} reducedMotion />);
    expect(markup).toContain(">Hello there<");
    expect(markup).not.toContain("ui-dialog__ghost");
    expect(markup).not.toContain("ui-sr-only");
    expect(markup).not.toContain("aria-hidden");
    expect(markup).not.toContain("data-revealing");
  });

  it("keeps the full text for screen readers and hides the typing text while revealing", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={shortLine} reducedMotion={false} />);
    expect(markup).toContain('data-revealing="true"');
    expect(markup).toContain('class="ui-dialog__text" aria-hidden="true"');
    expect(markup).toContain('<span class="ui-sr-only">Hello there</span>');
    // Nothing has been revealed yet, so the visible text is empty and the full text is reserved in the ghost.
    expect(markup).toContain('<span class="ui-dialog__ghost">Hello there</span>');
  });

  it("renders the speaker name through t, and omits it for narration", () => {
    const withSpeaker = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={shortLine} reducedMotion />);
    const narration = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={narrationLine} reducedMotion />);
    expect(withSpeaker).toContain('<p class="ui-dialog__speaker">Koharu</p>');
    expect(narration).not.toContain("ui-dialog__speaker");
  });

  it("renders nothing when there is no line", () => {
    expect(renderToStaticMarkup(<DialogPanel t={dictionaryT} line={null} />)).toBe("");
  });

  it("hides choices while the text is still revealing", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={shortLine} choices={choices} reducedMotion={false} />);
    expect(markup).not.toContain("ui-dialog__choice");
    expect(markup).toContain('class="ui-dialog__button ui-dialog__button--next"');
  });

  it("shows choices as buttons once the text is complete and hides the Next button", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={shortLine} choices={choices} reducedMotion />);
    expect(markup).toContain('role="group" aria-label="⟦dialogue.choices_aria_label⟧"');
    expect(markup).toContain('data-choice-id="yes"');
    expect(markup).toContain(">Yes, please<");
    expect(markup).toMatch(/data-choice-id="no"[^>]*disabled=""/);
    expect(markup).not.toContain("ui-dialog__button--next");
  });

  it("uses text keys for the Next and Skip labels by default", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={narrationLine} reducedMotion />);
    expect(markup).toContain("⟦dialogue.next⟧");
    expect(markup).toContain("⟦dialogue.skip⟧");
    expect(markup).toContain('aria-label="⟦dialogue.aria_label⟧"');
  });

  it("disables Next when advancing is not allowed", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={narrationLine} reducedMotion canAdvance={false} />);
    expect(markup).toMatch(/ui-dialog__button--next"[^>]*disabled=""/);
  });

  it("hides Skip when skipping is not allowed", () => {
    const markup = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={narrationLine} reducedMotion canSkip={false} />);
    expect(markup).not.toContain("ui-dialog__button--skip");
  });

  it("marks passthrough so the scene under the panel keeps receiving clicks", () => {
    const passthrough = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={narrationLine} reducedMotion pointerMode="passthrough" />);
    const interactive = renderToStaticMarkup(<DialogPanel t={dictionaryT} line={narrationLine} reducedMotion />);
    expect(passthrough).toContain('data-pointer="passthrough"');
    expect(interactive).toContain('data-pointer="interactive"');
  });

  it("translates text through the caller's translator with parameters", () => {
    const seen: string[] = [];
    const recording: SharedTranslate = (key, params) => {
      seen.push(`${key}:${JSON.stringify(params ?? null)}`);
      return key;
    };
    renderToStaticMarkup(
      <DialogPanel t={recording} line={{ lineId: "L3", textKey: "line.param", textParams: { name: "Koharu" } }} reducedMotion />,
    );
    expect(seen).toContain('line.param:{"name":"Koharu"}');
  });
});
