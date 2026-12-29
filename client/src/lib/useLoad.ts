import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { dropHeldClick, holdRowClicks } from './holdStale';
import { keeper, recall } from './memory';

interface LoadState<T> {
  data: T | null;
  error: unknown;
  /** Der Loader, von dem `data` stammt. */
  from: (() => Promise<T>) | null;
  /** `data` stammt vom letzten Besuch, die neue Antwort steht noch aus. */
  stale: boolean;
}

function initialState<T>(loader: (() => Promise<T>) | null): LoadState<T> {
  const data = loader && recall(loader);
  return { data, error: null, from: data === null ? null : loader, stale: data !== null };
}

/**
 * Lädt beim Anzeigen, bei reload() und bei refresh(). refresh() lädt still im Hintergrund:
 * Schlägt es fehl, bleibt der bisherige Stand ohne Meldung stehen. Still gilt nur für den Stand desselben Loaders: Nach einem Wechsel
 * (Filter, Monat) wird der Fehler gemeldet. `loader` muss stabil sein (Modulfunktion oder useCallback).
 * Vorhandene Daten bleiben beim Neuladen stehen, damit nichts flackert.
 *
 * `remember` zeigt beim nächsten Einhängen sofort den letzten Stand dieses Loaders (lib/memory.ts).
 * Nur für Seiten mit einer Modulfunktion als Loader, nicht für Dialoge: Deren Felder sollen nicht
 * mit altem Stand beginnen. Solange `data` alt ist (`stale`), warten Klicks in Zeilen
 * (lib/holdStale.ts), und auch ein stiller Fehler wird gemeldet.
 */
export function useLoad<T>(loader: () => Promise<T>, remember = false) {
  const [state, setState] = useState<LoadState<T>>(() => initialState(remember ? loader : null));
  const [attempt, setAttempt] = useState({ quiet: false });

  useEffect(() => {
    let current = true;
    const memory = remember ? keeper(loader) : null;
    loader().then(
      (data) => {
        if (!current) return;
        memory?.keep(data);
        setState({ data, error: null, from: loader, stale: false });
      },
      (error: unknown) => {
        if (!current) return;
        memory?.drop();
        setState((old) =>
          attempt.quiet && old.from === loader && !old.stale ? old : { ...old, error },
        );
      },
    );
    return () => {
      current = false;
    };
  }, [loader, attempt, remember]);

  const { stale } = state;
  useLayoutEffect(() => (stale ? holdRowClicks() : undefined), [stale]);

  const reload = useCallback(() => {
    dropHeldClick();
    setState((old) => ({ ...old, error: null }));
    setAttempt({ quiet: false });
  }, []);
  const refresh = useCallback(() => setAttempt({ quiet: true }), []);

  const { data, error } = state;
  return { data, error, stale, loading: data === null && error === null, reload, refresh };
}
