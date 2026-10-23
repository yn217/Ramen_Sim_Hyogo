/**
 * Registered tableware (asset manifest BWL001-BWL010) and which of them the dish renderer can actually draw.
 * A bowl is selectable only when it maps to a vessel in `vessels.prototype.json` and its allowed styles match the current vessel.
 * Unmapped artwork remains visible but cannot change the recipe. Renderer support and style compatibility are separate checks.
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
  { assetId: "BWL002", nameKey: "proto.bowl.name.bwl002", vesselId: "vessel.ivory_bowl", preview: "bwl002-oblique-v1.png" },
  { assetId: "BWL003", nameKey: "proto.bowl.name.bwl003", vesselId: "vessel.black_glaze_bowl", preview: "bwl003-oblique-v1.png" },
  { assetId: "BWL004", nameKey: "proto.bowl.name.bwl004", vesselId: "vessel.french_soup_plate", preview: "bwl004-oblique-v2.png" },
  { assetId: "BWL005", nameKey: "proto.bowl.name.bwl005", vesselId: "vessel.french_flat_plate", preview: "bwl005-oblique-v1.png" },
  { assetId: "BWL006", nameKey: "proto.bowl.name.bwl006", vesselId: "vessel.divided_platter", preview: "bwl006-base.png" },
  { assetId: "BWL007", nameKey: "proto.bowl.name.bwl007", vesselId: "vessel.tsukemen_set", preview: "bwl007-base.png" },
  { assetId: "BWL008", nameKey: "proto.bowl.name.bwl008", vesselId: "vessel.tamba_ware_bowl", preview: "bwl008-oblique-v1.png" },
  { assetId: "BWL009", nameKey: "proto.bowl.name.bwl009", vesselId: "vessel.serving_tray", preview: "bwl009-base.png" },
  { assetId: "BWL010", nameKey: "proto.bowl.name.bwl010", vesselId: "vessel.condiment_saucer_set", preview: "bwl010-oblique-v1.png" },
];

export interface BowlOption {
  entry: BowlEntry;
  supported: boolean;
  current: boolean;
}

export function bowlOptions(vessels: readonly { id: string; allowedStyles?: readonly string[] }[], currentVesselId: string, registry: readonly BowlEntry[] = BOWL_REGISTRY, recipeStyle?: string): BowlOption[] {
  const currentStyles = vessels.find((vessel) => vessel.id === currentVesselId)?.allowedStyles;
  const activeStyle = recipeStyle ?? (currentStyles?.length === 1 ? currentStyles[0] : undefined);
  return registry.map((entry) => {
    const target = entry.vesselId === null ? undefined : vessels.find((vessel) => vessel.id === entry.vesselId);
    const registered = target !== undefined;
    const styleCompatible = !activeStyle || !target?.allowedStyles || target.allowedStyles.includes(activeStyle);
    const supported = entry.vesselId !== null && registered && styleCompatible;
    return { entry, supported, current: supported && entry.vesselId === currentVesselId };
  });
}

/** The vessel to switch the recipe to, or null when the bowl is not supported (selecting it must change nothing). */
export function vesselIdForSelection(option: BowlOption): string | null {
  return option.supported ? option.entry.vesselId : null;
}
