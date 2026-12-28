import { decode, encode, MAX_LOG_LENGTH, replay, score } from './log.js';
import { canPlace, place, points, step } from './rules.js';
import { createMatch, type Match } from './state.js';

/** Spielt eine Weile und setzt dabei einige Karten. */
function record(seed: number, steps: number): Match {
  const match = createMatch(seed);
  while (match.step < steps && !match.end) {
    if (match.step % 130 === 5) {
      const slot = [0, 1, 2].find((s) => canPlace(match, s, 3400, 12900));
      if (slot !== undefined) place(match, slot, 3400, 12900);
    }
    step(match);
  }
  return match;
}

const word = (value: number) => value.toString(36);
/** Ein Einsatz in halben Fächern. */
const code = (slot: number, x: number, y: number) => word(slot + 3 * (x + 37 * y));

describe('Protokoll', () => {
  it('rundet auf halbe Fächer und spielt genau nach', () => {
    const match = record(5, 900);
    const log = encode(match);
    expect(match.inputs.length).toBeGreaterThan(2);
    expect(match.inputs[0]).toMatchObject({ x: 7, y: 26 });
    expect(log.length).toBeLessThan(200);
    expect(replay(5, log)).toEqual(match);
    expect(score(5, log)).toBe(points(match));
    expect(encode(decode(log) as NonNullable<ReturnType<typeof decode>>)).toBe(log);
  });

  it('nimmt das leere und das abgebrochene Protokoll an', () => {
    expect(score(1, '')).toBe(0);
    expect(score(1, '0')).toBe(0);
    expect(score(1, word(100))).toBe(0);
    expect(score(1, `0.0.${code(0, 18, 20)}`)).toBe(0);
  });

  it.each([
    ['Müll', 'hallo welt'],
    ['Punkt am Ende', '10.'],
    ['halber Einsatz', '10.1'],
    ['führende Null', '010'],
    ['großgeschrieben', 'A'],
    ['zu viele Schritte', word(2401)],
    ['Feld außerhalb', `10.0.${code(0, 0, 65)}`],
    ['Einsatz nach dem gespielten Stand', `5.6.${code(0, 18, 20)}`],
    ['falsche Reihenfolge', `${word(2000)}.${word(900)}.${code(0, 18, 20)}.0.${code(1, 18, 20)}`],
    ['über 200 Einsätze', `10${`.0.${code(0, 18, 20)}`.repeat(201)}`],
    ['über 20 000 Zeichen', '1'.repeat(MAX_LOG_LENGTH + 1)],
  ])('lehnt ab: %s', (_, log) => {
    expect(score(1, log)).toBeNull();
  });

  it.each([
    ['auf der Seite des Gegners', code(0, 18, 50)],
    ['auf einer Uhr', code(0, 7, 13)],
    ['am Rand', code(0, 0, 20)],
  ])('lehnt einen verbotenen Platz ab: %s', (_, input) => {
    expect(score(1, `10.0.${input}`)).toBeNull();
  });

  it('lehnt eine unbezahlbare Karte ab', () => {
    const one = `0.${code(0, 18, 20)}`;
    expect(score(1, `10.${one}.${one}.${one}`)).toBeNull();
  });

  it('lehnt Schritte und Einsätze nach dem Ende ab', () => {
    const match = createMatch(1);
    while (!match.end) step(match);
    expect(score(1, word(match.step))).toBe(0);
    expect(score(1, word(match.step + 1))).toBeNull();
    expect(score(1, `${word(match.step)}.${word(match.step)}.${code(0, 18, 20)}`)).toBeNull();
  });
});
