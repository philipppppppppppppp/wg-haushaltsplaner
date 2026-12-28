import { createRng } from './rng.js';

const take = (seed: number, n: number) => {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.next());
};

describe('seed-fester Zufall', () => {
  it('gleiche Zahl, gleiche Folge; feste Werte schützen vor stillen Änderungen', () => {
    expect(take(1, 5)).toEqual(take(1, 5));
    expect(take(1, 5)).not.toEqual(take(2, 5));
    expect(take(0, 3)).toEqual([1144304738, 1416247, 958946056]);
  });

  it('below bleibt im Bereich und trifft jeden Wert', () => {
    const rng = createRng(4294967295);
    const seen = new Set(Array.from({ length: 600 }, () => rng.below(6)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
