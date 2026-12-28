import { evaluate, isMoves, MOVES, type Move, type Side } from './duelRules.js';
import { packMoves, unpackMoves } from './duelMoves.js';

/** Unabhängig nachgerechnet: In der Reihe Stein, Papier, Schere schlägt jeder seinen Vorgänger. */
function expected(a: Move, b: Move): Side | null {
  const distance = (MOVES.indexOf(a) - MOVES.indexOf(b) + 3) % 3;
  return ([null, 'challenger', 'opponent'] as const)[distance]!;
}

const ALL: Move[][] = MOVES.flatMap((a) => MOVES.flatMap((b) => MOVES.map((c) => [a, b, c])));

describe('Auswertung (R6)', () => {
  it('AK-F3-2c: Schere schlägt Papier, Papier schlägt Stein, Stein schlägt Schere', () => {
    const winner = (a: Move, b: Move) => evaluate([a, a, a], [b, b, b]).winner;
    expect(winner('scissors', 'paper')).toBe('challenger');
    expect(winner('paper', 'rock')).toBe('challenger');
    expect(winner('rock', 'scissors')).toBe('challenger');
    expect(winner('paper', 'scissors')).toBe('opponent');
  });

  it('AK-F3-2c: alle 27 × 27 Zugkombinationen', () => {
    expect(ALL).toHaveLength(27);
    for (const challenger of ALL) {
      for (const opponent of ALL) {
        const rounds = challenger.map((a, i) => expected(a, opponent[i]!));
        const mine = rounds.filter((w) => w === 'challenger').length;
        const theirs = rounds.filter((w) => w === 'opponent').length;
        const result = evaluate(challenger, opponent);
        expect(result.rounds.map((r) => r.winner)).toEqual(rounds);
        expect([result.challengerWins, result.opponentWins]).toEqual([mine, theirs]);
        const winner = mine > theirs ? 'challenger' : 'opponent';
        expect(result.winner).toBe(mine === theirs ? null : winner);
      }
    }
  });

  it('AK-F3-2c: eine gewonnene und zwei unentschiedene Runden sind ein Sieg 1:0', () => {
    expect(evaluate(['paper', 'rock', 'rock'], ['rock', 'rock', 'rock'])).toMatchObject({
      challengerWins: 1,
      opponentWins: 0,
      winner: 'challenger',
    });
  });

  it('AK-F3-1b: genau drei gültige Züge', () => {
    expect(isMoves(['rock', 'paper', 'scissors'])).toBe(true);
    for (const wrong of [['rock'], [...MOVES, 'rock'], ['rock', 'paper', 'lizard'], 'rps', null]) {
      expect(isMoves(wrong)).toBe(false);
    }
  });

  it('die Kurzform in der Datenbank verliert nichts', () => {
    for (const moves of ALL) expect(unpackMoves(packMoves(moves))).toEqual(moves);
  });
});
