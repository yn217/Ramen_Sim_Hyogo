/**
 * UI01 shared components. Import "./shared.css" from the app entry once.
 * Components take their text as keys through the caller's `t` and never hold domain state.
 */
export { Hud, DEFAULT_HUD_LABEL_KEYS } from "./Hud.js";
export type { HudProps, HudLabelKeys, PointerMode, SharedTranslate, TextParams, TextRef } from "./Hud.js";

export { Tabs, resolveSelectedTab, resolveTabNavigation } from "./Tabs.js";
export type { TabItem, TabsOrientation, TabsProps } from "./Tabs.js";

export {
  DialogPanel,
  DEFAULT_CHARS_PER_SECOND,
  DEFAULT_DIALOG_LABEL_KEYS,
  countChars,
  resolveAdvance,
  restChars,
  revealIntervalMs,
  shouldIgnoreRepeatClick,
  sliceChars,
  usePrefersReducedMotion,
} from "./DialogPanel.js";
export type { AdvanceDecision, DialogChoice, DialogLabelKeys, DialogLine, DialogPanelProps } from "./DialogPanel.js";
