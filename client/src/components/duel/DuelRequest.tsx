/* Offene Herausforderung an mich (AK-F3-2a, 2d, 2f). Züge gibt es hier keine (AK-F3-1d). */
import type { UnresolvedDuel } from '../../api/types';
import { useMember } from '../../lib/session';
import type { useDuelActions } from '../../lib/useDuelActions';
import { useWg } from '../../lib/wg';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { Icon } from '../Icons';

/** Warum „Spielen“ gerade scheitern wird (R4). */
function useAwayHint({ challenger }: UnresolvedDuel): string | null {
  const { user } = useMember();
  const { wg } = useWg();
  const isAway = (id: number) => wg?.members.some((member) => member.id === id && member.away);
  if (isAway(user.id)) return 'Du bist gerade weg. Spielen geht erst, wenn du wieder da bist.';
  return isAway(challenger.id)
    ? `${challenger.name} ist gerade weg. Spielen geht erst, wenn ${challenger.name} wieder da ist.`
    : null;
}

interface Props {
  duel: UnresolvedDuel;
  actions: ReturnType<typeof useDuelActions>;
  onPlay: (duel: UnresolvedDuel) => void;
}

export function DuelRequest({ duel, actions, onPlay }: Props) {
  const hint = useAwayHint(duel);
  const busy = actions.isBusy(duel);
  const { challenger, challengerStake, game } = duel;
  // Die Spieloberfläche der Minispiele folgt (#65); bis dahin lässt sich nur ablehnen.
  const playable = game === 'ssp';
  return (
    <li className="wg-request wg-request--duel">
      <div className="wg-request__body">
        <Avatar person={challenger} />
        <p>
          <Chip tone="accent">
            <Icon name="duel" />
            Duell
          </Chip>
          <br />
          <b>{challenger.name}</b> fordert dich heraus. Einsatz: „{challengerStake.title}“. Wer
          gewinnt, gibt den eigenen Einsatz an die andere Person ab.
        </p>
      </div>
      {hint && <p className="wg-meta">{hint}</p>}
      {!playable && (
        <p className="wg-meta">
          Dieses Spiel gibt es in deiner Version noch nicht. Lehne ab oder warte auf das nächste
          Update.
        </p>
      )}
      <div className="wg-row">
        {playable && (
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => onPlay(duel)}
            aria-label={`Spielen gegen ${challenger.name} um ${challengerStake.title}`}
          >
            <Icon name="duel" />
            Spielen
          </Button>
        )}
        <Button
          variant="ghost"
          busy={busy}
          onClick={() => void actions.decline(duel)}
          aria-label={`Ablehnen: Duell von ${challenger.name} um ${challengerStake.title}`}
        >
          Ablehnen
        </Button>
      </div>
    </li>
  );
}
