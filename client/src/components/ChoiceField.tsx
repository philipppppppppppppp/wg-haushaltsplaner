import type { SelectHTMLAttributes } from 'react';
import { STALE_MESSAGE, type HeldChoice } from '../lib/useHeldChoice';
import { SelectField } from './Field';

interface Props extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value'> {
  label: string;
  choice: HeldChoice;
  hint?: string;
  error?: string;
}

/** Auswahlfeld zu `useHeldChoice`; eine weggefallene Wahl wird sofort gemeldet. */
export function ChoiceField({ choice, error, onChange, ...rest }: Props) {
  // Die Meldung von der letzten Prüfung ist mit einer neuen Wahl erledigt.
  const other = error === STALE_MESSAGE ? undefined : error;
  return (
    <SelectField
      {...rest}
      value={choice.value}
      error={choice.stale ? STALE_MESSAGE : other}
      onChange={(event) => {
        choice.choose(event.target.value);
        onChange?.(event);
      }}
    >
      {choice.options.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
          {option.note}
        </option>
      ))}
    </SelectField>
  );
}
