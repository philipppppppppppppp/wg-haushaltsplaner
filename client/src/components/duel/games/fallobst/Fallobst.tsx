/* Fallobst: mit der Steinschleuder auf Gartenzwerge, auf Fotos aus dem Garten. */
import { useEffect, useRef, useState } from 'react';
import { Loading } from '../../../States';
import type { GameProps } from '../types';
import { byPointer } from '../lastInput';
import { useAim } from './useAim';
import { useStage } from './useStage';

export default function Fallobst(props: GameProps) {
  const { canvas, camera, party, news, turn, failed } = useStage(props);
  const [spoken, setSpoken] = useState('');
  const controls = useAim(party, camera, setSpoken);
  const area = useRef<HTMLDivElement>(null);
  // Kommt der Code erst nach dem Öffnen, hat der Rahmen noch nichts zum Fokussieren gefunden.
  useEffect(() => {
    // Mit Maus oder Finger geöffnet: kein Fokusrahmen um die ganze Bühne (bis zur nächsten Taste).
    if (byPointer()) area.current!.dataset.zeiger = '';
    area.current!.focus();
  }, []);

  return (
    <div className="wg-obst">
      <div
        ref={area}
        className="wg-obst__flaeche"
        data-autofocus
        role="application"
        // Die Fläche ist das Bedienelement: Sie nimmt Pfeiltasten und Enter.
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
        tabIndex={0}
        aria-label="Schleuder. Pfeiltasten hoch und runter ändern den Winkel, links und rechts die Kraft, Enter schießt."
        {...controls}
      >
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {failed && <p className="wg-obst__hinweis">Die Bilder konnten nicht geladen werden.</p>}
      {!failed && !party && <Loading />}
      {turn.ready && turn.shots === 0 && !failed && (
        <p className="wg-obst__hinweis">Nach hinten ziehen und loslassen.</p>
      )}
      <p className="wg-sr-only" aria-live="polite">
        {news}
      </p>
      <p className="wg-sr-only" aria-live="polite">
        {spoken}
      </p>
    </div>
  );
}
