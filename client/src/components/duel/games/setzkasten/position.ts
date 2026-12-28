/* Wo ein Teil landet: beim Antippen, mit den Pfeiltasten und beim Ziehen. */
import { SIZE, type Piece } from 'spiele/setzkasten';
import { ORIGIN, RASTER } from './geometry';

export interface Spot {
  column: number;
  row: number;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/** Das Teil bleibt ganz im Kasten. */
export const inside = (piece: Piece, { column, row }: Spot): Spot => ({
  column: clamp(column, SIZE - piece.width),
  row: clamp(row, SIZE - piece.height),
});

/** Linke obere Ecke, wenn die Mitte des Teils auf dem Feld liegen soll. */
export const around = (piece: Piece, field: Spot): Spot =>
  inside(piece, {
    column: field.column - Math.floor((piece.width - 1) / 2),
    row: field.row - Math.floor((piece.height - 1) / 2),
  });

/** Das angetippte Feld; `board` ist das Rechteck des Kastenbilds. */
export function fieldAt(board: DOMRect, x: number, y: number): Spot {
  const index = (offset: number) =>
    clamp(Math.floor((offset / board.width - ORIGIN) / RASTER), SIZE - 1);
  return { column: index(x - board.left), row: index(y - board.top) };
}

export interface Lifted {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Das gegriffene Teil in voller Größe. Mit dem Finger schwebt es darüber (die unterste Reihe
 * anderthalb Felder höher), mit der Maus liegt es mittig unter dem Zeiger.
 */
export function lift(piece: Piece, board: DOMRect, x: number, y: number, mouse: boolean): Lifted {
  const pitch = board.width * RASTER;
  const width = piece.width * pitch;
  const height = piece.height * pitch;
  const top = mouse ? y - height / 2 : y - pitch - height;
  return { left: x - width / 2, top, width, height };
}

/** Das Feld unter dem gegriffenen Teil; kann außerhalb liegen. */
export function spotUnder(board: DOMRect, piece: Lifted): Spot {
  const index = (offset: number) => Math.round((offset / board.width - ORIGIN) / RASTER);
  return { column: index(piece.left - board.left), row: index(piece.top - board.top) };
}
