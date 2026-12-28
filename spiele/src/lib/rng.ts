/**
 * Seed-fester Zufall (mulberry32). Nur Ganzzahlrechnung: dieselbe Zahl ergibt auf jedem Gerät
 * dieselbe Folge.
 */
export interface Rng {
  /** Ganzzahl von 0 bis 2^32 - 1. */
  next(): number;
  /** Ganzzahl von 0 bis limit - 1. */
  below(limit: number): number;
}

export function createRng(seed: number): Rng {
  let state = seed | 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  return { next, below: (limit) => Math.floor((next() / 4294967296) * limit) };
}
