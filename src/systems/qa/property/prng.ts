/** Small seeded PRNG (mulberry32) so property tests are reproducible without extra dependencies. */
export interface SeededRandom {
  next(): number;
  int(minInclusive: number, maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
}

export function createSeededRandom(seed: number): SeededRandom {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (minInclusive, maxExclusive) => minInclusive + Math.floor(next() * (maxExclusive - minInclusive)),
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new Error("cannot_pick_from_empty_list");
      return items[Math.floor(next() * items.length)]!;
    },
  };
}
