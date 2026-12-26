/* Offenes Tauschangebot an mich (AK-F2-2a, 2b). */
import type { SwapOffer } from '../../api/types';
import { useMember } from '../../lib/session';
import type { useSwapActions } from '../../lib/useSwapActions';
import { useWg } from '../../lib/wg';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { Icon } from '../Icons';

/** Warum „Annehmen“ gerade scheitern wird (R4). */
function useAwayHint({ from, counterTask }: SwapOffer): string | null {
  const { user } = useMember();
  const { wg } = useWg();
  const isAway = (id: number) => wg?.members.some((member) => member.id === id && member.away);
  if (isAway(user.id)) return 'Du bist gerade weg. Annehmen geht erst, wenn du wieder da bist.';
  if (counterTask && isAway(from.id)) {
    return `${from.name} ist gerade weg und kann deine Aufgabe jetzt nicht übernehmen.`;
  }
  return null;
}

interface Props {
  swap: SwapOffer;
  actions: ReturnType<typeof useSwapActions>;
}

export function SwapRequest({ swap, actions }: Props) {
  const hint = useAwayHint(swap);
  const busy = actions.isBusy(swap);
  const { from, task, counterTask } = swap;
  return (
    <li className="wg-request">
      <div className="wg-request__body">
        <Avatar person={from} />
        <p>
          <Chip tone="primary">
            <Icon name="swap" />
            Tausch
          </Chip>
          <br />
          <b>{from.name}</b> bietet dir „{task.title}“ an
          {counterTask && ` und möchte dafür „${counterTask.title}“`}.
        </p>
      </div>
      {hint && <p className="wg-meta">{hint}</p>}
      <div className="wg-row">
        <Button
          busy={busy}
          onClick={() => void actions.accept(swap)}
          aria-label={`Angebot von ${from.name} zu ${task.title} annehmen`}
        >
          Annehmen
        </Button>
        <Button
          variant="ghost"
          busy={busy}
          onClick={() => void actions.decline(swap)}
          aria-label={`Angebot von ${from.name} zu ${task.title} ablehnen`}
        >
          Ablehnen
        </Button>
      </div>
    </li>
  );
}
