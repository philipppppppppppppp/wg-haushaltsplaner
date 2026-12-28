/* Die Duell-Dialoge einer Seite: Spiel ansehen, üben, herausfordern, spielen, Ergebnis. */
import { useState } from 'react';
import type { FinishedDuel, Id, UnresolvedDuel } from '../../api/types';
import { ChallengeDialog } from './ChallengeDialog';
import { GameDialog } from './GameDialog';
import { PracticeGame } from './games/PracticeGame';
import type { GameEntry, MiniGameEntry } from './games/registry';
import { PlayDialog } from './PlayDialog';
import { ResultDialog } from './ResultDialog';

type Open =
  | { kind: 'game'; game: GameEntry }
  | { kind: 'practice'; game: MiniGameEntry }
  | { kind: 'challenge'; taskId?: Id; gameId?: string }
  | { kind: 'play'; duel: UnresolvedDuel }
  | { kind: 'result'; duel: FinishedDuel }
  | null;

export function useDuelDialogs() {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const show = (duel: FinishedDuel) => setOpen({ kind: 'result', duel });

  function dialog() {
    switch (open?.kind) {
      case 'game':
        return (
          <GameDialog
            game={open.game}
            onChallenge={() => setOpen({ kind: 'challenge', gameId: open.game.id })}
            onPractice={(game) => setOpen({ kind: 'practice', game })}
            onClose={close}
          />
        );
      case 'practice':
        return <PracticeGame game={open.game} onClose={close} />;
      case 'challenge':
        return <ChallengeDialog taskId={open.taskId} gameId={open.gameId} onClose={close} />;
      case 'play':
        return <PlayDialog duel={open.duel} onClose={close} onPlayed={show} />;
      case 'result':
        return <ResultDialog duel={open.duel} onClose={close} />;
      default:
        return null;
    }
  }

  return {
    showGame: (game: GameEntry) => setOpen({ kind: 'game', game }),
    challenge: (taskId?: Id) => setOpen({ kind: 'challenge', taskId }),
    play: (duel: UnresolvedDuel) => setOpen({ kind: 'play', duel }),
    show,
    dialog: dialog(),
  };
}
