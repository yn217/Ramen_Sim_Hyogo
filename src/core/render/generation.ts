/**
 * Generation gate for scene changes and asynchronous asset loads.
 *
 * Each scene instance carries an integer generation. `admit` moves the gate forward
 * (never backward). `isCurrent` is true only for the newest admitted generation, so a load
 * that finished after the scene changed can be dropped instead of painting over the new scene.
 */
export class RenderGeneration {
  private newest = 0;

  /** The newest generation admitted so far. */
  get current(): number {
    return this.newest;
  }

  /** Returns false (and admits nothing) for a generation older than the newest admitted one. */
  admit(generation: number): boolean {
    assertGeneration(generation);
    if (generation < this.newest) return false;
    this.newest = generation;
    return true;
  }

  /** True only when `generation` is exactly the newest admitted generation. */
  isCurrent(generation: number): boolean {
    assertGeneration(generation);
    return generation === this.newest;
  }
}

/** Applies a completed async result only if its generation is still current. Returns whether it was applied. */
export function applyIfCurrent<T>(
  gate: RenderGeneration,
  generation: number,
  result: T,
  apply: (result: T) => void,
): boolean {
  if (!gate.isCurrent(generation)) return false;
  apply(result);
  return true;
}

function assertGeneration(generation: number): void {
  if (!Number.isSafeInteger(generation) || generation < 0) throw new RangeError("invalid_render_generation");
}
