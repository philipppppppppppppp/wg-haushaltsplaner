/*
 * Die drei Teile zur Wahl, etwas kleiner als im Kasten. Passen sie zusammen nicht in die Ablage,
 * schrumpfen alle gleich stark (spiele.css rechnet mit --breiten und --hoehen).
 */
import type { CSSProperties, MouseEvent, Ref } from 'react';
import { canFit, type Piece, type Slot, type State } from 'spiele/setzkasten';
import { MATERIAL_NAMES } from './geometry';
import { PieceStones } from './Stones';
import type { useDrag } from './useDrag';

const SLOTS = [0, 1, 2] as const;

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function label(piece: Piece, fits: boolean): string {
  const count = piece.cells.length === 1 ? '1 Stein' : `${piece.cells.length} Steine`;
  const size = `${piece.width} breit, ${piece.height} hoch`;
  const note = fits ? '' : ', passt nirgends';
  return `${count} aus ${capital(MATERIAL_NAMES[piece.material]!)}, ${size}${note}`;
}

interface Props {
  ref: Ref<HTMLDivElement>;
  state: State;
  selected: Slot | null;
  drag: ReturnType<typeof useDrag>;
  onPick: (slot: Slot, event: MouseEvent) => void;
}

export function Tray({ ref, state, selected, drag, onPick }: Props) {
  const pieces = state.hand.filter((piece) => piece !== null);
  const first = SLOTS.find((slot) => state.hand[slot] && canFit(state, slot));
  const sum = (side: 'width' | 'height') => pieces.reduce((total, piece) => total + piece[side], 0);
  const cells = { '--breiten': sum('width') || 1, '--hoehen': sum('height') || 1 } as CSSProperties;
  return (
    <div ref={ref} className="wg-ablage" style={cells} role="group" aria-label="Deine Teile">
      {SLOTS.map((slot) => {
        const piece = state.hand[slot];
        if (!piece) return <span key={slot} className="wg-ablage__platz" />;
        const fits = canFit(state, slot);
        const size = { '--breit': piece.width, '--hoch': piece.height } as CSSProperties;
        return (
          <button
            key={slot}
            type="button"
            data-slot={slot}
            data-autofocus={slot === first || undefined}
            className={fits ? 'wg-ablage__platz' : 'wg-ablage__platz is-stuck'}
            aria-label={label(piece, fits)}
            aria-pressed={selected === slot}
            disabled={!fits}
            onClick={(event) => onPick(slot, event)}
            {...drag.handlers(slot, piece)}
          >
            <span
              className={drag.drag?.slot === slot ? 'wg-teil is-held' : 'wg-teil'}
              style={size}
            >
              <PieceStones piece={piece} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
