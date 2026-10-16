/**
 * Registered tableware (asset manifest BWL001-BWL010) and which of them the dish renderer can actually draw.
 * A bowl is selectable only when it maps to a vessel in `vessels.prototype.json`; the others are listed as "artwork in progress"
 * and can never change the recipe. Codex stage 2 (Pixi layers / opening / mask per bowl) turns a bowl on by adding its
 * `vesselId` mapping here together with a vessel entry; no UI change is needed.
 */
export interface BowlEntry {
  assetId: string;
  /** Localization key of the display name. */
  nameKey: string;
  /** Recipe `vesselId` this bowl draws as, or null while there is no vessel geometry / render support. */
  vesselId: string | null;
  /** Preview file (relative to assets/food/bowls/<id>/). */
  preview: string;
}

export const BOWL_REGISTRY: readonly BowlEntry[] = [
  { assetId: "BWL001", nameKey: "proto.bowl.name.bwl001", vesselId: "vessel.indigo_bowl", preview: "bowl-oblique-v7.png" },
  { assetId: "BWL006", nameKey: "proto.bowl.name.bwl006", vesselId: "vessel.divided_platter", preview: "bwl006-base.png" },
  ...["002", "003", "004", "005", "007", "008", "009", "010"].map((n): BowlEntry => ({ assetId: `BWL${n}`, nameKey: `proto.bowl.name.bwl${n}`, vesselId: null, preview: `bwl${n}-base.png` })),
];

export interface BowlOption {
  entry: BowlEntry;
  supported: boolean;
  current: boolean;
}

export function bowlOptions(vessels: readonly { id: string }[], currentVesselId: string, registry: readonly BowlEntry[] = BOWL_REGISTRY): BowlOption[] {
  return registry.map((entry) => {
    const supported = entry.vesselId !== null && vessels.some((vessel) => vessel.id === entry.vesselId);
    return { entry, supported, current: supported && entry.vesselId === currentVesselId };
  });
}

/** The vessel to switch the recipe to, or null when the bowl is not supported (selecting it must change nothing). */
export function vesselIdForSelection(option: BowlOption): string | null {
  return option.supported ? option.entry.vesselId : null;
}
