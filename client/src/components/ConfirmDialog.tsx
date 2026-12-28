import { useState } from 'react';
import { errorMessage } from '../api/client';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { FormAlert } from './Field';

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

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (failure) {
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
