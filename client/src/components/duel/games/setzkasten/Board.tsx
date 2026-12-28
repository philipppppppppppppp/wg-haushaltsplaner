/* Der Kasten: liegende Steine, Vorschau (volle Linien aufgehellt) und verblassende Steine. */
import type { KeyboardEventHandler, MouseEvent, PointerEvent, Ref } from 'react';
import { canPlace, linesCompletedBy, SIZE, type Move, type State } from 'spiele/setzkasten';
import { BOARD } from './geometry';
import { Stone } from './Stones';
import type { Gone } from './useKasten';

type FullLines = (column: number, row: number) => string;

/** Vorschau: welche Steine lägen in einer Linie, die der Zug räumt. */
function lineMarks(state: State, move: Move | null): FullLines {
  const { rows, columns } = move ? linesCompletedBy(state, move) : { rows: [], columns: [] };
  return (column, row) => (rows.includes(row) || columns.includes(column) ? ' is-full' : '');
}

/** Für Vorlesehilfen: was in welcher Reihe liegt. Außerhalb des Bretts, damit man es liest. */
function Rows({ board }: { board: State['board'] }) {
  return (
    <ul className="wg-sr-only" aria-label="Belegung je Reihe">
      {Array.from({ length: SIZE }, (_, row) => {
        const filled = board.slice(row * SIZE, (row + 1) * SIZE).filter((cell) => cell !== null);
        return (
          <li key={row}>
            Reihe {row + 1}: {filled.length} von {SIZE} belegt
          </li>
        );
      })}
    </ul>
  );
}

function Preview({ state, move, mark }: { state: State; move: Move; mark: FullLines }) {
  const piece = state.hand[move.piece];
  if (!piece) return null;
  const look = canPlace(state, move) ? 'is-preview' : 'is-blocked';
  return piece.cells.map(([x, y]) => (
    <Stone
      key={`p${x}-${y}`}
      area={BOARD}
      column={move.column + x}
      row={move.row + y}
      material={piece.material}
      className={look + mark(move.column + x, move.row + y)}
    />
  ));
}

interface Props {
  ref: Ref<HTMLDivElement>;
  state: State;
  preview: Move | null;
  gone: readonly Gone[];
  onKeyDown: KeyboardEventHandler;
  onClick: (event: MouseEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
}

export function Board({ ref, state, preview, gone, ...handlers }: Props) {
  const filled = state.board.filter((cell) => cell !== null).length;
  const mark = lineMarks(state, preview);
  return (
    <>
      <div
        ref={ref}
        className="wg-kasten__brett"
        role="application"
        // Ein Spielfeld mit eigener Tastatursteuerung: Es muss den Fokus bekommen können.
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
        tabIndex={0}
        aria-label={`Kasten mit 8 mal 8 Fächern, ${filled} belegt. Pfeiltasten schieben das Teil, Enter legt es, Escape bricht ab.`}
        {...handlers}
      >
        {state.board.map((material, index) =>
          material === null ? null : (
            <Stone
              key={index}
              area={BOARD}
              column={index % SIZE}
              row={Math.floor(index / SIZE)}
              material={material}
              className={mark(index % SIZE, Math.floor(index / SIZE)).trim()}
            />
          ),
        )}
        {preview && <Preview state={state} move={preview} mark={mark} />}
        {gone.map((stone) => (
          <Stone
            key={`g${stone.column}-${stone.row}`}
            area={BOARD}
            column={stone.column}
            row={stone.row}
            material={stone.material}
            className="is-gone"
          />
        ))}
      </div>
      <Rows board={state.board} />
    </>
  );
}
