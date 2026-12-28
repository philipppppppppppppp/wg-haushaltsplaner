/* Fallobst: mit der Steinschleuder auf Gartenzwerge, auf Fotos aus dem Garten. */
import { useEffect, useRef, useState } from 'react';
import { ImageNotice } from '../images';
import type { GameProps } from '../types';
import { byPointer } from '../lastInput';
import { useAim } from './useAim';
import { useStage } from './useStage';

export default function Fallobst(props: GameProps) {
  const { canvas, camera, party, news, turn, images, retry } = useStage(props);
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
      <ImageNotice state={images} onRetry={retry} />
      {turn.ready && turn.shots === 0 && images === 'da' && (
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
