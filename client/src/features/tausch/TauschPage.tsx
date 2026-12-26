/* „Tausch“: anbieten, beantworten, Verlauf (US-F2-1, US-F2-2). */
import { useState, type ReactNode } from 'react';
import { listSwaps } from '../../api/swaps';
import { listTasks } from '../../api/tasks';
import type { SwapList } from '../../api/types';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { ErrorState, Skeleton } from '../../components/States';
import { SwapDialog } from '../../components/swap/SwapDialog';
import { SwapRequest } from '../../components/swap/SwapRequest';
import { useOnDataChange } from '../../lib/changes';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useSwapActions } from '../../lib/useSwapActions';
import { History, Outgoing } from './OfferLists';

/** Die Tauschliste nennt kein „heute“; das kommt mit der Aufgabenliste vom Server. */
async function loadOffers() {
  const [swaps, tasks] = await Promise.all([listSwaps(), listTasks()]);
  return { swaps, today: tasks.today };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="wg-section">
      <div className="wg-section-head">
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Offers({ swaps, today }: { swaps: SwapList; today: string }) {
  const actions = useSwapActions();
  return (
    <>
      <Section title="Für dich">
        {swaps.incoming.length === 0 ? (
          <p className="wg-muted">Gerade keine Angebote für dich.</p>
        ) : (
          <ul className="wg-list">
            {swaps.incoming.map((swap) => (
              <SwapRequest key={swap.id} swap={swap} actions={actions} />
            ))}
          </ul>
        )}
      </Section>
      <Section title="Von dir">
        <Outgoing swaps={swaps.outgoing} today={today} actions={actions} />
      </Section>
      <Section title="Verlauf">
        <History swaps={swaps.history} today={today} />
      </Section>
    </>
  );
}

export default function TauschPage() {
  const { data, error, loading, reload, refresh } = useLoad(loadOffers);
  useRefreshOnReturn(refresh);
  const [offering, setOffering] = useState(false);
  useOnDataChange(reload);

  return (
    <>
      <PageHeader
        title="Tausch"
        backToMore
        text="Biete eine deiner Aufgaben an, auf Wunsch gegen eine andere. Erst wenn die andere Person annimmt, ändert sich der Plan."
        actions={
          <Button onClick={() => setOffering(true)}>
            <Icon name="swap" />
            Tausch anbieten
          </Button>
        }
      />
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && <Offers swaps={data.swaps} today={data.today} />}
      {offering && <SwapDialog onClose={() => setOffering(false)} />}
    </>
  );
}
