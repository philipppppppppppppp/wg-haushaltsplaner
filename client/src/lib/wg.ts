import { createContext, useContext } from 'react';
import type { Wg } from '../api/types';

export interface WgData {
  /** null, solange die WG lädt oder wenn das Laden fehlgeschlagen ist. */
  wg: Wg | null;
  reload: () => void;
}

export const WgContext = createContext<WgData>({ wg: null, reload: () => {} });

export const useWg = () => useContext(WgContext);
