import { useContext, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/client';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { FormAlert } from './Field';
import { ToastContext } from './toastContext';

interface Props {
  /** Als Frage formuliert: „Aufgabe löschen?“ */
  title: string;
  /** Ein Satz zu den Folgen. */
  text: string;
  confirmLabel: string;
  /** Rot ist dem Löschen vorbehalten; anderes bestätigt man mit dem Hauptknopf. */
  variant?: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Bestätigung vor dem Löschen (R10) und vor anderen Schritten mit Folgen; „Abbrechen“ ist vorausgewählt. */
export function ConfirmDialog({ title, text, confirmLabel, variant = 'danger', onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fehlt in Tests einzelner Bausteine; in der App gibt es ihn immer.
  const showToast = useContext(ToastContext);
  // Wer während des Sendens schließt, hat vielleicht schon einen anderen Dialog offen.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      if (open.current) onClose();
    } catch (failure) {
      if (!open.current) {
        showToast?.({ message: errorMessage(failure) });
        return;
      }
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="wg-stack">
        <p className="wg-muted">{text}</p>
        <FormAlert message={error} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose} data-autofocus>
            Abbrechen
          </Button>
          <Button variant={variant} busy={busy} onClick={() => void confirm()}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
