/* Offene Herausforderung an mich (AK-F3-2a, 2d, 2f). Züge gibt es hier keine (AK-F3-1d). */
import type { UnresolvedDuel } from '../../api/types';
import { useMember } from '../../lib/session';
import type { useDuelActions } from '../../lib/useDuelActions';
import { useWg } from '../../lib/wg';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { Icon } from '../Icons';
import { findInCatalog } from './games/catalog';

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
  // Ein Spiel, das diese App noch nicht kennt, lässt sich nur ablehnen.
  const entry = findInCatalog(game);
  return (
    <li className="wg-request wg-request--duel">
      <div className="wg-request__body">
        <Avatar person={challenger} />
        <p>
          {/* „Schere, Stein, Papier“ hat kein Foto an der Anfrage. */}
          {entry && game !== 'ssp' && (
            <img
              className="wg-photo wg-request__photo"
              src={entry.photo}
              alt=""
              width="720"
              height="540"
              loading="lazy"
              decoding="async"
            />
          )}
          <Chip tone="accent">
            <Icon name="duel" />
            Duell
          </Chip>
          <br />
          <b>{challenger.name}</b> fordert dich heraus{entry && `: ${entry.name}`}. Einsatz:{' '}
          „{challengerStake.title}“. Wer gewinnt, gibt den eigenen Einsatz an die andere Person ab.
        </p>
      </div>
      {hint && <p className="wg-meta">{hint}</p>}
      {!entry && (
        <p className="wg-meta">
          Dieses Spiel gibt es in deiner Version noch nicht. Lehne ab oder warte auf das nächste
          Update.
        </p>
      )}
      <div className="wg-row">
        {entry && (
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
