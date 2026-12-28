/* Überschlag: ein Holzauto auf einer Holzbahn über Bücherstapeln und Bauklötzen. */
import { useEffect, useRef } from 'react';
import { Loading } from '../../../States';
import { byPointer } from '../lastInput';
import type { GameProps } from '../types';
import { useHold } from './useHold';
import { useStage } from './useStage';

const HINTS = {
  start: 'Halten gibt Gas. In der Luft loslassen, sonst dreht sich das Auto.',
  pause: 'Halten, um weiterzufahren.',
};

export default function Ueberschlag(props: GameProps) {
  const { canvas, party, news, phase, failed } = useStage(props);
  const controls = useHold(party);
  const area = useRef<HTMLDivElement>(null);
  // Kommt der Code erst nach dem Öffnen, hat der Rahmen noch nichts zum Fokussieren gefunden.
  useEffect(() => {
    // Mit Maus oder Finger geöffnet: kein Fokusrahmen um die ganze Bühne (bis zur nächsten Taste).
    if (byPointer()) area.current!.dataset.zeiger = '';
    area.current!.focus();
  }, []);
  const hint = phase === 'start' || phase === 'pause' ? HINTS[phase] : null;

  return (
    <div className="wg-bahn">
      <div
        ref={area}
        className="wg-bahn__flaeche"
        data-autofocus
        role="application"
        // Die Fläche ist das Bedienelement: Sie wird gehalten.
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
        tabIndex={0}
        aria-label="Holzbahn. Leertaste, Pfeil hoch oder Enter halten gibt Gas, in der Luft dreht Halten das Auto."
        {...controls}
      >
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {failed && <p className="wg-bahn__hinweis">Die Bilder konnten nicht geladen werden.</p>}
      {!failed && !party && <Loading />}
      {!failed && hint && <p className="wg-bahn__hinweis">{hint}</p>}
      <p className="wg-sr-only" aria-live="polite">
        {news}
      </p>
    </div>
  );
}
