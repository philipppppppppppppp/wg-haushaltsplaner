import { useEffect, useId, useRef, type ReactNode } from 'react';
import { addDialogHost } from '../lib/dialogHost';
import { IconButton } from './Button';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Dialog bzw. Bottom-Sheet. Zum Öffnen einhängen, zum Schließen entfernen.
 * Fokusfalle und Escape kommen vom Browser (showModal); beim Entfernen geht der Fokus dorthin
 * zurück, wo er vorher war. `data-autofocus` markiert das Element, das den Fokus bekommt.
 */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const toastHost = useRef<HTMLDivElement>(null);

  useEffect(() => addDialogHost(toastHost.current!), []);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog?.close();
      // Ist der Auslöser inzwischen weg (erledigte Anfrage), geht es im Inhalt weiter.
      const back = opener?.isConnected ? opener : document.getElementById('inhalt');
      if (back instanceof HTMLElement) back.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="wg-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Manche Browser schließen beim zweiten Escape ohne „cancel“.
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
    >
      <header className="wg-dialog__head">
        <h2 id={titleId}>{title}</h2>
        <IconButton icon="x" label="Schließen" onClick={onClose} />
      </header>
      {children}
      {/* Platz für die Meldung, solange der Dialog den Rest der Seite sperrt. */}
      <div className="wg-toast-region" role="status" aria-live="polite" ref={toastHost} />
    </dialog>
  );
}
