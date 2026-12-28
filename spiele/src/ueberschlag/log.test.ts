import { decode, encode, MAX_LOG_LENGTH, play, replay, score } from './log.js';
import { createRide, createRideOn, flipCount, MAX_STEPS, MAX_TOGGLES, step } from './rules.js';
import { PIECES } from './strecken.js';
import { PARTS, RIDES } from './solutions.fixture.js';

describe('Protokoll', () => {
  it('Schritte und Abstände in Basis 36', () => {
    const recording = { steps: 500, toggles: [0, 36, 37, 499] };
    expect(encode(recording)).toBe('dw.0.10.1.cu');
    expect(decode('dw.0.10.1.cu')).toEqual(recording);
    expect(decode('0')).toEqual({ steps: 0, toggles: [] });
    expect(decode('')).toEqual({ steps: 0, toggles: [] });
  });

  it.each([
    '.',
    'a.',
    'A',
    '-1',
    '1 ',
    '01',
    'a.1.0',
    'a.a',
    'a.5.5',
    'zzzz',
    (MAX_STEPS + 1).toString(36),
    ['b00', ...Array.from({ length: MAX_TOGGLES + 1 }, () => '1')].join('.'),
    '1.'.repeat(MAX_LOG_LENGTH),
  ])('lehnt Müll ab (%#)', (log) => {
    expect(decode(log)).toBeNull();
    expect(score(1, log)).toBeNull();
  });

  it('eine abgebrochene Fahrt ist gültig, Eingaben nach dem Ende nicht', () => {
    const ride = createRide(5);
    for (let i = 0; i < 100; i += 1) step(ride, i > 3);
    expect(replay(5, encode(ride))).toEqual(ride);
    expect(score(5, encode(ride))).toBe(ride.score);
    // Ohne Gas ist nach 360 Schritten Schluss.
    expect(score(5, encode({ steps: 360, toggles: [] }))).toBe(0);
    expect(score(5, encode({ steps: 361, toggles: [] }))).toBeNull();
    expect(score(5, encode({ steps: 500, toggles: [400] }))).toBeNull();
  });
});

// Spielt hunderte Fahrten nach; mit Abdeckungsmessung in der CI reichen 5 s nicht.
describe('Die Bahn ist fahrbar (Protokolle aus scripts/ueberschlag-fahrbar.mjs)', { timeout: 30_000 }, () => {
  it('jedes Teil und jede Nachbarschaft kommt ins Ziel', () => {
    const n = PIECES.length;
    expect(new Set(PARTS.map((p) => p.pieces.join())).size).toBe(n + n * (n - 1));
    for (const { pieces, log } of PARTS) {
      const ride = play(createRideOn(pieces), decode(log)!);
      expect([pieces, ride?.end]).toEqual([pieces, 'ziel']);
    }
  });

  it.each(RIDES)('seed $seed: ganze Fahrt, bitgleich nachgespielt', (expected) => {
    const ride = replay(expected.seed, expected.log)!;
    expect(ride.end).toBe('ziel');
    const { score: points, x, y, angle } = ride;
    expect({ score: points, flips: flipCount(ride), x, y, angle }).toEqual({
      score: expected.score,
      flips: expected.flips,
      x: expected.x,
      y: expected.y,
      angle: expected.angle,
    });
    expect(expected.flips).toBeGreaterThanOrEqual(8);
    expect(ride.steps / 120).toBeGreaterThan(30);
    expect(ride.steps / 120).toBeLessThan(60);
  });

  it('eine ganze Fahrt ist in unter 60 ms nachgespielt', () => {
    expect(RIDES).toHaveLength(20);
    const times = RIDES.slice(0, 5).map(({ seed, log }) => {
      const start = performance.now();
      score(seed, log);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(60);
  });
});
