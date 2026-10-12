/**
 * DEV PREVIEW ONLY. Development page served by Vite at /dialogue-preview.html.
 * Owns only presentation settings (language, reduced motion, which event). The conversation itself lives in
 * DialogueRunner inside DialoguePreviewSession. Nothing is saved; a reload starts the first event again.
 */
import { useEffect, useMemo, useState, type JSX } from "react";
import { createRoot } from "react-dom/client";
import { usePrefersReducedMotion } from "../shared/index.js";
import type { UiLocale } from "../shop/use-translate.js";
import {
  DialogueStage,
  DialoguePreviewSession,
  EffectStatusStore,
  PREVIEW_DIALOGUES,
  createPreviewCatalog,
  createPreviewTranslate,
} from "./DialogueStage.js";
import "../shared/shared.css";
import "./dialogue-preview.css";

const FIRST_EVENT = "PRO001";
const EVENT_IDS: readonly string[] = PREVIEW_DIALOGUES.map((dialogue) => dialogue.eventId);

function findEvent(eventId: string) {
  const dialogue = PREVIEW_DIALOGUES.find((candidate) => candidate.eventId === eventId);
  if (!dialogue) throw new Error(`unknown_preview_event:${eventId}`);
  return dialogue;
}

function PreviewApp(): JSX.Element {
  const [locale, setLocale] = useState<UiLocale>("ja");
  const [eventId, setEventId] = useState(FIRST_EVENT);
  const systemReducedMotion = usePrefersReducedMotion();
  const [reducedOverride, setReducedOverride] = useState<boolean | null>(null);
  const reducedMotion = reducedOverride ?? systemReducedMotion;
  const store = useMemo(() => new EffectStatusStore(reducedMotion), []);
  const catalog = useMemo(() => createPreviewCatalog(), []);
  const t = useMemo(() => createPreviewTranslate(locale), [locale]);
  const [session, setSession] = useState(() => new DialoguePreviewSession(findEvent(FIRST_EVENT), store, catalog, reducedMotion));

  const replaceSession = (nextEventId: string): void => {
    session.dispose();
    setSession(new DialoguePreviewSession(findEvent(nextEventId), store, catalog, reducedMotion));
    setEventId(nextEventId);
  };

  // Keeps the controller in step when the system preference changes while the page is open.
  useEffect(() => { session.setReducedMotion(reducedMotion); }, [session, reducedMotion]);

  const toggleReducedMotion = (enabled: boolean): void => {
    setReducedOverride(enabled);
    session.setReducedMotion(enabled);
  };

  return (
    <DialogueStage
      session={session}
      store={store}
      t={t}
      reducedMotion={reducedMotion}
      events={EVENT_IDS}
      eventId={eventId}
      locale={locale}
      onSelectEvent={replaceSession}
      onSelectLocale={(next) => {
        setLocale(next);
        document.documentElement.lang = next;
      }}
      onToggleReducedMotion={toggleReducedMotion}
      onRestart={() => replaceSession(eventId)}
    />
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("missing_root");
createRoot(rootElement).render(<PreviewApp />);
