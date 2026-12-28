import { GAME_IDS, GAMES } from '../index.js';
import { decode, encode, MAX_LOG_LENGTH, replay, score } from './log.js';
import { canPlace, createState, isOver, place, type Move, type State } from './rules.js';

/** Spielt jeweils den ersten möglichen Zug, bis zum Ende. */
function playOut(seed: number): { moves: Move[]; state: State } {
  let state = createState(seed);
  const moves: Move[] = [];
  while (!isOver(state)) {
    const candidates = ([0, 1, 2] as const).flatMap((piece) =>
      Array.from({ length: 64 }, (_, i) => ({ piece, column: i % 8, row: Math.floor(i / 8) })),
    );
    const next = candidates.find((c) => canPlace(state, c))!;
    state = place(state, next)!.state;
    moves.push(next);
  }
  return { moves, state };
}

describe('Protokoll', () => {
  const { moves, state } = playOut(5);
  const log = encode(moves);

  it('packen und lesen verliert nichts, 3 Zeichen je Zug', () => {
    expect(log).toHaveLength(3 * moves.length);
    expect(decode(log)).toEqual(moves);
    expect(replay(5, log)).toEqual(state);
    expect(score(5, log)).toBe(state.score);
  });

  it('wer früher beendet, bekommt den Stand bis dahin; auch nach null Zügen', () => {
    expect(score(5, '')).toBe(0);
    const half = score(5, log.slice(0, 6))!;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(state.score);
  });

  it('falsche Form, unmögliche Züge und Züge nach dem Ende sind ungültig', () => {
    const occupied = log.slice(0, 3) + log.slice(0, 3);
    const after = `${log}000`;
    for (const wrong of ['0', '00', '300', '080', '008', 'abc', '0 0', occupied, after]) {
      expect(score(5, wrong)).toBeNull();
    }
    expect(score(5, '0'.repeat(MAX_LOG_LENGTH + 3))).toBeNull();
    expect(score(5, '000'.repeat(100_000))).toBeNull();
  });

  it('alle Partien enden nach höchstens 30 Teilen und bleiben im Punktebereich', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const game = playOut(seed);
      expect(game.state.placed).toBeLessThanOrEqual(30);
      expect(Number.isInteger(game.state.score)).toBe(true);
      expect(game.state.score).toBeLessThanOrEqual(99_999);
    }
  });
});

describe('Spieleliste', () => {
  it('jede Kennung hat ein Regelwerk, das dieselben Punkte rechnet', () => {
    expect(GAME_IDS).toEqual(['setzkasten', 'endspiel', 'fallobst', 'ueberschlag', 'troedelschlacht']);
    for (const id of GAME_IDS) {
      expect(GAMES[id].id).toBe(id);
      expect(GAMES[id].score(1, '')).toBeGreaterThanOrEqual(0);
      expect(GAMES[id].score(1, '??')).toBeNull();
    }
  });
});
