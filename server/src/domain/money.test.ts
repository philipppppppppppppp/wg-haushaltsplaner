/** Centteilung (R7) und Ausgleich (R9), auch mit Zufallswerten. */
import { MAX_AMOUNT_CENTS, splitCents, suggestTransfers, type UserBalance } from './money.js';

/** Fester Startwert: Ein Fehlschlag lässt sich wiederholen. */
function random(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (state * 48271) % 2147483647;
    return state % max;
  };
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

describe('splitCents', () => {
  it('AK-F4-1d: 10,00 € auf 3 = 3,34 / 3,33 / 3,33 (R7)', () => {
    expect(splitCents(1000, [1, 2, 3]).map((s) => s.amountCents)).toEqual([334, 333, 333]);
  });

  it('Q-SA-3: bei 2000 Zufallsbeträgen ist die Summe der Anteile exakt der Betrag', () => {
    const next = random(4711);
    for (let run = 0; run < 2000; run += 1) {
      const amount = 1 + next(MAX_AMOUNT_CENTS);
      const shares = splitCents(amount, ids(1 + next(12))).map((s) => s.amountCents);
      expect(shares.reduce((a, b) => a + b)).toBe(amount);
      expect(shares.every(Number.isInteger)).toBe(true);
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      expect(shares).toEqual([...shares].sort((a, b) => b - a));
    }
  });

  it('R7: weniger Cent als Beteiligte ergibt 0-Anteile, keine Rundung', () => {
    expect(splitCents(2, [1, 2, 3]).map((s) => s.amountCents)).toEqual([1, 1, 0]);
  });
});

describe('suggestTransfers', () => {
  const balances = (...values: number[]): UserBalance[] =>
    values.map((balanceCents, i) => ({ userId: i + 1, balanceCents }));

  it('AK-F5-2a: die größte Schuld geht an das größte Guthaben, neu bewertet nach jeder Zahlung', () => {
    expect(suggestTransfers(balances(100, 90, -150, -40))).toEqual([
      { fromUserId: 3, toUserId: 1, amountCents: 100 },
      { fromUserId: 3, toUserId: 2, amountCents: 50 },
      { fromUserId: 4, toUserId: 2, amountCents: 40 },
    ]);
  });

  it('R9: bei Gleichstand zählt die Mitgliederreihenfolge', () => {
    expect(suggestTransfers(balances(50, 50, -50, -50))).toEqual([
      { fromUserId: 3, toUserId: 1, amountCents: 50 },
      { fromUserId: 4, toUserId: 2, amountCents: 50 },
    ]);
  });

  it('AK-F5-2a: bei Zufallssalden höchstens n−1 Zahlungen, danach ist alles 0', () => {
    const next = random(815);
    for (let run = 0; run < 1000; run += 1) {
      const values = ids(1 + next(7)).map(() => next(2001) - 1000);
      values.push(-values.reduce((a, b) => a + b, 0));
      const open = values.filter((v) => v !== 0).length;
      const transfers = suggestTransfers(balances(...values));
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, open - 1));
      for (const t of transfers) {
        values[t.fromUserId - 1]! += t.amountCents;
        values[t.toUserId - 1]! -= t.amountCents;
        expect(t.amountCents).toBeGreaterThan(0);
      }
      expect(values.every((v) => v === 0)).toBe(true);
    }
  });
});
