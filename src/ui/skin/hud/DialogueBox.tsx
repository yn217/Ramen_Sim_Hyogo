import { useEffect, useRef } from "react";
import { getRole } from "../skin-data.js";
import { NineSliceFrame, SpriteButton } from "../primitives.js";
import type { HudTranslate } from "./strings.js";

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
  onAdvance?: () => void;
  onChoose?: (id: string) => void;
  onSkip?: () => void;
  onAuto?: () => void;
  onLog?: () => void;
  className?: string;
}

/** Conversation window (UI001 9-slice) + name plate (UI002 9-slice) + skip/auto/log (UI003). No portrait is drawn. */
export function DialogueBox({ speaker, text, choices, t, width = 1500, height, autoActive, skipActive, onAdvance, onChoose, onSkip, onAuto, onLog, className }: DialogueBoxProps) {
  const dialogue = getRole("window.dialogue", "nineSlice");
  const plate = getRole("window.namePlate", "nineSlice");
  const scale = width / dialogue.size[0];
  const plateWidth = width * 0.2;
  const plateScale = plateWidth / plate.size[0];
  const rootRef = useRef<HTMLDivElement>(null);
  const hasChoices = (choices?.length ?? 0) > 0;
  const toolWidth = width * 0.085;
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onKey = (event: KeyboardEvent) => {
      if (hasChoices || event.repeat || event.target !== el) return;
      if (event.key === "Enter") { event.preventDefault(); onAdvance?.(); }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [hasChoices, onAdvance]);
  const u = (n: number): string => `calc(var(--u) * ${n})`;
  const fontPx = Math.max(16, width * 0.02);
  return (
    <div ref={rootRef} className={`skin-dialogue ${className ?? ""}`} data-role="window.dialogue" tabIndex={0} role="group" aria-label={speaker ?? t("dialogue.next")} style={{ position: "relative", width: u(width), outline: "none" }}>
      <NineSliceFrame role="window.dialogue" scale={scale} width="100%" height={height ?? dialogue.size[1] * scale}>
        <div className="skin-dialogue-body" style={{ fontSize: u(fontPx), lineHeight: 1.6 }} aria-live="polite">
          <p className="skin-dialogue-text" style={{ margin: 0 }}>{text}</p>
          {hasChoices ? (
            <div className="skin-dialogue-choices" role="group" style={{ display: "flex", flexWrap: "wrap", gap: u(width * 0.008), marginTop: u(width * 0.01) }}>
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
        </div>
      </NineSliceFrame>
      {speaker ? (
        <div className="skin-dialogue-name" data-role="window.namePlate" style={{ position: "absolute", left: u(width * 0.02), top: u(-width * 0.055) }}>
          <NineSliceFrame role="window.namePlate" scale={plateScale} width={plateWidth} height={plate.size[1] * plateScale}>
            <span className="skin-dialogue-speaker" style={{ fontWeight: 700, fontSize: u(fontPx) }}>{speaker}</span>
          </NineSliceFrame>
        </div>
      ) : null}
      <div className="skin-dialogue-tools" style={{ position: "absolute", right: u(width * 0.03), top: u(-width * 0.045), display: "flex", gap: u(width * 0.005) }}>
        <SpriteButton role="button.dialogueTool" variant="skip" width={toolWidth} ariaLabel={t("dialogue.skip")} {...(skipActive !== undefined ? { selected: skipActive } : {})} {...(onSkip ? { onPress: onSkip } : {})} />
        <SpriteButton role="button.dialogueTool" variant="auto" width={toolWidth} ariaLabel={t("dialogue.auto")} {...(autoActive !== undefined ? { selected: autoActive } : {})} {...(onAuto ? { onPress: onAuto } : {})} />
        <SpriteButton role="button.dialogueTool" variant="log" width={toolWidth} ariaLabel={t("dialogue.log")} {...(onLog ? { onPress: onLog } : {})} />
      </div>
    </div>
  );
}
