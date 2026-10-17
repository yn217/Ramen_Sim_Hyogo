import type { Application, Ticker } from 'pixi.js';

export type PlatingMotionPose = {
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
};

/** CFX017: interpolate vessel-local normalized display poses, never domain state. */
export function startPlatingMotion(
  app: Pick<Application, 'ticker'>,
  from: PlatingMotionPose,
  to: PlatingMotionPose,
  apply: (pose: PlatingMotionPose) => void,
  options?: { reducedMotion?: boolean; onComplete?: () => void },
): () => void {
  const start = { ...from };
  const end = { ...to };
  const rotationDelta = ((end.rotationDeg - start.rotationDeg) % 360 + 540) % 360 - 180;
  let elapsed = 0;
  let finished = false;
  let attached = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (attached) {
      app.ticker.remove(tick);
      attached = false;
    }
    try {
      apply({ ...end });
    } finally {
      options?.onComplete?.();
    }
  };

  const tick = (ticker: Ticker) => {
    if (finished) return;
    const delta = Number.isFinite(ticker.deltaMS) ? Math.min(34, Math.max(0, ticker.deltaMS)) : 0;
    elapsed = Math.min(400, elapsed + delta);
    if (elapsed === 400) {
      finish();
      return;
    }
    const progress = elapsed / 400;
    const eased = progress * progress * (3 - 2 * progress);
    apply({
      x: start.x + (end.x - start.x) * eased,
      y: start.y + (end.y - start.y) * eased,
      rotationDeg: start.rotationDeg + rotationDelta * eased,
      scale: start.scale + (end.scale - start.scale) * eased,
    });
  };

  apply({ ...start });
  if (options?.reducedMotion) finish();
  else {
    attached = true;
    app.ticker.add(tick);
  }
  return finish;
}
