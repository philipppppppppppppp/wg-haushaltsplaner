/* „Du wartest auf“ und Verlauf (AK-F3-1e, 3a). */
import type { Duel, FinishedDuel, UnresolvedDuel } from '../../api/types';
import { Avatar, AvatarPair } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { findGame } from '../../components/duel/games/registry';
import { nameFor, summary } from '../../components/duel/outcome';
import { localDate, relativeDay } from '../../lib/format';
import { useMember } from '../../lib/session';
import type { useDuelActions } from '../../lib/useDuelActions';

const ENDED = {
  open: 'Offen',
  declined: 'Abgelehnt',
  withdrawn: 'Zurückgezogen',
  expired: 'Verfallen',
};

interface OutgoingProps {
  duels: UnresolvedDuel[];
  today: string;
  actions: ReturnType<typeof useDuelActions>;
}

export function Outgoing({ duels, today, actions }: OutgoingProps) {
  if (duels.length === 0) {
    return <p className="wg-muted">Keine offenen Herausforderungen von dir.</p>;
  }
  return (
    <ul className="wg-list">
      {duels.map((duel) => (
        <li key={duel.id} className="wg-item">
          <Avatar person={duel.opponent} />
          <div className="wg-item__text">
            <span className="wg-item__title">
              {duel.opponent.name}
              {duel.game !== 'ssp' && `, ${findGame(duel.game)?.name ?? duel.game}`}
            </span>
            <span className="wg-meta">
              Dein Einsatz: „{duel.challengerStake.title}“,{' '}
              {relativeDay(localDate(duel.createdAt), today)}
            </span>
          </div>
          <Button
            small
            variant="ghost"
            busy={actions.isBusy(duel)}
            onClick={() => void actions.withdraw(duel)}
            aria-label={`Zurückziehen: Duell gegen ${duel.opponent.name} um ${duel.challengerStake.title}`}
          >
            Zurückziehen
          </Button>
        </li>
      ))}
    </ul>
  );
}

interface HistoryProps {
  duels: Duel[];
  today: string;
  onShow: (duel: FinishedDuel) => void;
}

/** Bei Minispielen gehört der Name dazu; „2:1“ erklärt sich selbst. */
function outcomeLine(duel: FinishedDuel, userId: number): string {
  const line = summary(duel, userId);
  return duel.game === 'ssp' ? line : `${findGame(duel.game)?.name ?? duel.game}: ${line}`;
}

function HistoryRow({ duel, today, onShow }: Omit<HistoryProps, 'duels'> & { duel: Duel }) {
  const { user } = useMember();
  const { challenger, opponent } = duel;
  const pairing = `${nameFor(challenger, user.id)} gegen ${opponent.id === user.id ? 'dich' : opponent.name}`;
  const result = duel.status === 'finished' ? outcomeLine(duel, user.id) : ENDED[duel.status];
  const when = relativeDay(localDate(duel.resolvedAt ?? duel.createdAt), today);
  return (
    <li className="wg-item wg-history">
      <AvatarPair first={challenger} second={opponent} />
      <div className="wg-item__text">
        <span className="wg-item__title">{pairing}</span>
        <span className="wg-meta">
          {result}, {when}
        </span>
      </div>
      {duel.status === 'finished' && (
        <Button
          small
          variant="ghost"
          onClick={() => onShow(duel)}
          aria-label={`Ansehen: ${pairing}, ${result}, ${when}`}
        >
          Ansehen
        </Button>
      )}
    </li>
  );
}

export function History({ duels, today, onShow }: HistoryProps) {
  if (duels.length === 0) return <p className="wg-muted">Noch keine Duelle.</p>;
  return (
    <ul className="wg-list">
      {duels.map((duel) => (
        <HistoryRow key={duel.id} duel={duel} today={today} onShow={onShow} />
      ))}
    </ul>
  );
}
