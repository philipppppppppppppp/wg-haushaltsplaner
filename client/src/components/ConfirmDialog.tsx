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
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Bestätigung vor dem Löschen (R10); „Abbrechen“ ist vorausgewählt. */
export function ConfirmDialog({ title, text, confirmLabel, onConfirm, onClose }: Props) {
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
          <Button variant="danger" busy={busy} onClick={() => void confirm()}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
