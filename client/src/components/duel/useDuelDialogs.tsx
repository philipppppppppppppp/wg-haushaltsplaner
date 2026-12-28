/* Die Duell-Dialoge einer Seite: Spiel ansehen, üben, herausfordern, spielen, Ergebnis. */
import { useEffect, useState } from 'react';
import type { FinishedDuel, Id, UnresolvedDuel } from '../../api/types';
import { whenIdle } from '../../lib/idle';
import { preload } from '../../lib/preloadable';
import type { GameEntry } from './games/registry';
import { LazyDuelDialogs, loadDuelDialogs } from './LazyDuelDialogs';
import type { OpenDialog } from './openDialog';

/** Kurz nach der Seite, damit das erste Antippen nicht auf den Code wartet. */
const PRELOAD_AFTER_MS = 1500;

export function useDuelDialogs() {
  const [open, setOpen] = useState<OpenDialog | null>(null);
  useEffect(
    () => whenIdle(() => void preload(loadDuelDialogs).catch(() => {}), PRELOAD_AFTER_MS),
    [],
  );

  return {
    showGame: (game: GameEntry) => setOpen({ kind: 'game', game }),
    challenge: (taskId?: Id) => setOpen({ kind: 'challenge', taskId }),
    play: (duel: UnresolvedDuel) => setOpen({ kind: 'play', duel }),
    show: (duel: FinishedDuel) => setOpen({ kind: 'result', duel }),
    dialog: open && <LazyDuelDialogs open={open} onChange={setOpen} />,
  };
}
