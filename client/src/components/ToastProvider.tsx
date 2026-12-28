import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { errorMessage } from '../api/client';
import { useDialogHost } from '../lib/dialogHost';
import { ToastContext, type ToastMessage } from './toastContext';

/* Der Server erlaubt Rückgängig 10 Minuten lang; die Meldung bleibt nur kurz (R10: mindestens 6 s). */
export const UNDO_MS = 8000;
export const PLAIN_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const nextId = useRef(0);
  const dialog = useDialogHost();

  const show = useCallback((message: ToastMessage) => {
    nextId.current += 1;
    setHovered(false);
    setFocused(false);
    setToast({ ...message, id: nextId.current });
  }, []);

  // Solange Maus oder Fokus auf der Meldung sind, läuft die Zeit nicht.
  const paused = hovered || focused;
  useEffect(() => {
    if (!toast || paused) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? UNDO_MS : PLAIN_MS);
    return () => clearTimeout(timer);
  }, [toast, paused]);

  async function undo(action: () => Promise<unknown>) {
    // Der Knopf verschwindet gleich; ohne das fiele der Fokus auf body.
    const back = dialog?.closest('dialog') ?? document.getElementById('inhalt');
    back?.focus({ preventScroll: true });
    setToast(null);
    try {
      await action();
    } catch (error) {
      show({ message: errorMessage(error) });
    }
  }

  const content = toast && (
    <div
      key={toast.id}
      className="wg-toast"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span>{toast.message}</span>
      {toast.undo && (
        <button type="button" className="wg-toast__action" onClick={() => void undo(toast.undo!)}>
          Rückgängig
        </button>
      )}
    </div>
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Die Hülle bleibt immer im Dokument, sonst lesen Screenreader die Meldung nicht vor. */}
      <div className="wg-toast-region" role="status" aria-live="polite">
        {!dialog && content}
      </div>
      {dialog && createPortal(content, dialog)}
    </ToastContext.Provider>
  );
}
