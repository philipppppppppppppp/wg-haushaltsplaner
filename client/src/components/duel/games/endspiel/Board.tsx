/* Die 64 Felder mit ihren Markierungen: ein Raster, das Pfeiltasten und Antippen bedient. */
import type { Ref } from 'react';
import type { useControls } from './useControls';
import { squareLabel } from './text';
import type { Choice } from 'spiele/endspiel';

interface Props {
  ref: Ref<HTMLDivElement>;
  controls: ReturnType<typeof useControls>;
  pieces: readonly number[];
  open: readonly Choice[];
  /** Letzter Zug des Gegners. */
  last: { from: number; to: number } | null;
  /** König im Schach, sonst -1. */
  check: number;
}

type SquareProps = Omit<Props, 'ref'>;

const ROWS = [7, 6, 5, 4, 3, 2, 1, 0];
const FILES = [0, 1, 2, 3, 4, 5, 6, 7];

/** Was über ein Feld zu sagen ist: Klasse und Wort für die Beschriftung. */
function marks(square: number, { controls, open, last, check }: SquareProps) {
  const target = open.find((c) => c.from === controls.selected && c.to === square);
  const all = [
    { on: square === controls.selected, look: 'is-selected', word: 'gewählt' },
    { on: target?.capture === false, look: 'is-target', word: 'möglich' },
    { on: target?.capture === true, look: 'is-capture', word: 'schlagbar' },
    { on: square === last?.from || square === last?.to, look: 'is-last', word: 'letzter Zug' },
    { on: square === check, look: 'is-check', word: 'im Schach' },
  ];
  return all.filter((mark) => mark.on);
}

function Square({ square, ...props }: SquareProps & { square: number }) {
  const { controls, pieces } = props;
  const found = marks(square, props);
  return (
    <button
      type="button"
      role="gridcell"
      className={['wg-schach__feld', ...found.map((mark) => mark.look)].join(' ')}
      data-square={square}
      tabIndex={square === controls.cursor ? 0 : -1}
      data-autofocus={square === controls.cursor || undefined}
      aria-selected={square === controls.selected}
      aria-label={squareLabel(
        square,
        pieces[square]!,
        found.map((mark) => mark.word),
      )}
      onClick={(event) => controls.choose(square, event)}
      {...controls.drag.handlers(square)}
    />
  );
}

export function Board({ ref, ...props }: Props) {
  return (
    <div
      ref={ref}
      className="wg-schach__felder"
      role="grid"
      tabIndex={-1}
      aria-label="Schachbrett. Pfeiltasten wählen ein Feld, Enter wählt oder zieht, Escape bricht ab."
      onKeyDown={props.controls.onKeyDown}
    >
      {ROWS.map((rank) => (
        <div key={rank} role="row" className="wg-schach__reihe">
          {FILES.map((file) => (
            <Square key={file} square={rank * 8 + file} {...props} />
          ))}
        </div>
      ))}
    </div>
  );
}
