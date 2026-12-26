import { createContext, useContext, useEffect } from 'react';
import type { Wg } from '../api/types';

export interface WgData {
  /** null, solange die WG lädt oder wenn das Laden fehlgeschlagen ist. */
  wg: Wg | null;
  reload: () => void;
  /** Still im Hintergrund nachladen; bei Fehlern bleibt der alte Stand. */
  refresh: () => void;
}

export const WgContext = createContext<WgData>({ wg: null, reload: () => {}, refresh: () => {} });

export const useWg = () => useContext(WgContext);

/** Für Dialoge mit Personenauswahl: Beim Öffnen nachladen, wer inzwischen in der WG ist. */
export function useRefreshWgOnOpen(): void {
  const { refresh } = useWg();
  useEffect(() => refresh(), [refresh]);
}
