/*
 * Die Duell-Dialoge selbst, samt Spielen und ihren Stilen. Lädt getrennt von den Seiten
 * (useDuelDialogs.tsx).
 */
import '../../styles/spiele.css';
import { ChallengeDialog } from './ChallengeDialog';
import { GameDialog } from './GameDialog';
import { PracticeGame } from './games/PracticeGame';
import { PlayDialog } from './PlayDialog';
import { ResultDialog } from './ResultDialog';
import type { OpenDialog } from './openDialog';

interface Props {
  open: OpenDialog;
  onChange: (next: OpenDialog | null) => void;
}

export default function DuelDialogs({ open, onChange }: Props) {
  const close = () => onChange(null);
  switch (open.kind) {
    case 'game':
      return (
        <GameDialog
          game={open.game}
          onChallenge={() => onChange({ kind: 'challenge', gameId: open.game.id })}
          onPractice={(game) => onChange({ kind: 'practice', game })}
          onClose={close}
        />
      );
    case 'practice':
      return <PracticeGame game={open.game} onClose={close} />;
    case 'challenge':
      return <ChallengeDialog taskId={open.taskId} gameId={open.gameId} onClose={close} />;
    case 'play':
      return (
        <PlayDialog
          duel={open.duel}
          onClose={close}
          onPlayed={(duel) => onChange({ kind: 'result', duel })}
        />
      );
    case 'result':
      return <ResultDialog duel={open.duel} onClose={close} />;
  }
}
