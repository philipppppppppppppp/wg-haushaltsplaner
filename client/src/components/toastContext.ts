import { createContext, useContext } from 'react';

export interface ToastMessage {
  message: string;
  /** Zeigt „Rückgängig“. Die Funktion macht die Aktion zurück und lädt die Ansicht neu. */
  undo?: () => Promise<unknown>;
}

export const ToastContext = createContext<((toast: ToastMessage) => void) | null>(null);

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast braucht den ToastProvider.');
  return show;
}
