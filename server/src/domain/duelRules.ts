/** Auswertung eines Duells nach R6 (reine Funktionen). */

export const MOVES = ['rock', 'paper', 'scissors'] as const;

export type Move = (typeof MOVES)[number];
export type Side = 'challenger' | 'opponent';

export const ROUNDS = 3;

export interface Round {
  challengerMove: Move;
  opponentMove: Move;
  winner: Side | null;
}

export interface Evaluation {
  rounds: Round[];
  challengerWins: number;
  opponentWins: number;
  winner: Side | null;
}

/** Schlüssel schlägt Wert. */
const BEATS: Record<Move, Move> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export function isMoves(value: unknown): value is Move[] {
  return (
    Array.isArray(value) &&
    value.length === ROUNDS &&
    value.every((move) => (MOVES as readonly unknown[]).includes(move))
  );
}

function roundWinner(challenger: Move, opponent: Move): Side | null {
  if (challenger === opponent) return null;
  return BEATS[challenger] === opponent ? 'challenger' : 'opponent';
}

/** Wer mehr Runden gewinnt, gewinnt (auch 1:0). Gleich viele: Unentschieden. */
export function evaluate(challenger: readonly Move[], opponent: readonly Move[]): Evaluation {
  const rounds = challenger.map((challengerMove, index) => {
    const opponentMove = opponent[index]!;
    return { challengerMove, opponentMove, winner: roundWinner(challengerMove, opponentMove) };
  });
  const wins = (side: Side) => rounds.filter((round) => round.winner === side).length;
  const challengerWins = wins('challenger');
  const opponentWins = wins('opponent');
  let winner: Side | null = null;
  if (challengerWins !== opponentWins) {
    winner = challengerWins > opponentWins ? 'challenger' : 'opponent';
  }
  return { rounds, challengerWins, opponentWins, winner };
}

/** R6 bei Minispielen: mehr Punkte gewinnt, bei Gleichstand niemand. */
export function higherScore(challenger: number, opponent: number): Side | null {
  if (challenger === opponent) return null;
  return challenger > opponent ? 'challenger' : 'opponent';
}
