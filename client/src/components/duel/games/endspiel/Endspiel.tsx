/* Endspiel: Schach auf Fotos von Tisch, Brett und Figuren, gerechnet vom Regelwerk in spiele/. */
import { useRef, type CSSProperties } from 'react';
import { squareAt } from 'spiele/endspiel';
import type { GameProps } from '../types';
import { Board } from './Board';
import quer from './bilder/brett-quer.avif';
import hoch from './bilder/brett.avif';
import figuren from './bilder/figuren.avif';
import { boardVariables } from './geometry';
import { Pieces } from './Pieces';
import { Promotion } from './Promotion';
import { checkedKing } from './text';
import { useControls } from './useControls';
import { useEndspiel } from './useEndspiel';

const IMAGES = {
  '--brett-hoch': `url("${hoch}")`,
  '--brett-quer': `url("${quer}")`,
  '--figuren': `url("${figuren}")`,
  ...boardVariables(),
} as CSSProperties;

export default function Endspiel(props: GameProps) {
  const party = useEndspiel(props);
  const { state, sprites, open } = party;
  const home = open[0]?.from ?? squareAt('e1');
  const board = useRef<HTMLDivElement>(null);
  const controls = useControls(board, state.position.board, open, party.play, home);

  return (
    <div className="wg-schach" style={IMAGES}>
      <div className="wg-schach__tisch">
        <div className="wg-schach__brett">
          <Board
            ref={board}
            controls={controls}
            pieces={state.position.board}
            open={open}
            last={state.last}
            check={checkedKing(state)}
          />
          <Pieces
            sprites={sprites}
            selected={controls.selected}
            dragged={controls.drag.dragged}
            captured={state.captured}
          />
        </div>
      </div>
      {controls.promoting && <Promotion choices={controls.promoting} onPick={controls.promote} />}
      <p className="wg-sr-only" aria-live="polite">
        {party.news}
      </p>
    </div>
  );
}
