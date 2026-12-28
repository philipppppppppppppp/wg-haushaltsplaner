/* Eingabefelder mit Beschriftung, Hinweis und Fehlermeldung (verbunden für Screenreader). */
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { DATE_MAX, DATE_MIN } from '../lib/format';

interface FieldText {
  label: string;
  hint?: string;
  error?: string;
}

interface ControlProps {
  id: string;
  className: 'wg-input';
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

function Shell({
  label,
  hint,
  error,
  children,
}: FieldText & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="wg-field">
      <label className="wg-label" htmlFor={id}>
        {label}
      </label>
      {children({
        id,
        className: 'wg-input',
        'aria-invalid': error ? true : undefined,
        'aria-describedby': [errorId, hintId].filter(Boolean).join(' ') || undefined,
      })}
      {hint && (
        <p className="wg-hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="wg-field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}

export function Field({ label, hint, error, ...rest }: FieldText & InputHTMLAttributes<HTMLInputElement>) {
  const range = rest.type === 'date' ? { min: DATE_MIN, max: DATE_MAX } : undefined;
  return (
    <Shell label={label} hint={hint} error={error}>
      {(control) => <input {...range} {...rest} {...control} />}
    </Shell>
  );
}

export function SelectField({ label, hint, error, ...rest }: FieldText & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Shell label={label} hint={hint} error={error}>
      {(control) => <select {...rest} {...control} />}
    </Shell>
  );
}

export function TextAreaField({ label, hint, error, ...rest }: FieldText & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Shell label={label} hint={hint} error={error}>
      {(control) => <textarea {...rest} {...control} />}
    </Shell>
  );
}

/** Fehler zum ganzen Formular. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="wg-alert" role="alert">
      {message}
    </p>
  );
}
