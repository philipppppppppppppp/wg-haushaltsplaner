/* Die Figurenfotos: auf dem Brett und geschlagen daneben auf dem Tisch. */
import type { CSSProperties } from 'react';
import { rankOf } from 'spiele/endspiel';
import { atSquare, sheetPosition, SPRITE } from './geometry';
import type { Sprite } from './sprites';
import type { Dragged } from './useDrag';

interface Props {
  sprites: readonly Sprite[];
  selected: number | null;
  dragged: Dragged | null;
  /** Geschlagene Figuren in der Reihenfolge, wie sie vom Brett kamen. */
  captured: readonly number[];
}

function Standing({ sprite, selected, dragged }: { sprite: Sprite } & Partial<Props>) {
  const held = dragged?.from === sprite.square;
  const lifted = held || selected === sprite.square;
  return (
    <span
      className={lifted ? 'wg-figur is-lifted' : 'wg-figur'}
      data-piece={sprite.piece}
      style={{
        ...SPRITE,
        ...atSquare(sprite.square),
        ...(held ? dragged.style : {}),
        // Vordere Reihen verdecken hintere.
        zIndex: lifted ? 10 : 8 - rankOf(sprite.square),
        backgroundPosition: sheetPosition(sprite.piece),
      }}
    />
  );
}

/**
 * Geschlagene einer Farbe. Hochkant stehen sie in einer Reihe über oder unter dem Brett, quer
 * in zwei Spalten links oder rechts davon (die Lage rechnet spiele.css aus --nr).
 */
function Fallen({ pieces, side }: { pieces: readonly number[]; side: 'oben' | 'unten' }) {
  return pieces.map((piece, i) => (
    <span
      key={`${piece}-${i}`}
      className={`wg-figur wg-figur--weg wg-figur--${side}`}
      style={
        {
          ...SPRITE,
          '--nr': i,
          '--spalte': i % 2,
          '--zeile': Math.floor(i / 2),
          zIndex: i % 2,
          backgroundPosition: sheetPosition(piece),
        } as CSSProperties
      }
    />
  ));
}

export function Pieces({ sprites, selected, dragged, captured }: Props) {
  return (
    <div className="wg-schach__figuren" aria-hidden="true">
      {/* Von Reihe 8 nach Reihe 1; die Reihenfolge im Dokument bleibt, damit Figuren gleiten. */}
      {sprites.map((sprite) => (
        <Standing key={sprite.id} sprite={sprite} selected={selected} dragged={dragged} />
      ))}
      <Fallen side="oben" pieces={captured.filter((piece) => piece > 0)} />
      <Fallen side="unten" pieces={captured.filter((piece) => piece < 0)} />
    </div>
  );
}
