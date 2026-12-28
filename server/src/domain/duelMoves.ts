/** Züge in der Datenbank: je Zug ein Zeichen (Migration 003). */
import type { Move } from './duelRules.js';

const LETTERS: Record<Move, string> = { rock: 'r', paper: 'p', scissors: 's' };
const BY_LETTER: Record<string, Move> = { r: 'rock', p: 'paper', s: 'scissors' };

export function packMoves(moves: readonly Move[]): string {
  return moves.map((move) => LETTERS[move]).join('');
}

export function unpackMoves(packed: string): Move[] {
  return Array.from(packed, (letter) => BY_LETTER[letter]!);
}
