import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConfirmDialog } from "../../src/ui/skin/title/ConfirmDialog.js";
import { SettingsDialog } from "../../src/ui/skin/title/SettingsDialog.js";
import { TitleScreen } from "../../src/ui/skin/title/TitleScreen.js";
import { TITLE_KEYS, TITLE_STRINGS, makeTitleT, type TitleLocale } from "../../src/ui/skin/title/strings.js";

const noop = () => {};
const screen = (locale: TitleLocale, story: boolean, cooking: boolean) =>
  renderToString(
    <TitleScreen t={makeTitleT(locale)} locale={locale} reducedMotion={false} onSettingsChange={noop} hasStorySave={story} hasCookingSave={cooking}
      onStartStory={noop} onContinueStory={noop} onStartCooking={noop} onContinueCooking={noop} />,
  );

describe("title screen skin", () => {
  it("renders ja and en text from t(key)", () => {
    const ja = screen("ja", true, true), en = screen("en", true, true);
    expect(ja).toContain("ストーリーモード");
    expect(ja).toContain("ラーメン制作モード");
    expect(ja).toContain("ストーリーとは別のセーブ");
    expect(en).toContain("Story Mode");
    expect(en).toContain("Ramen Making Mode");
  });
  it("renders two cards with identical structure", () => {
    const html = screen("ja", true, true);
    const cards = html.split("<section").slice(1).map((s) => s.split("</section>")[0]!);
    expect(cards).toHaveLength(2);
    const shape = (s: string) => s.replace(/>[^<]*</g, "><").replace(/ (id|aria-labelledby|data-mode|data-missing-part|src|alt|aria-label|data-variant)="[^"]*"/g, "");
    expect(shape(cards[0]!)).toBe(shape(cards[1]!));
  });
  it("disables the continue button without a save", () => {
    expect((screen("ja", false, false).match(/data-state="disabled"/g) ?? []).length).toBe(2);
    expect(screen("ja", true, true)).not.toContain('data-state="disabled"');
  });
  it("has no missing keys between locales", () => {
    expect(Object.keys(TITLE_STRINGS.en).sort()).toEqual([...TITLE_KEYS].sort());
    for (const l of ["ja", "en"] as const) for (const k of TITLE_KEYS) expect(TITLE_STRINGS[l][k].length).toBeGreaterThan(0);
  });
  it("confirm dialog is a modal dialog with overwrite text", () => {
    const html = renderToString(<ConfirmDialog t={makeTitleT("ja")} onConfirm={noop} onCancel={noop} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("前回の続きがあります。上書きしますか？");
  });
  it("settings dialog offers language and reduced motion", () => {
    const html = renderToString(<SettingsDialog t={makeTitleT("en")} value={{ locale: "en", reducedMotion: true }} onApply={noop} onCancel={noop} />);
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("Reduce motion");
    expect(html).toContain('type="radio"');
  });
});
