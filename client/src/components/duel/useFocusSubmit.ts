/*
 * Nach der Partie und nach einem Fehler steht der Fokus auf dem Knopf, mit dem es weitergeht.
 * Der Spielrahmen ist dann weg, und der Knopf war beim Senden gesperrt.
 */
import { useEffect, type RefObject } from 'react';
import type { FieldErrors } from '../../lib/useSubmit';

export function useFocusSubmit(
  form: RefObject<HTMLFormElement | null>,
  { busy, fieldErrors }: { busy: boolean; fieldErrors: FieldErrors },
  ready: boolean,
): void {
  // Fehler am Feld: Dorthin setzt useSubmit den Fokus.
  const when = ready && !busy && Object.keys(fieldErrors).length === 0;
  useEffect(() => {
    if (when) form.current?.querySelector<HTMLElement>('button[type="submit"]')?.focus();
  }, [form, when]);
}
