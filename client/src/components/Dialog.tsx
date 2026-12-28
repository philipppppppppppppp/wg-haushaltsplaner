import { useEffect, useId, useRef, type ReactNode } from 'react';
import { addDialogHost } from '../lib/dialogHost';
import { IconButton } from './Button';

/**
 * Setzt den Fokus auf `data-autofocus`. Lädt der Dialog noch, passiert das, sobald das Element
 * erscheint, außer jemand hat inzwischen selbst geklickt oder mit Tab den Fokus bewegt. Ist das
 * benutzte Element dabei verschwunden („Erneut versuchen“), gibt es nichts wegzunehmen.
 * Liefert das Aufräumen zurück.
 */
function focusWhenReady(dialog: HTMLDialogElement): () => void {
  const find = () => dialog.querySelector<HTMLElement>('[data-autofocus]');
  const ready = find();
  if (ready) {
    ready.focus();
    return () => {};
  }
  const initial = document.activeElement;
  let last = initial;
  let touched = false;
  const onFocus = (event: FocusEvent) => {
    last = event.target as Element;
  };
  const onPointer = () => {
    touched = true;
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Tab') touched = true;
  };
  const observer = new MutationObserver(() => {
    const field = find();
    if (!field) return;
    stop();
    const lost = last !== null && !last.isConnected;
    if (lost || (!touched && document.activeElement === initial)) field.focus();
  });
  function stop() {
    observer.disconnect();
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('pointerdown', onPointer);
    document.removeEventListener('keydown', onKey);
  }
  document.addEventListener('focusin', onFocus);
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
  observer.observe(dialog, { childList: true, subtree: true });
  return stop;
}

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Dialog bzw. Bottom-Sheet. Zum Öffnen einhängen, zum Schließen entfernen.
 * Fokusfalle und Escape kommen vom Browser (showModal); beim Entfernen geht der Fokus dorthin
 * zurück, wo er vorher war. `data-autofocus` markiert das Element, das den Fokus bekommt, auch
 * wenn es erst nach dem Laden erscheint.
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
    const stopWaiting = dialog && focusWhenReady(dialog);
    return () => {
      stopWaiting?.();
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
