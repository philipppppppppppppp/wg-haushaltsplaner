/**
 * Stellung als Feld von 64 Zahlen: a1 = 0, h1 = 7, a8 = 56. Weiß positiv, Schwarz negativ,
 * 0 ist leer. Gelesen und geschrieben wird sie als FEN.
 */
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export const WHITE = 1;
export const BLACK = -1;
export type Color = typeof WHITE | typeof BLACK;

/** Rochaderechte als Bits. */
export const WHITE_SHORT = 1;
export const WHITE_LONG = 2;
export const BLACK_SHORT = 4;
export const BLACK_LONG = 8;

export interface Position {
  board: number[];
  side: Color;
  castling: number;
  /** Feld, das ein Bauer beim Doppelschritt übersprungen hat, sonst -1. */
  ep: number;
  /** Halbzüge seit dem letzten Bauernzug oder Schlag (50-Züge-Regel). */
  halfmove: number;
}

const LETTERS = ' pnbrqk';
const CASTLING = 'KQkq';

export const fileOf = (square: number) => square & 7;
export const rankOf = (square: number) => square >> 3;
export const squareName = (square: number) =>
  `${'abcdefgh'[fileOf(square)]}${rankOf(square) + 1}`;
export const squareAt = (name: string) =>
  name.charCodeAt(0) - 97 + (name.charCodeAt(1) - 49) * 8;

function parseBoard(rows: string): number[] {
  const board = new Array<number>(64).fill(0);
  rows.split('/').forEach((row, fromTop) => {
    let file = 0;
    for (const char of row) {
      const piece = LETTERS.indexOf(char.toLowerCase());
      if (piece > 0) {
        board[(7 - fromTop) * 8 + file] = char === char.toLowerCase() ? -piece : piece;
        file += 1;
      } else file += Number(char);
    }
  });
  return board;
}

export function parseFen(fen: string): Position {
  const [rows = '', side, castling = '-', ep = '-', halfmove = '0'] = fen.split(' ');
  return {
    board: parseBoard(rows),
    side: side === 'b' ? BLACK : WHITE,
    castling: [...CASTLING].reduce((bits, c, i) => (castling.includes(c) ? bits | (1 << i) : bits), 0),
    ep: ep === '-' ? -1 : squareAt(ep),
    halfmove: Number(halfmove),
  };
}

function rowText(board: readonly number[], rank: number): string {
  let text = '';
  let empty = 0;
  for (const piece of board.slice(rank * 8, rank * 8 + 8)) {
    if (piece === 0) {
      empty += 1;
      continue;
    }
    const letter = LETTERS[Math.abs(piece)]!;
    text += `${empty || ''}${piece > 0 ? letter.toUpperCase() : letter}`;
    empty = 0;
  }
  return `${text}${empty || ''}`;
}

export function toFen({ board, side, castling, ep, halfmove }: Position): string {
  const rows = [7, 6, 5, 4, 3, 2, 1, 0].map((rank) => rowText(board, rank)).join('/');
  const rights = [...CASTLING].filter((_, i) => castling & (1 << i)).join('') || '-';
  const target = ep < 0 ? '-' : squareName(ep);
  return `${rows} ${side === WHITE ? 'w' : 'b'} ${rights} ${target} ${halfmove} 1`;
}

export const copyPosition = (position: Position): Position => ({
  ...position,
  board: [...position.board],
});
