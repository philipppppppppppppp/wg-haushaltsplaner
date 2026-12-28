/* Jede Startstellung ist spielbar und gegen diesen Gegner in 4 bis 10 Zügen zu gewinnen. */
import { replay, score } from './log.js';
import { inCheck } from './moves.js';
import { POSITIONS } from './positions.js';
import { choices, material, playMove, positionFor, stateFrom } from './rules.js';
import { SOLUTIONS } from './solutions.fixture.js';

const pieces = (board: readonly number[], color: number) =>
  board.filter((piece) => piece * color > 0).length;

describe('Startstellungen', () => {
  it('rund 40 verschiedene, seed wählt aus', () => {
    expect(POSITIONS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(POSITIONS).size).toBe(POSITIONS.length);
    expect(SOLUTIONS).toHaveLength(POSITIONS.length);
    expect(positionFor(0)).toBe(POSITIONS[0]);
    expect(positionFor(4294967295)).toBe(POSITIONS[4294967295 % POSITIONS.length]);
  });

  it('Weiß am Zug und klar besser, je Seite 4 bis 9 Figuren, kein Schach, kein Matt in 1', () => {
    for (const fen of POSITIONS) {
      const state = stateFrom(fen);
      const { board, side } = state.position;
      expect([side, state.outcome, inCheck(state.position)]).toEqual([1, 'laeuft', false]);
      for (const color of [1, -1]) {
        expect(pieces(board, color)).toBeGreaterThanOrEqual(4);
        expect(pieces(board, color)).toBeLessThanOrEqual(9);
      }
      expect(material(state.position, 1) - material(state.position, -1)).toBeGreaterThanOrEqual(3);
      for (const { uci } of choices(state)) expect(playMove(state, uci)!.outcome).not.toBe('matt');
    }
  });

  // Spielt alle Lösungen samt Rechengegner nach: unter Abdeckung auf langsamen Rechnern über 5 s.
  it('die gespeicherte Lösung setzt in 4 bis 10 Zügen matt', { timeout: 30_000 }, () => {
    SOLUTIONS.forEach((line, seed) => {
      const state = replay(seed, line)!;
      expect(state.outcome).toBe('matt');
      expect(state.moves.length).toBeGreaterThanOrEqual(4);
      expect(state.moves.length).toBeLessThanOrEqual(10);
      expect(score(seed, line)).toBeGreaterThan(1000);
    });
  });
});
