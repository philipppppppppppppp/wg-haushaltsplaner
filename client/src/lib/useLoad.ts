import { useCallback, useEffect, useState } from 'react';

interface LoadState<T> {
  data: T | null;
  error: unknown;
  /** Der Loader, von dem `data` stammt. */
  from: (() => Promise<T>) | null;
}

/**
 * Lädt beim Anzeigen, bei reload() und bei refresh(). refresh() lädt still im Hintergrund:
 * Schlägt es fehl, bleibt der bisherige Stand ohne Meldung stehen. Still gilt nur für den Stand desselben Loaders: Nach einem Wechsel
 * (Filter, Monat) wird der Fehler gemeldet. `loader` muss stabil sein (Modulfunktion oder useCallback).
 * Vorhandene Daten bleiben beim Neuladen stehen, damit nichts flackert.
 */
export function useLoad<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ data: null, error: null, from: null });
  const [attempt, setAttempt] = useState({ quiet: false });

  useEffect(() => {
    let current = true;
    loader().then(
      (data) => current && setState({ data, error: null, from: loader }),
      (error: unknown) =>
        current &&
        setState((old) => (attempt.quiet && old.from === loader ? old : { ...old, error })),
    );
    return () => {
      current = false;
    };
  }, [loader, attempt]);

  const reload = useCallback(() => {
    setState((old) => ({ ...old, error: null }));
    setAttempt({ quiet: false });
  }, []);
  const refresh = useCallback(() => setAttempt({ quiet: true }), []);

  const { data, error } = state;
  return { data, error, loading: data === null && error === null, reload, refresh };
}
