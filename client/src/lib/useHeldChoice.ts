/*
 * Auswahlfelder in Dialogen: Die Listen dahinter werden im Hintergrund neu geladen. Was einmal
 * gewählt ist (auch als Vorauswahl), wechselt deshalb nie von selbst. Fällt es weg, bleibt es
 * markiert stehen, und vor dem Absenden ist neu zu wählen.
 */
import { useState } from 'react';
import type { FieldErrors } from './useSubmit';

export interface Option {
  value: string;
  label: string;
  /** Zusatz, der sich ändern darf, z. B. „ (gerade weg)“. */
  note?: string;
  /** Sichtbar, aber nicht wählbar; die Begründung steht in `note`. */
  disabled?: boolean;
}

export const STALE_MESSAGE = 'Deine Wahl ist nicht mehr verfügbar. Bitte wähle neu.';

export function useHeldChoice(options: readonly Option[], initial?: string, fallback = 'Auswahl') {
  const [value, choose] = useState(initial ?? options[0]?.value ?? '');
  const found = options.find((option) => option.value === value);
  const [label, setLabel] = useState(found?.label ?? fallback);
  if (found && found.label !== label) setLabel(found.label);
  const stale = !found;
  return {
    value,
    choose,
    stale,
    options: stale ? [...options, { value, label: `${label} (nicht mehr verfügbar)` }] : options,
  };
}

export type HeldChoice = ReturnType<typeof useHeldChoice>;

/** Für die Prüfung vor dem Senden; die Schlüssel sind die Feldnamen. */
export function staleErrors(choices: Record<string, HeldChoice>): FieldErrors {
  return Object.fromEntries(
    Object.entries(choices)
      .filter(([, choice]) => choice.stale)
      .map(([name]) => [name, STALE_MESSAGE]),
  );
}
