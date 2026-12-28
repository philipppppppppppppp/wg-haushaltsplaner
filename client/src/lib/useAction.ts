/* Aktionen auf Knopfdruck: nie doppelt, mit Meldung bei Erfolg oder Fehler, danach neu laden. */
import { useCallback, useRef, useState } from 'react';
import { errorMessage, RequestError } from '../api/client';
import { useToast, type ToastMessage } from '../components/toastContext';
import { dataChanged } from './changes';

/**
 * Bei „inzwischen geändert“ oder „gibt es nicht mehr“ erklärt die Meldung auch das Neuladen.
 * „Nicht zuständig“ heißt dasselbe: Die Aufgabe ist schon weitergewandert.
 */
export function conflictMessage(error: unknown): string {
  const stale =
    error instanceof RequestError &&
    (error.status === 409 || error.status === 404 || error.code === 'NICHT_ZUSTAENDIG');
  if (!stale) return errorMessage(error);
  // Die Bitte des Servers, neu zu laden, ist dann schon erfüllt.
  const message = errorMessage(error).replace(' Lade die Seite neu.', '');
  return `${message} Die Ansicht wurde neu geladen.`;
}

/** Für „Rückgängig“: danach neu laden, auch wenn es nicht geklappt hat. */
export function undoWith(action: () => Promise<unknown>) {
  return async () => {
    try {
      await action();
    } finally {
      dataChanged();
    }
  };
}

export function useAction() {
  const showToast = useToast();
  const running = useRef(new Set<string>());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());

  const run = useCallback(
    async (key: string, action: () => Promise<ToastMessage | undefined>) => {
      if (running.current.has(key)) return;
      running.current.add(key);
      setBusy(new Set(running.current));
      try {
        const toast = await action();
        // Ohne Meldung, wenn man das Ergebnis direkt sieht (z. B. „in den Korb“).
        if (toast) showToast(toast);
      } catch (error) {
        showToast({ message: conflictMessage(error) });
      } finally {
        running.current.delete(key);
        setBusy(new Set(running.current));
        dataChanged();
      }
    },
    [showToast],
  );

  return { run, busy };
}
