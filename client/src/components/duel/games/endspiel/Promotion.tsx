/* Ein Bauer ist durch: welche Figur soll er werden? */
import { useEffect, useRef, type CSSProperties } from 'react';
import type { Choice } from 'spiele/endspiel';
import { sheetPosition, SPRITE } from './geometry';
import { pieceName } from './text';

interface Props {
  choices: readonly Choice[];
  onPick: (choice: Choice | null) => void;
}

export function Promotion({ choices, onPick }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current!.querySelector('button')!.focus(), []);
  return (
    // Escape gehört der Auswahl, nicht dem Spielrahmen.
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions
    <div
      ref={ref}
      className="wg-schach__wahl"
      role="group"
      aria-label="Bauer umwandeln"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onPick(null);
      }}
    >
      {choices.map((choice) => (
        <button key={choice.uci} type="button" onClick={() => onPick(choice)}>
          <span
            className="wg-schach__bild"
            aria-hidden="true"
            style={{ ...SPRITE, backgroundPosition: sheetPosition(choice.promotion) } as CSSProperties}
          />
          {pieceName(choice.promotion)}
        </button>
      ))}
    </div>
  );
}
