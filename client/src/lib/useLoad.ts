import { useCallback, useEffect, useState } from 'react';

interface LoadState<T> {
  data: T | null;
  error: unknown;
}

/**
 * Lädt beim Anzeigen und bei reload(). `loader` muss stabil sein (Modulfunktion oder useCallback).
 * Vorhandene Daten bleiben beim Neuladen stehen, damit nichts flackert.
 */
export function useLoad<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loader().then(
      (data) => current && setState({ data, error: null }),
      (error: unknown) => current && setState((old) => ({ data: old.data, error })),
    );
    return () => {
      current = false;
    };
  }, [loader, attempt]);

  const reload = useCallback(() => {
    setState((old) => ({ data: old.data, error: null }));
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, loading: state.data === null && state.error === null, reload };
}
