# Tasting reveal (Issue #50): Claude / Codex contract

Display-only scene shown **after** a tasting was committed. It never confirms, consumes, saves or re-evaluates anything.

## Lifecycle (Claude: `tasting-presentation.ts`, `TastingPresentation.tsx`)
`editing → intro (≈0.35 s) → reveal (until the stage reports completion, max 2.4 s) → result (gauges one by one, 0.26 s apart) → editing`

- Opens only when `tasteNow` succeeded (Story: stock checked and `commitKitchen` ok; Free: save ok). Insufficient stock / failed save / already tasted open nothing.
- Replay (`もう一度見る`, or the score-panel button for an already-tasted recipe) opens the scene from the stored history entry. No tasting transaction is created.
- Skip jumps to the finished result; Esc = skip, then back. `reducedMotion`: no waiting, result and all gauges at once, CSS animation off.
- While the scene is up the editor stays mounted (state intact) but is `visibility:hidden` (no focus, no clicks, no drag).
- All timers are cleared on unmount (leave mid-show, replay, back).

## Stage contract (Codex implements; Claude hosts) — `TastingStageProps`
```ts
interface TastingStageProps {
  recipe: PrototypeRecipe;             // read-only copy of the tasted recipe
  phase: "intro" | "reveal" | "result";
  reducedMotion: boolean;              // draw the settled still frame, no camera move / steam animation
  runId: number;                       // +1 on every (re)play: restart camera and steam
  onRevealComplete: () => void;        // call once when the camera move has settled (idempotent)
  onStageFailed?: () => void;          // assets failed: shell goes straight to the still result
}
```
`PlayableApp` passes it through `renderStage`. Replace the provisional stage there with Codex's component
(file ownership: Codex = the stage component and Pixi files; Claude = `TastingPresentation.tsx`, `tasting-presentation.*`, `PlayableApp.tsx`).
The shell gives the stage a fixed 1080×1080 box at (400,0) of the 1920×1080 canvas and never transforms its contents.

## Provisional parts (NOT complete)
- The stage is the existing view-only Pixi dish at a larger size: **no camera zoom/pan and no steam yet**. The reveal phase only waits.
- Koharu has no expression art (ch001 expressions do not exist): the reaction is text only plus a small bob during `reveal`.
- Koharu comment = the evaluation's own `diagnosticTextKey`; no score thresholds were invented.
