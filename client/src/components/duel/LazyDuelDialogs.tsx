/*
 * Zeigt die Duell-Dialoge, sobald ihr Code da ist. Bis dahin steht ein leerer Dialog mit
 * Ladeanzeige, bei einem Fehler mit „Erneut versuchen“.
 */
import { useEffect, useState } from 'react';
import { NETWORK_MESSAGE, RequestError } from '../../api/client';
import { loadedComponent, preload } from '../../lib/preloadable';
import { Dialog } from '../Dialog';
import { ErrorState, Skeleton } from '../States';
import type { OpenDialog } from './openDialog';

export const loadDuelDialogs = () => import('./DuelDialogs');

function titleOf(open: OpenDialog): string {
  switch (open.kind) {
    case 'game':
    case 'practice':
      return open.game.name;
    case 'challenge':
      return 'Herausfordern';
    case 'play':
      return `Duell gegen ${open.duel.challenger.name}`;
    case 'result':
      return 'Duell-Ergebnis';
  }
}

function useDialogCode() {
  const [Component, setComponent] = useState(() => loadedComponent(loadDuelDialogs));
  const [attempt, setAttempt] = useState(1);
  const [failed, setFailed] = useState(0);

  useEffect(() => {
    if (Component) return;
    let current = true;
    preload(loadDuelDialogs).then(
      (module) => current && setComponent(() => module.default),
      () => current && setFailed(attempt),
    );
    return () => {
      current = false;
    };
  }, [Component, attempt]);

  function retry() {
    // Schlägt es zweimal fehl, gibt es die Datei wohl nicht mehr (Update): neu laden.
    if (attempt > 1) window.location.reload();
    else setAttempt(attempt + 1);
  }

  return { Component, failed: failed === attempt, retry };
}

interface Props {
  open: OpenDialog;
  onChange: (next: OpenDialog | null) => void;
}

export function LazyDuelDialogs(props: Props) {
  const { Component, failed, retry } = useDialogCode();
  if (Component) return <Component {...props} />;
  return (
    <Dialog title={titleOf(props.open)} onClose={() => props.onChange(null)}>
      {failed ? (
        <ErrorState error={new RequestError(0, 'NETZ', NETWORK_MESSAGE)} onRetry={retry} />
      ) : (
        <Skeleton />
      )}
    </Dialog>
  );
}
