/** Renderer-independent geometry for vessels with distinct ingredient surfaces. */
export type VesselSurfaceRole = "noodles" | "broth" | "toppings";

export interface VesselSurfaceRegion {
  id: string;
  role: VesselSurfaceRole;
  /** Optional multiplier for rendered content relative to the vessel's full coordinate plane. */
  renderScale?: number;
  /** Set only when this surface physically sits in front of the vessel's near rim. */
  renderAboveFrontRim?: boolean;
  area: {
    center: { x: number; y: number };
    radii: { x: number; y: number };
  };
}

const VALID_ROLES: readonly VesselSurfaceRole[] = ["noodles", "broth", "toppings"];

/** Validates, then returns a defensive copy of normalized regions. */
export function validateVesselSurfaceRegions(regions: readonly VesselSurfaceRegion[]): VesselSurfaceRegion[] {
  if (!Array.isArray(regions)) throw new TypeError("invalid_vessel_surface_regions");
  const ids = new Set<string>();
  const roles = new Set<VesselSurfaceRole>();
  const validated: VesselSurfaceRegion[] = [];

  for (const region of regions) {
    if (!region || typeof region !== "object" || typeof region.id !== "string" || region.id.trim() === "") {
      throw new TypeError("invalid_vessel_surface_region_id");
    }
    if (ids.has(region.id)) throw new Error("duplicate_vessel_surface_region_id");
    ids.add(region.id);
    if (!VALID_ROLES.includes(region.role)) throw new TypeError("invalid_vessel_surface_region_role");
    if (roles.has(region.role)) throw new Error("duplicate_vessel_surface_region_role");
    roles.add(region.role);
    if (region.renderScale !== undefined && (!Number.isFinite(region.renderScale) || region.renderScale <= 0 || region.renderScale > 2)) {
      throw new RangeError("invalid_vessel_surface_render_scale");
    }
    if (region.renderAboveFrontRim !== undefined && typeof region.renderAboveFrontRim !== "boolean") {
      throw new TypeError("invalid_vessel_surface_front_rim_order");
    }
    validateArea(region.area);
    validated.push({
      id: region.id,
      role: region.role,
      ...(region.renderScale === undefined ? {} : { renderScale: region.renderScale }),
      ...(region.renderAboveFrontRim === undefined ? {} : { renderAboveFrontRim: region.renderAboveFrontRim }),
      area: { center: { ...region.area.center }, radii: { ...region.area.radii } },
    });
  }
  return validated;
}

/** Returns a bounded art-scale multiplier for the selected role; legacy surfaces use 1. */
export function surfaceRegionRenderScaleForRole(regions: readonly VesselSurfaceRegion[] | undefined, role: VesselSurfaceRole): number {
  if (!VALID_ROLES.includes(role)) throw new TypeError("invalid_vessel_surface_region_role");
  const authored = regions === undefined ? undefined : validateVesselSurfaceRegions(regions).find((region) => region.role === role);
  return authored?.renderScale ?? 1;
}

/** Only a surface explicitly authored in front of a near rim may render over it. */
export function surfaceRegionRendersAboveFrontRim(regions: readonly VesselSurfaceRegion[] | undefined, role: VesselSurfaceRole): boolean {
  if (!VALID_ROLES.includes(role)) throw new TypeError("invalid_vessel_surface_region_role");
  const authored = regions === undefined ? undefined : validateVesselSurfaceRegions(regions).find((region) => region.role === role);
  return authored?.renderAboveFrontRim ?? false;
}

/** Returns an authored area for the role, or a defensive copy of the legacy fallback. */
export function surfaceRegionForRole(
  regions: readonly VesselSurfaceRegion[] | undefined,
  role: VesselSurfaceRole,
  fallback: VesselSurfaceRegion["area"],
): VesselSurfaceRegion["area"] {
  if (!VALID_ROLES.includes(role)) throw new TypeError("invalid_vessel_surface_region_role");
  validateArea(fallback);
  const authored = regions === undefined ? undefined : validateVesselSurfaceRegions(regions).find((region) => region.role === role);
  const area = authored?.area ?? fallback;
  return { center: { ...area.center }, radii: { ...area.radii } };
}

function validateArea(area: VesselSurfaceRegion["area"]): void {
  const values = [area?.center?.x, area?.center?.y, area?.radii?.x, area?.radii?.y];
  if (!values.every((value) => typeof value === "number" && Number.isFinite(value))) {
    throw new TypeError("invalid_vessel_surface_region_geometry");
  }
  const x = values[0]!;
  const y = values[1]!;
  const radiusX = values[2]!;
  const radiusY = values[3]!;
  if (radiusX <= 0 || radiusY <= 0 || x - radiusX < 0 || x + radiusX > 1 || y - radiusY < 0 || y + radiusY > 1) {
    throw new RangeError("vessel_surface_region_out_of_bounds");
  }
}
