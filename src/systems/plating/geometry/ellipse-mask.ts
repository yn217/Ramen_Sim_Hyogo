/** Normalized-coordinate ellipse used as an engine-independent plating mask. */
export interface EllipseMask {
  center: Point2;
  radii: Point2;
}

export interface Point2 {
  x: number;
  y: number;
}

function validatePoint(point: Point2, name: string): void {
  if (
    point === null ||
    typeof point !== "object" ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    throw new RangeError(`${name} must contain finite x and y coordinates`);
  }
}

function validateMask(mask: EllipseMask): void {
  if (mask === null || typeof mask !== "object") {
    throw new TypeError("mask must be an ellipse mask");
  }
  validatePoint(mask.center, "center");
  validatePoint(mask.radii, "radii");
  if (mask.radii.x <= 0 || mask.radii.y <= 0) {
    throw new RangeError("ellipse radii must be greater than zero");
  }
}

/** Returns whether a finite normalized-coordinate point is inside or on the ellipse. */
export function containsPoint(mask: EllipseMask, point: Point2): boolean {
  validateMask(mask);
  validatePoint(point, "point");
  const dx = (point.x - mask.center.x) / mask.radii.x;
  const dy = (point.y - mask.center.y) / mask.radii.y;
  const normalizedRadiusSquared = dx * dx + dy * dy;
  const boundaryTolerance = Number.EPSILON * 8 * Math.max(1, normalizedRadiusSquared);
  return normalizedRadiusSquared <= 1 + boundaryTolerance;
}

/** Projects a point to the nearest point on or inside the ellipse. */
export function clampPointToEllipse(mask: EllipseMask, point: Point2): Point2 {
  validateMask(mask);
  validatePoint(point, "point");

  const dx = point.x - mask.center.x;
  const dy = point.y - mask.center.y;
  const normalizedDistance = Math.hypot(dx / mask.radii.x, dy / mask.radii.y);
  if (normalizedDistance <= 1) return { x: point.x, y: point.y };

  // Closest-point projection on an axis-aligned ellipse, solved monotonically
  // for the Lagrange multiplier. Bisection avoids unstable special cases.
  const rx2 = mask.radii.x * mask.radii.x;
  const ry2 = mask.radii.y * mask.radii.y;
  const dx2 = dx * dx;
  const dy2 = dy * dy;
  const equation = (lambda: number): number =>
    (rx2 * dx2) / ((lambda + rx2) * (lambda + rx2)) +
    (ry2 * dy2) / ((lambda + ry2) * (lambda + ry2)) -
    1;

  let low = 0;
  let high = Math.max(mask.radii.x * Math.abs(dx), mask.radii.y * Math.abs(dy));
  while (equation(high) > 0) high *= 2;
  for (let iteration = 0; iteration < 64; iteration += 1) {
    const mid = (low + high) / 2;
    if (equation(mid) > 0) low = mid;
    else high = mid;
  }
  const lambda = (low + high) / 2;
  return {
    x: mask.center.x + (rx2 * dx) / (lambda + rx2),
    y: mask.center.y + (ry2 * dy) / (lambda + ry2),
  };
}
