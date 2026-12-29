/* Setzkasten: Fotos von Tisch, Kasten und Steinen, gesteuert vom Regelwerk in spiele/. */
import { useRef, type CSSProperties } from 'react';
import type { GameProps } from '../types';
import { Board } from './Board';
import kasten from './bilder/kasten.avif';
import steine from './bilder/steine.avif';
import tisch from './bilder/tisch.avif';
import { STONE_CORE } from './geometry';
import { PieceStones } from './Stones';
import { Tray } from './Tray';
import { useControls } from './useControls';
import { useKasten } from './useKasten';

const IMAGES = {
  '--tisch': `url("${tisch}")`,
  '--kasten': `url("${kasten}")`,
  '--steine': `url("${steine}")`,
  '--stein-kern': STONE_CORE,
} as CSSProperties;

export default function Setzkasten(props: GameProps) {
  const party = useKasten(props);
  const { state, gone, news } = party;
  const board = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const controls = useControls(party, board, tray);
  const { drag } = controls.drag;
  const held = drag ? state.hand[drag.slot] : null;

  return (
    <div className="wg-kasten" style={IMAGES}>
      <div className="wg-kasten__feld">
        <Board
          ref={board}
          state={state}
          preview={controls.preview}
          gone={gone}
          onKeyDown={controls.onKeyDown}
          onClick={controls.onClick}
          onPointerMove={controls.onHover}
        />
        <Tray
          ref={tray}
          state={state}
          selected={controls.selected}
          drag={controls.drag}
          onPick={controls.pick}
        />
      </div>
      {drag && held && (
        <span className="wg-teil wg-teil--lifted" style={drag.piece} aria-hidden="true">
          <PieceStones piece={held} />
        </span>
      )}
      <p className="wg-sr-only" aria-live="polite">
        {news}
      </p>
    </div>
  );
}
