/* Gemeinsames beim Annehmen: Eigenschaften und der Einsatz der anderen Person. */
import type { FinishedDuel, UnresolvedDuel } from '../../api/types';
import { Avatar } from '../Avatar';

export interface PlayProps {
  duel: UnresolvedDuel;
  onClose: () => void;
  onPlayed: (result: FinishedDuel) => void;
}

/** Wer herausfordert und was auf dem Spiel steht. */
export function ChallengerStake({ duel }: { duel: UnresolvedDuel }) {
  const { challenger, challengerStake } = duel;
  return (
    <div className="wg-note">
      <Avatar person={challenger} size="small" />
      <span>
        Einsatz von {challenger.name}: <b>„{challengerStake.title}“</b>. Gewinnst du, gibst du
        deinen Einsatz ab.
      </span>
    </div>
  );
}
