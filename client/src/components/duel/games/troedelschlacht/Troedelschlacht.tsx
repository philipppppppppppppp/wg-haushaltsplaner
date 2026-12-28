/* Trödelschlacht: zwei Flohmarkttische, Figuren laufen auf die Uhren des Gegners zu. */
import { useEffect, useRef } from 'react';
import { Button } from '../../../Button';
import { ImageNotice } from '../images';
import { byPointer } from '../lastInput';
import type { GameProps } from '../types';
import { Hand } from './Hand';
import { HINT } from './text';
import type { Hud } from './party';
import { useControls } from './useControls';
import { useStage } from './useStage';

/** Was über dem Feld steht: Hinweis und „Weiter“, sobald die Bilder da sind. */
function Overlay({ hud, onResume }: { hud: Hud; onResume: () => void }) {
  return (
    <>
      {hud.hint && hud.phase !== 'ende' && <p className="wg-troedel__hinweis">{HINT}</p>}
      {hud.phase === 'pause' && (
        <div className="wg-troedel__weiter">
          <Button variant="accent" onClick={onResume}>
            Weiter
          </Button>
        </div>
      )}
    </>
  );
}

export default function Troedelschlacht(props: GameProps) {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const { party, hud, news, images, retry, at } = useStage(props, { root, field, floor, top });
  const controls = useControls({ party, field, at });
  // Kommt der Code erst nach dem Öffnen, hat der Rahmen noch nichts zum Fokussieren gefunden.
  useEffect(() => {
    // Mit Maus oder Finger geöffnet: kein Fokusrahmen um das Feld (bis zur nächsten Taste).
    if (byPointer()) field.current!.dataset.zeiger = '';
    field.current!.focus();
  }, [field]);

  return (
    // Die Tasten 1 bis 3 gelten überall im Spiel.
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions
    <div
      ref={root}
      className="wg-troedel"
      onKeyDown={(event) => {
        delete field.current!.dataset.zeiger;
        controls.onKeyDown(event);
      }}
    >
      <div className="wg-troedel__feld">
        <div
          ref={field}
          className="wg-troedel__flaeche"
          data-autofocus
          role="application"
          // Die Fläche ist das Bedienelement: Auf sie wird gesetzt.
          // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
          tabIndex={0}
          aria-label="Spielfeld. 1 bis 3 wählt eine Karte, Pfeile bewegen die Zielmarke, Enter setzt."
          {...controls.field}
        >
          <canvas ref={floor} aria-hidden="true" />
          <canvas ref={top} aria-hidden="true" />
        </div>
        <ImageNotice state={images} onRetry={retry} />
        {hud && images === 'da' && (
          <Overlay
            hud={hud}
            onResume={() => {
              party.current?.resume();
              field.current!.focus();
            }}
          />
        )}
      </div>
      {hud && <Hand hud={hud} card={controls.card} />}
      <p className="wg-sr-only" aria-live="polite">
        {news}
      </p>
    </div>
  );
}
