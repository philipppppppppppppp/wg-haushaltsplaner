/* „Von dir“ und Verlauf (AK-F2-2b, 2f). */
import type { SwapOffer, SwapStatus } from '../../api/types';
import { Avatar, AvatarPair } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { localDate, relativeDay } from '../../lib/format';
import { useMember } from '../../lib/session';
import type { useSwapActions } from '../../lib/useSwapActions';

const STATUS: Record<SwapStatus, string> = {
  open: 'Offen',
  accepted: 'Angenommen',
  declined: 'Abgelehnt',
  withdrawn: 'Zurückgezogen',
  expired: 'Verfallen',
};

interface OutgoingProps {
  swaps: SwapOffer[];
  today: string;
  actions: ReturnType<typeof useSwapActions>;
}

export function Outgoing({ swaps, today, actions }: OutgoingProps) {
  if (swaps.length === 0) return <p className="wg-muted">Du hast nichts angeboten.</p>;
  return (
    <ul className="wg-list">
      {swaps.map((swap) => (
        <li key={swap.id} className="wg-item">
          <Avatar person={swap.to} />
          <div className="wg-item__text">
            <span className="wg-item__title">
              an {swap.to.name}: „{swap.task.title}“
            </span>
            <span className="wg-meta">
              {swap.counterTask ? `gegen „${swap.counterTask.title}“` : 'ohne Gegenleistung'} ·{' '}
              {relativeDay(localDate(swap.createdAt), today)}
            </span>
          </div>
          <Button
            small
            variant="ghost"
            busy={actions.isBusy(swap)}
            onClick={() => void actions.withdraw(swap)}
            aria-label={`Angebot an ${swap.to.name} zu ${swap.task.title} zurückziehen`}
          >
            Zurückziehen
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function History({ swaps, today }: { swaps: SwapOffer[]; today: string }) {
  const { user } = useMember();
  if (swaps.length === 0) return <p className="wg-muted">Noch keine Tauschgeschäfte.</p>;
  return (
    <ul className="wg-list">
      {swaps.map((swap) => (
        <li key={swap.id} className="wg-item">
          <AvatarPair first={swap.from} second={swap.to} />
          <div className="wg-item__text">
            <span className="wg-item__title">
              {swap.from.id === user.id ? 'Du' : swap.from.name} an{' '}
              {swap.to.id === user.id ? 'dich' : swap.to.name}: „{swap.task.title}“
            </span>
            <span className="wg-meta">
              {STATUS[swap.status]} ·{' '}
              {relativeDay(localDate(swap.resolvedAt ?? swap.createdAt), today)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
