import { useEffect, useRef, useState, type FormEvent } from 'react';
import { errorMessage, RequestError, type RequestCode } from '../api/client';

export type FieldErrors = Partial<Record<string, string>>;

interface Options<V> {
  /** Prüfung vor dem Senden; leeres Objekt heißt: alles gut. */
  validate?: (values: V) => FieldErrors;
  send: (values: V) => Promise<void>;
  /** Fehlercodes ohne `fields`, die zu einem bestimmten Feld gehören. */
  fieldFor?: Partial<Record<RequestCode, string>>;
}

function toFieldErrors(
  error: unknown,
  fieldFor: Partial<Record<RequestCode, string>>,
): FieldErrors {
  if (!(error instanceof RequestError)) return {};
  const field = fieldFor[error.code];
  return field ? { [field]: error.message } : error.fields;
}

/**
 * Formulare: Eingaben bleiben im DOM (und damit nach Fehlern erhalten), Fehler stehen am Feld,
 * der Fokus springt ins erste fehlerhafte Feld, Doppeltes Senden wird verhindert.
 * Die Namen der Felder (`name`) müssen denen im Vertrag entsprechen.
 */
export function useSubmit<V extends Record<string, string>>(options: Options<V>) {
  const formRef = useRef<HTMLFormElement>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (busy) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [fieldErrors, busy]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as V;
    const invalid = options.validate?.(values) ?? {};
    setFieldErrors(invalid);
    setFormError(null);
    if (Object.keys(invalid).length > 0) return;
    sending.current = true;
    setBusy(true);
    try {
      await options.send(values);
    } catch (error) {
      const fields = toFieldErrors(error, options.fieldFor ?? {});
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setFormError(errorMessage(error));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return { formRef, onSubmit, busy, fieldErrors, formError };
}
