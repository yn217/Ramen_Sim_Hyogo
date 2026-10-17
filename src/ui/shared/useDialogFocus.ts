import { useEffect, useRef, type RefObject } from "react";

/** Open dialogs, innermost last: only the top one reacts to Esc / Tab. */
const openDialogs: object[] = [];

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard contract for a modal dialog: Tab / Shift+Tab wrap inside `ref`, Esc calls `onClose`, and focus returns to the
 * opener when the dialog unmounts. Initial focus is left to the caller (e.g. a close button ref). Display/UI only.
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const token = {};
    openDialogs.push(token);
    const onKey = (event: KeyboardEvent) => {
      const root = ref.current;
      if (!root || openDialogs[openDialogs.length - 1] !== token || event.isComposing) return;
      if (event.key === "Escape") { event.stopImmediatePropagation(); onCloseRef.current(); return; }
      if (event.key !== "Tab") return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0 || el === document.activeElement);
      if (items.length === 0) { event.preventDefault(); return; }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (!root.contains(active)) { event.preventDefault(); first.focus(); return; }
      if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      const at = openDialogs.indexOf(token);
      if (at >= 0) openDialogs.splice(at, 1);
      if (opener?.isConnected) opener.focus();
    };
  }, [ref]);
}
