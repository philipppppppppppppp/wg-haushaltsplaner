/* „Mein Plan“, die Startseite (US-F1-2, US-F1-3). */
import { useEffect, useState } from 'react';
import { getOverview } from '../../api/overview';
import type { Id, Overview } from '../../api/types';
import { Chip } from '../../components/Chip';
import { DuelRequest } from '../../components/duel/DuelRequest';
import { useDuelDialogs } from '../../components/duel/useDuelDialogs';
import { ErrorState, Skeleton } from '../../components/States';
import { SwapDialog } from '../../components/swap/SwapDialog';
import { SwapRequest } from '../../components/swap/SwapRequest';
import { TaskDialog } from '../../components/task/TaskDialog';
import { useOnDataChange } from '../../lib/changes';
import { setRequestCounts } from '../../lib/counts';
import { useMember } from '../../lib/session';
import { useDuelActions } from '../../lib/useDuelActions';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useSwapActions } from '../../lib/useSwapActions';
import { useWg } from '../../lib/wg';
import { Aside } from './Aside';
import { Hero } from './Hero';
import { MyTasks } from './MyTasks';

type DuelDialogs = ReturnType<typeof useDuelDialogs>;

function Requests({ overview, duels }: { overview: Overview; duels: DuelDialogs }) {
  const actions = useSwapActions();
  const duelActions = useDuelActions();
  const { incomingSwaps: swaps, incomingDuels } = overview;
  const count = swaps.length + incomingDuels.length;
  if (count === 0) return null;
  return (
    <section className="wg-section">
      <div className="wg-section-head">
        <h2>Offene Anfragen</h2>
        <Chip tone="accent">{count}</Chip>
      </div>
      <ul className="wg-list">
        {swaps.map((swap) => (
          <SwapRequest key={swap.id} swap={swap} actions={actions} />
        ))}
        {incomingDuels.map((duel) => (
          <DuelRequest key={duel.id} duel={duel} actions={duelActions} onPlay={duels.play} />
        ))}
      </ul>
    </section>
  );
}

type Open = { kind: 'swap'; taskId: Id } | { kind: 'create' } | null;

export default function MeinPlanPage() {
  const { user } = useMember();
  const { reload: reloadWg } = useWg();
  const { data, error, stale, loading, reload, refresh } = useLoad(getOverview, true);
  useRefreshOnReturn(refresh);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  useOnDataChange(reload);
  const duels = useDuelDialogs();

  useEffect(() => {
    // Beim gemerkten Stand sind die Zähler in der Navigation womöglich neuer.
    if (data && !stale) setRequestCounts(data.counts);
  }, [data, stale]);

  function retry() {
    reload();
    reloadWg();
  }

  if (loading) return <Skeleton />;
  return (
    <>
      {!data && <h1 className="wg-sr-only">Mein Plan</h1>}
      {error !== null && <ErrorState error={error} onRetry={retry} />}
      {data && (
        <div className="wg-dash">
          <div>
            <Hero overview={data} name={user.name} />
            <Requests overview={data} duels={duels} />
            <MyTasks
              overview={data}
              onSwap={(taskId) => setOpen({ kind: 'swap', taskId })}
              onCreate={() => setOpen({ kind: 'create' })}
              onDuel={duels.challenge}
            />
          </div>
          <Aside overview={data} />
        </div>
      )}
      {data && open?.kind === 'create' && <TaskDialog today={data.today} onClose={close} />}
      {open?.kind === 'swap' && <SwapDialog taskId={open.taskId} onClose={close} />}
      {duels.dialog}
    </>
  );
}
