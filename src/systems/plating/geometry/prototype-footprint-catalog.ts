import { validateOccupiedBitmapMask, type OccupiedBitmapMask } from "./alpha-occupancy-mask.js";
import type { PlatingFootprint } from "./arrangement-geometry.js";

export interface PrototypeFootprintCatalog {
  schemaVersion: 1;
  status: "prototype_footprint_draft";
  coordinateSpace: "vessel-opening-normalized";
  maskDerivation: {
    method: "conservative-alpha-max-pooling";
    alphaThresholdExclusive: number;
    columns: number;
    rows: number;
    note: string;
  };
  prototypeRenderBounds: { width: number; height: number };
  geometryLossWeights: { overlap: number; outsideVessel: number };
  footprints: Readonly<Record<string, {
    assetId: string;
    source: string;
    sourceWidth: number;
    sourceHeight: number;
    renderBounds?: { width: number; height: number };
    mask: OccupiedBitmapMask;
  }>>;
}

/** Validates draft alpha-mask data without promoting it to production asset metadata. */
export function loadPrototypeFootprintCatalog(input: unknown): PrototypeFootprintCatalog {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("invalid_prototype_footprint_catalog");
  const document = input as Partial<PrototypeFootprintCatalog>;
  const bounds = document.prototypeRenderBounds;
  const weights = document.geometryLossWeights;
  const derivation = document.maskDerivation;
  if (document.schemaVersion !== 1 || document.status !== "prototype_footprint_draft" || document.coordinateSpace !== "vessel-opening-normalized" ||
      !bounds || ![bounds.width, bounds.height].every((value) => Number.isFinite(value) && value > 0 && value <= 1) ||
      !weights || ![weights.overlap, weights.outsideVessel].every((value) => Number.isFinite(value) && value >= 0) ||
      !derivation || derivation.method !== "conservative-alpha-max-pooling" ||
      !Number.isInteger(derivation.alphaThresholdExclusive) || derivation.alphaThresholdExclusive < 0 || derivation.alphaThresholdExclusive > 254 ||
      !Number.isSafeInteger(derivation.columns) || derivation.columns <= 0 || !Number.isSafeInteger(derivation.rows) || derivation.rows <= 0 ||
      typeof derivation.note !== "string" || !derivation.note.trim() ||
      !document.footprints || typeof document.footprints !== "object" || Array.isArray(document.footprints) || Object.keys(document.footprints).length === 0) {
    throw new Error("invalid_prototype_footprint_catalog");
  }

  const assetIds = new Set<string>();
  for (const [key, raw] of Object.entries(document.footprints)) {
    const ingredientKey = /^ingredient\.[a-z0-9_]+(?::[a-z0-9_]+)?$/.test(key);
    const assetKey = /^asset\.TOP\d{3}$/.test(key);
    if ((!ingredientKey && !assetKey) || !raw || typeof raw !== "object" ||
        typeof raw.assetId !== "string" || !raw.assetId.trim() || assetIds.has(raw.assetId) ||
        (assetKey && key !== `asset.${raw.assetId}`) ||
        typeof raw.source !== "string" || !raw.source.trim() ||
        ![raw.sourceWidth, raw.sourceHeight].every((value) => Number.isSafeInteger(value) && value > 0) ||
        (raw.renderBounds !== undefined && (!raw.renderBounds ||
          ![raw.renderBounds.width, raw.renderBounds.height].every((value) => Number.isFinite(value) && value > 0 && value <= 1)))) {
      throw new Error(`invalid_prototype_footprint:${key}`);
    }
    const mask = validateOccupiedBitmapMask(raw.mask);
    if (mask.width !== derivation.columns || mask.height !== derivation.rows || mask.width > raw.sourceWidth || mask.height > raw.sourceHeight) {
      throw new Error(`prototype_footprint_mask_dimensions_mismatch:${key}`);
    }
    assetIds.add(raw.assetId);
  }
  return structuredClone(document as PrototypeFootprintCatalog);
}

/** Geometry uses the same normalized sprite bounds that the prototype renderer applies. */
export function toPrototypePlatingFootprints(catalog: PrototypeFootprintCatalog): Readonly<Record<string, PlatingFootprint>> {
  const byCatalogKey = Object.fromEntries(Object.entries(catalog.footprints).map(([key, entry]) => [key, {
    width: entry.renderBounds?.width ?? catalog.prototypeRenderBounds.width,
    height: entry.renderBounds?.height ?? catalog.prototypeRenderBounds.height,
    mask: entry.mask,
  }]));
  return Object.fromEntries([
    ...Object.entries(byCatalogKey),
    ...Object.entries(catalog.footprints).map(([key, entry]) => [`asset.${entry.assetId}`, byCatalogKey[key]]),
  ]);
}
