import { useEffect, useRef } from "react";
import "./story-backlog.css";
import type { HudTranslate } from "../hud/strings.js";

/** One line that was actually rendered (or one chosen option). Session-only; never read from the dialogue definition. */
export interface StoryBacklogEntry {
  /** Monotonic id within the conversation session; stable React key. */
  seq: number;
  nodeId: string;
  speakerId: string;
  textKey: string;
}

export interface StoryBacklogProps {
  entries: readonly StoryBacklogEntry[];
  /** Resolves a story text key to the current language. */
  text: (key: string) => string;
  /** Speaker display name. Narration and choice entries never get a name. */
  speakerName: (speakerId: string) => string | undefined;
  hudT: HudTranslate;
  onClose: () => void;
}

const u = (n: number): string => `calc(var(--u) * ${n})`;

/**
 * Read-only conversation log panel. It only displays entries it is given; it never advances or changes the dialogue.
 * Esc closes it. The window listener runs in the capture phase and stops propagation, so the dialogue and the
 * gamepad navigator do not also act on the same key.
 */
export function StoryBacklog({ entries, text, speakerName, hudT, onClose }: StoryBacklogProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    closeRef.current?.focus();
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        // Only one focusable control inside the log: keep focus here (the rest of the dialogue is inert anyway).
        event.preventDefault();
        closeRef.current?.focus();
        return;
      }
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) onCloseRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="story-backlog-title" data-role="story.dialogue.backlog" className="story-backlog"
      style={{ position: "absolute", left: u(240), right: u(240), top: u(120), bottom: u(320), zIndex: 1 }}>
      <div className="story-backlog-frame">
        <div className="story-backlog-paper">
          <div className="story-backlog-header">
            <h2 id="story-backlog-title" className="story-backlog-title">{hudT("dialogue.log.title")}</h2>
            <button ref={closeRef} type="button" onClick={onClose} className="story-backlog-close" aria-label={hudT("dialogue.log.close")}>
              {hudT("dialogue.log.close")}
            </button>
          </div>
          <ol ref={listRef} className="story-backlog-list">
            {entries.map((entry) => {
              const isChoice = entry.speakerId === "choice";
              const name = isChoice || entry.speakerId === "narrator" ? undefined : speakerName(entry.speakerId);
              return (
                <li key={entry.seq} className="story-backlog-entry" data-choice={isChoice ? "true" : "false"}>
                  {name ? <div className="story-backlog-speaker">{name}</div> : null}
                  <div className="story-backlog-text">{isChoice ? "▶ " : ""}{text(entry.textKey)}</div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
