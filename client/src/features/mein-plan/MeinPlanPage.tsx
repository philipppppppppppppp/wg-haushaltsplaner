/* „Mein Plan“, die Startseite (US-F1-2, US-F1-3). */
import { useEffect, useState } from 'react';
import { getOverview } from '../../api/overview';
import type { Id, Overview } from '../../api/types';
import { Chip } from '../../components/Chip';
import { ErrorState, Skeleton } from '../../components/States';
import { SwapDialog } from '../../components/swap/SwapDialog';
import { SwapRequest } from '../../components/swap/SwapRequest';
import { TaskDialog } from '../../components/task/TaskDialog';
import { useOnDataChange } from '../../lib/changes';
import { setRequestCounts } from '../../lib/counts';
import { useMember } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useSwapActions } from '../../lib/useSwapActions';
import { useWg } from '../../lib/wg';
import { Aside } from './Aside';
import { Hero } from './Hero';
import { MyTasks } from './MyTasks';

function Requests({ swaps }: { swaps: Overview['incomingSwaps'] }) {
  const actions = useSwapActions();
  if (swaps.length === 0) return null;
  return (
    <section className="wg-section">
      <div className="wg-section-head">
        <h2>Offene Anfragen</h2>
        <Chip tone="accent">{swaps.length}</Chip>
      </div>
      <ul className="wg-list">
        {swaps.map((swap) => (
          <SwapRequest key={swap.id} swap={swap} actions={actions} />
        ))}
      </ul>
    </section>
  );
}

type Open = { kind: 'swap'; taskId: Id } | { kind: 'create' } | null;

export default function MeinPlanPage() {
  const { user } = useMember();
  const { reload: reloadWg } = useWg();
  const { data, error, loading, reload, refresh } = useLoad(getOverview);
  useRefreshOnReturn(refresh);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  useOnDataChange(reload);

  useEffect(() => {
    if (data) setRequestCounts(data.counts);
  }, [data]);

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
            <Requests swaps={data.incomingSwaps} />
            <MyTasks
              overview={data}
              onSwap={(taskId) => setOpen({ kind: 'swap', taskId })}
              onCreate={() => setOpen({ kind: 'create' })}
            />
          </div>
          <Aside overview={data} />
        </div>
      )}
      {data && open?.kind === 'create' && <TaskDialog today={data.today} onClose={close} />}
      {open?.kind === 'swap' && <SwapDialog taskId={open.taskId} onClose={close} />}
    </>
  );
}
