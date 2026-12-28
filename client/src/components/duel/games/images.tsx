/* Bilder eines Spiels laden: Vorher läuft nichts, und wenn eines fehlt, gibt es einen neuen Versuch. */
import { Button } from '../../Button';
import { Loading } from '../../States';

export type ImageState = 'laedt' | 'da' | 'fehlt';

/** Ruft `done` erst, wenn alles geladen ist. `retry` versucht es noch einmal. */
export function loadGameImages<T>(
  load: () => Promise<T>,
  done: (images: T) => void,
  state: (state: ImageState) => void,
) {
  let gone = false;
  function retry() {
    state('laedt');
    load().then(
      (images) => {
        if (gone) return;
        done(images);
        state('da');
      },
      () => {
        if (!gone) state('fehlt');
      },
    );
  }
  retry();
  return {
    retry,
    cancel() {
      gone = true;
    },
  };
}

/** Liegt über der Bühne, solange die Bilder nicht da sind. */
export function ImageNotice({ state, onRetry }: { state: ImageState; onRetry: () => void }) {
  if (state === 'da') return null;
  return (
    <div className="wg-bilder">
      {state === 'laedt' ? (
        <Loading label="Die Bilder werden geladen …" />
      ) : (
        <div className="wg-state" role="alert">
          <p>Die Bilder konnten nicht geladen werden.</p>
          <Button variant="accent" onClick={onRetry}>
            Noch einmal laden
          </Button>
        </div>
      )}
    </div>
  );
}
