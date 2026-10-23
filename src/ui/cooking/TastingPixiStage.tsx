import type { TastingStageProps } from "./tasting-presentation.js";
import { PlatingCanvas } from "./PlatingCanvas.js";
import { prototypeVesselMask } from "./prototype-data.js";

export interface TastingPixiStageProps extends TastingStageProps {
  vesselLabel: string;
  compositePendingLabel: string;
}

/** Read-only Pixi dish stage for the committed recipe reveal; it never writes back to the cooking session. */
export function TastingPixiStage({ vesselLabel, compositePendingLabel, ...stage }: TastingPixiStageProps) {
  return <PlatingCanvas
    recipe={stage.recipe}
    presentationMode="tasting"
    tastingStage={stage}
    selectedSlotId={null}
    vesselMask={prototypeVesselMask}
    vesselLabel={vesselLabel}
    compositePendingLabel={compositePendingLabel}
    onDragStart={() => false}
    onDragMove={() => ({ x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false })}
    onDragEnd={() => { throw new Error("tasting_view_only"); }}
    onDragCancel={() => undefined}
    onSelectSlot={() => undefined}
  />;
}
