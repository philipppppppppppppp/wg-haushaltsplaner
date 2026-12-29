/*
 * Solange eine Seite nur den letzten Stand zeigt, ist ihr Inhalt zu sehen, aber nicht bedienbar:
 * Ein Dialog übernähme alte Werte und überschriebe beim Speichern die neuen. Tipps in dieser Zeit
 * verfallen. useLoad meldet sich an, der Rahmen sperrt die Seite (AppShell).
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

/** Kürzer fällt das Warten nicht auf; ein Hinweis wäre nur Flackern. */
export const SLOW_MS = 400;

let waiting = 0;
const listeners = new Set<() => void>();

function count(change: number): void {
  waiting += change;
  listeners.forEach((listener) => listener());
}

/** Gibt die Freigabe zurück. */
export function markStale(): () => void {
  count(1);
  return () => count(-1);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Sperren nimmt den Fokus, etwa beim Umschalten der Ansicht per Tastatur. Danach kommt er zurück,
 * wenn er inzwischen nirgends anders ist.
 */
function useReturnFocus(busy: boolean) {
  const page = useRef<HTMLDivElement>(null);
  const held = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (busy) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && page.current?.contains(active)) held.current = active;
      return;
    }
    const back = held.current;
    held.current = null;
    if (back?.isConnected && document.activeElement === document.body) {
      back.focus({ preventScroll: true });
    }
  }, [busy]);
  return page;
}

/**
 * `ref` gehört an den Seitenbereich; `slow`: Es dauert so lange, dass man es sehen soll.
 * Die Wartezeit beginnt je Seite neu.
 */
export function useStalePage(pathname: string) {
  const busy = useSyncExternalStore(subscribe, () => waiting > 0);
  const ref = useReturnFocus(busy);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setLate(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [busy, pathname]);
  return { ref, busy, slow: busy && late };
}
