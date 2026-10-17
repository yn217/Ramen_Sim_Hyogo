import { useEffect, useRef, type ReactNode } from "react";
import { useDialogFocus } from "./useDialogFocus.js";

/** Wraps inline dialog markup with the shared keyboard contract (Esc, Tab wrap, focus return) and focuses its first button. */
export function DialogFocusScope({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  useEffect(() => { ref.current?.querySelector<HTMLElement>("button:not([disabled])")?.focus(); }, []);
  return <div ref={ref} style={{ display: "contents" }}>{children}</div>;
}
