import { useCallback, useRef, useState } from "react";
import type { PrototypeRecipe } from "../../systems/cooking/prototype/index.js";
import { PlatingCanvas } from "./PlatingCanvas.js";
import { prototypeVesselForId, prototypeVesselMask } from "./prototype-data.js";

export interface TastingStageProps {
  recipe: PrototypeRecipe;
  phase: "intro" | "reveal" | "result";
  reducedMotion: boolean;
  runId: number;
  onRevealComplete: () => void;
  onStageFailed?: () => void;
}

type StageRun = { runId: number; completed: boolean; failed: boolean };

/** View-only Pixi stage for an already-committed tasting. It never edits the recipe. */
export function TastingStage({ recipe, phase, reducedMotion, runId, onRevealComplete, onStageFailed }: TastingStageProps) {
  const runRef = useRef<StageRun>({ runId, completed: false, failed: false });
  if (runRef.current.runId !== runId) runRef.current = { runId, completed: false, failed: false };
  const callbacksRef = useRef({ runId, onRevealComplete, onStageFailed });
  callbacksRef.current = { runId, onRevealComplete, onStageFailed };
  const [, forceUpdate] = useState(0);

  const completeReveal = useCallback((completedRunId: number) => {
    const current = runRef.current;
    const callbacks = callbacksRef.current;
    if (completedRunId !== current.runId || current.runId !== callbacks.runId || current.completed || current.failed) return;
    current.completed = true;
    forceUpdate((revision) => revision + 1);
    callbacks.onRevealComplete();
  }, []);

  const failStage = useCallback((failedRunId: number) => {
    const current = runRef.current;
    const callbacks = callbacksRef.current;
    if (failedRunId !== current.runId || current.runId !== callbacks.runId || current.failed) return;
    current.failed = true;
    forceUpdate((revision) => revision + 1);
    callbacks.onStageFailed?.();
  }, []);

  const completeCurrentRun = useCallback(() => completeReveal(runId), [completeReveal, runId]);
  const failCurrentRun = useCallback(() => failStage(runId), [failStage, runId]);

  const revealEnabled = !runRef.current.failed
    && (phase === "reveal" || (phase === "result" && runRef.current.completed));
  const vessel = prototypeVesselForId(recipe.vesselId);
  const vesselMask = vessel
    ? { center: vessel.placementMask.center, radii: vessel.placementMask.radii }
    : prototypeVesselMask;

  return <PlatingCanvas
    recipe={recipe}
    presentationMode="tasting"
    presentationRunId={runId}
    presentationRevealEnabled={revealEnabled}
    presentationReducedMotion={reducedMotion}
    onRevealComplete={completeCurrentRun}
    onStageFailed={failCurrentRun}
    selectedSlotId={null}
    vesselMask={vesselMask}
    vesselLabel={recipe.id}
    onDragStart={() => false}
    onDragMove={() => ({ x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false })}
    onDragEnd={() => ({ accepted: false, slotId: -1, reason: "stale_recipe_revision" })}
    onDragCancel={() => undefined}
    onSelectSlot={() => undefined}
  />;
}
