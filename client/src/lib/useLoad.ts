import { useCallback, useEffect, useState } from 'react';

interface LoadState<T> {
  data: T | null;
  error: unknown;
}

/**
 * Lädt beim Anzeigen, bei reload() und bei refresh(). refresh() lädt still im Hintergrund:
 * Schlägt es fehl, bleibt der bisherige Stand ohne Meldung stehen. `loader` muss stabil sein (Modulfunktion oder useCallback).
 * Vorhandene Daten bleiben beim Neuladen stehen, damit nichts flackert.
 */
export function useLoad<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ data: null, error: null });
  const [attempt, setAttempt] = useState({ quiet: false });

  useEffect(() => {
    let current = true;
    loader().then(
      (data) => current && setState({ data, error: null }),
      (error: unknown) =>
        current &&
        setState((old) => (attempt.quiet && old.data !== null ? old : { data: old.data, error })),
    );
    return () => {
      current = false;
    };
  }, [loader, attempt]);

  const reload = useCallback(() => {
    setState((old) => ({ data: old.data, error: null }));
    setAttempt({ quiet: false });
  }, []);
  const refresh = useCallback(() => setAttempt({ quiet: true }), []);

  return { ...state, loading: state.data === null && state.error === null, reload, refresh };
}
