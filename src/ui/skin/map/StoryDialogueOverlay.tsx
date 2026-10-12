import { useMemo, useState } from "react";
import { DialogueRunner, type DialogueDefinition, type DialogueView } from "../../../systems/dialogue/DialogueRunner.js";
import { DialogueBox } from "../hud/DialogueBox.js";
import type { HudTranslate } from "../hud/strings.js";

export interface StoryDialogueOverlayProps {
  dialogue: DialogueDefinition;
  /** Resolves a story text key to the current language. */
  text: (key: string) => string;
  /** Speaker display name. Narration (`narrator`) never gets a name plate: narration is not a character. */
  speakerName: (speakerId: string) => string | undefined;
  hudT: HudTranslate;
  /** Called exactly once when the conversation reaches its end. Closing early never calls it. */
  onComplete: () => void;
  onCancel: () => void;
  labels: { close: string };
}

/**
 * Modal conversation for a story event. The DialogueRunner is the only owner of the position; this overlay never changes
 * game state itself: the caller records the event only from `onComplete`. Skip advances one node (it never completes the
 * event by itself) and cancelling leaves the event unplayed, so a half-read event can be replayed.
 */
export function StoryDialogueOverlay({ dialogue, text, speakerName, hudT, onComplete, onCancel, labels }: StoryDialogueOverlayProps) {
  const runner = useMemo(() => new DialogueRunner(dialogue), [dialogue]);
  const [view, setView] = useState<DialogueView | null>(() => runner.current());
  const [done, setDone] = useState(false);
  const [auto, setAuto] = useState(false);

  const sync = (next: DialogueView | null): void => {
    setView(next);
    if (runner.isComplete && !done) {
      setDone(true);
      onComplete();
    }
  };
  const advance = (): void => { if (!done && view?.type === "line") sync(runner.advance()); };

  return (
    <div role="dialog" aria-modal="true" data-role="story.dialogue" style={{ position: "absolute", inset: 0, zIndex: 20, background: "rgba(20,10,4,.45)" }}
      onClick={(event) => { if (event.target === event.currentTarget) advance(); }}>
      <button type="button" onClick={onCancel} aria-label={labels.close}
        style={{ position: "absolute", right: "calc(var(--u) * 24)", top: "calc(var(--u) * 24)", font: "inherit", fontWeight: 700, fontSize: "calc(var(--u) * 26)", padding: "calc(var(--u) * 6) calc(var(--u) * 18)", borderRadius: "calc(var(--u) * 10)", border: "calc(var(--u) * 2) solid #c8892a", background: "rgba(255,248,230,.9)", cursor: "pointer" }}>{labels.close}</button>
      {view ? (
        <div style={{ position: "absolute", left: "calc(var(--u) * 320)", top: "calc(var(--u) * 790)" }}>
          <DialogueBox
            {...(view.type === "line" && view.speakerId !== "narrator" && speakerName(view.speakerId) ? { speaker: speakerName(view.speakerId)! } : {})}
            t={hudT} width={1280} height={240}
            text={view.type === "line" ? text(view.textKey) : ""}
            {...(view.type === "choice" ? { choices: view.options.map((option) => ({ id: option.id, label: text(option.textKey) })) } : {})}
            autoActive={auto} onAdvance={advance}
            onChoose={(id) => sync(runner.choose(id))}
            onSkip={advance}
            onAuto={() => { setAuto(!auto); runner.setAutoAdvance(!auto); }} />
          {view.type === "line" ? (
            <button type="button" data-role="story.dialogue.next" onClick={advance}
              style={{ position: "absolute", right: "calc(var(--u) * 60)", bottom: "calc(var(--u) * 40)", font: "inherit", fontWeight: 700, fontSize: "calc(var(--u) * 24)", padding: "calc(var(--u) * 4) calc(var(--u) * 16)", border: 0, borderRadius: "calc(var(--u) * 8)", background: "rgba(200,137,42,.9)", color: "#fff7e8", cursor: "pointer" }}>{hudT("dialogue.next")} ▶</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
