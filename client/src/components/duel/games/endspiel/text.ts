/* Beschriftungen und Sätze des Spiels. */
import { inCheck, KING, MAX_MOVES, PIECE_NAMES, squareName, WHITE, type State } from 'spiele/endspiel';

export const pieceName = (piece: number) => PIECE_NAMES[Math.abs(piece)]!;

/** „weißer Bauer“, „weiße Dame“. */
function coloured(piece: number): string {
  const feminine = Math.abs(piece) === 5;
  const colour = piece > 0 ? 'weiß' : 'schwarz';
  return `${colour}${feminine ? 'e' : 'er'} ${pieceName(piece)}`;
}

export function squareLabel(square: number, piece: number, notes: readonly string[]): string {
  return [squareName(square), piece ? coloured(piece) : 'leer', ...notes].join(', ');
}

export function restText(state: State): string {
  const played = state.moves.length;
  if (state.outcome !== 'laeuft') return played === 1 ? '1 Zug gespielt' : `${played} Züge gespielt`;
  const left = MAX_MOVES - state.moves.length;
  const rest = left === 1 ? 'Noch 1 Zug' : `Noch ${left} Züge`;
  // Ein Schachgebot an den Gegner steht nicht in der eigenen Leiste.
  if (state.position.side !== WHITE || !inCheck(state.position)) return rest;
  return `Schach, ${left === 1 ? '1 Zug' : `${left} Züge`}`;
}

/** Ein Satz am Ende, leer solange die Partie läuft. */
export function endText({ outcome, moves }: State): string {
  const texts = {
    laeuft: '',
    matt: `Matt im ${moves.length}. Zug.`,
    verloren: 'Du bist matt.',
    patt: 'Patt, die Partie ist remis.',
    wiederholung: 'Dreimal dieselbe Stellung, remis.',
    fuenfzig: '50 Züge ohne Schlag und Bauernzug, remis.',
    material: 'Zu wenig Material zum Mattsetzen, remis.',
    aus: 'Zwölf Züge gespielt, kein Matt.',
  };
  return texts[outcome];
}

/** Das Feld des Königs, der im Schach steht, sonst -1. */
export function checkedKing({ position }: State): number {
  return inCheck(position) ? position.board.indexOf(KING * position.side) : -1;
}
