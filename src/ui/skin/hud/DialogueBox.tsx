import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getRole } from "../skin-data.js";
import { NineSliceFrame, SpriteButton } from "../primitives.js";
import type { HudTranslate } from "./strings.js";
import "./dialogue-plate.css";

export interface DialogueChoice { id: string; label: string }

export interface DialogueBoxProps {
  speaker?: string;
  text: string;
  choices?: DialogueChoice[];
  t: HudTranslate;
  /** Design-pixel width at 1920x1080. */
  width?: number;
  /** Design-pixel height of the window; defaults to the sheet aspect (tall). 9-slice, so any height is safe. */
  height?: number;
  autoActive?: boolean;
  skipActive?: boolean;
  /** Show the whole line at once (no typewriter). Also honored from prefers-reduced-motion and data-reduced-motion="true". */
  reducedMotion?: boolean;
  onAdvance?: () => void;
  onChoose?: (id: string) => void;
  onSkip?: () => void;
  onAuto?: () => void;
  onLog?: () => void;
  className?: string;
}

/** Typewriter speed in characters (code points) per second. */
const TYPE_CHARS_PER_SECOND = 40;

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

const SR_ONLY: CSSProperties ={ position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

/**
 * Conversation window (UI001 9-slice) + name plate (UI002 9-slice) + skip/auto/log (UI003). No portrait is drawn.
 * The line types out character by character. While it is typing, a click on the text, Enter, or the caller's next
 * control (`data-role="story.dialogue.next"`) completes the line instead of advancing. Choices appear only once it is complete.
 */
export function DialogueBox({ speaker, text, choices, t, width = 1500, height, autoActive, skipActive, reducedMotion, onAdvance, onChoose, onSkip, onAuto, onLog, className }: DialogueBoxProps) {
  const dialogue = getRole("window.dialogue", "nineSlice");
  const plate = getRole("window.namePlate", "nineSlice");
  const scale = width / dialogue.size[0];
  const plateWidth = width * 0.2;
  const plateScale = plateWidth / plate.size[0];
  const rootRef = useRef<HTMLDivElement>(null);
  const hasChoices = (choices?.length ?? 0) > 0;
  const toolWidth = width * 0.085;

  const chars = useMemo(() => Array.from(text), [text]);
  const total = chars.length;
  const instant = reducedMotion === true || prefersReducedMotion();
  const [reveal, setReveal] = useState<{ text: string; count: number }>({ text, count: 0 });
  const count = instant ? total : reveal.text === text ? reveal.count : 0;
  const typing = count < total;
  const rafRef = useRef<number | null>(null);

  const typingRef = useRef(typing);
  typingRef.current = typing;

  const complete = useCallback(() => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    setReveal({ text, count: total });
  }, [text, total]);
  const completeRef = useRef(complete);
  completeRef.current = complete;

  // Typewriter: reveal characters at a fixed rate, driven by requestAnimationFrame (cancelled on text change or unmount).
  useEffect(() => {
    if (instant || total === 0) return;
    if (rootRef.current?.closest('[data-reduced-motion="true"]')) { setReveal({ text, count: total }); return; }
    setReveal({ text, count: 0 });
    const start = performance.now();
    const tick = (now: number) => {
      const next = Math.max(0, Math.min(total, Math.floor(((now - start) * TYPE_CHARS_PER_SECOND) / 1000)));
      setReveal((prev) => (prev.text === text && prev.count === next ? prev : { text, count: next }));
      rafRef.current = next < total ? requestAnimationFrame(tick) : null;
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [text, total, instant]);

  // The caller's next control lives outside this component (StoryDialogueOverlay), so intercept its click in the capture
  // phase while the line is typing: the click completes the line and never reaches the caller's onClick.
  useEffect(() => {
    const onClickCapture = (event: MouseEvent) => {
      if (!typingRef.current) return;
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('[data-role="story.dialogue.next"]')) return;
      event.stopPropagation();
      event.preventDefault();
      completeRef.current();
    };
    window.addEventListener("click", onClickCapture, true);
    return () => window.removeEventListener("click", onClickCapture, true);
  }, []);

  // Keyboard: Enter on the box completes a typing line first; a second Enter advances as before.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.target !== el) return;
      if (typingRef.current) {
        if (event.key === "Enter") { event.preventDefault(); completeRef.current(); }
        return;
      }
      if (hasChoices) return;
      if (event.key === "Enter") { event.preventDefault(); onAdvance?.(); }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [hasChoices, onAdvance]);

  // Next control: a single gentle bounce (finite, so pointer actionability checks settle) when a line finishes.
  const finished = !typing && total > 0;
  useEffect(() => {
    if (!finished || instant) return;
    if (rootRef.current?.closest('[data-reduced-motion="true"]')) return;
    // Scoped to this box's own container: the overlay renders its Next control as a sibling of the box.
    const nextButton = rootRef.current?.parentElement?.querySelector<HTMLElement>(':scope > [data-role="story.dialogue.next"]');
    nextButton?.animate?.(
      [{ transform: "translateY(0)" }, { transform: "translateY(-5px)" }, { transform: "translateY(0)" }],
      { duration: 700, easing: "ease-in-out", iterations: 2 },
    );
  }, [finished, instant, text]);

  const handleSkip = onSkip ? () => { if (typingRef.current) completeRef.current(); else onSkip(); } : undefined;

  const u = (n: number): string => `calc(var(--u) * ${n})`;
  const fontPx = Math.max(16, width * 0.02);
  return (
    <div ref={rootRef} className={`skin-dialogue skin-fx-pop ${className ?? ""}`} data-role="window.dialogue" data-typing={typing ? "true" : "false"} tabIndex={0} role="group" aria-label={speaker ?? t("dialogue.next")} style={{ position: "relative", width: u(width), outline: "none" }}>
      <NineSliceFrame role="window.dialogue" scale={scale} width="100%" height={height ?? dialogue.size[1] * scale}>
        <div className="skin-dialogue-body" style={{ position: "relative", fontSize: u(fontPx), lineHeight: 1.6 }} onClick={() => { if (typingRef.current) completeRef.current(); }}>
          {/* Visible, animated copy: hidden from AT; the sr-only span below carries the full line for screen readers. */}
          <p className="skin-dialogue-text" aria-hidden="true" style={{ margin: 0 }}>{count >= total ? text : chars.slice(0, count).join("")}</p>
          <span className="skin-dialogue-sr" aria-live="polite" style={SR_ONLY}>{text}</span>
          {hasChoices ? (
            <div className="skin-dialogue-choices" role="group" hidden={typing} aria-hidden={typing} style={{ display: typing ? "none" : "flex", flexWrap: "wrap", gap: u(width * 0.008), marginTop: u(width * 0.01) }}>
              {choices!.map((choice) => (
                <button key={choice.id} type="button" className="skin-dialogue-choice" data-choice={choice.id} data-standin="choice-frame" onClick={() => onChoose?.(choice.id)} style={{ font: "inherit", cursor: "pointer", padding: 0, border: 0, background: "none" }}>
                  {/* STAND-IN (TODO(asset)): no dedicated choice-button frame art; UI002 name plate 9-slice + React text. */}
                  <NineSliceFrame role="window.namePlate" scale={width * 0.00009} width={width * 0.3} height={width * 0.05}>
                    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", fontWeight: 700 }}>{choice.label}</span>
                  </NineSliceFrame>
                </button>
              ))}
            </div>
          ) : null}
          {finished && !hasChoices ? (
            <span className="dlg-next-cue" aria-hidden="true" style={{ position: "absolute", right: u(width * 0.02), bottom: u(width * 0.01), fontSize: u(fontPx * 0.9), lineHeight: 1, pointerEvents: "none" }}>▼</span>
          ) : null}
        </div>
      </NineSliceFrame>
      {speaker ? (
        <div key={speaker} className="skin-dialogue-name skin-fx-plate dlg-plate" data-role="window.namePlate" style={{ position: "absolute", left: u(width * 0.02), top: u(-width * 0.055) }}>
          <NineSliceFrame role="window.namePlate" scale={plateScale} width={plateWidth} height={plate.size[1] * plateScale}>
            <span className="skin-dialogue-speaker" style={{ fontWeight: 700, fontSize: u(fontPx) }}>{speaker}</span>
          </NineSliceFrame>
        </div>
      ) : null}
      <div className="skin-dialogue-tools" style={{ position: "absolute", right: u(width * 0.03), top: u(-width * 0.045), display: "flex", gap: u(width * 0.005) }}>
        <SpriteButton role="button.dialogueTool" variant="skip" width={toolWidth} ariaLabel={t("dialogue.skip")} {...(skipActive !== undefined ? { selected: skipActive } : {})} {...(handleSkip ? { onPress: handleSkip } : {})} />
        <SpriteButton role="button.dialogueTool" variant="auto" width={toolWidth} ariaLabel={t("dialogue.auto")} {...(autoActive !== undefined ? { selected: autoActive } : {})} {...(onAuto ? { onPress: onAuto } : {})} />
        <SpriteButton role="button.dialogueTool" variant="log" width={toolWidth} ariaLabel={t("dialogue.log")} {...(onLog ? { onPress: onLog } : {})} />
      </div>
    </div>
  );
}
