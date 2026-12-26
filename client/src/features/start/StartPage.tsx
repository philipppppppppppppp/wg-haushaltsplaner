/* Einfache Startseite; #12 ersetzt sie durch „Mein Plan“ (Eintrag in app/areas.ts). */
import { useEffect } from 'react';
import { getOverview } from '../../api/overview';
import type { Overview } from '../../api/types';
import { Card } from '../../components/Card';
import { House } from '../../components/House';
import { InviteCode } from '../../components/InviteCode';
import { ErrorState, Skeleton } from '../../components/States';
import { setRequestCounts } from '../../lib/counts';
import { formatLongDate } from '../../lib/format';
import { useMember } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { useWg } from '../../lib/wg';

function headline({ open, overdue }: Overview['stats']): string {
  if (overdue > 0) return overdue === 1 ? 'Eine Aufgabe ist überfällig' : `${overdue} Aufgaben sind überfällig`;
  if (open === 0) return 'Gerade ist nichts für dich offen';
  return open === 1 ? 'Eine Aufgabe ist offen' : `${open} Aufgaben sind offen`;
}

function Hero({ overview, name }: { overview: Overview; name: string }) {
  const stats: [string, number][] = [
    ['offen', overview.stats.open],
    ['überfällig', overview.stats.overdue],
    ['in 7 Tagen erledigt', overview.stats.doneLast7Days],
  ];
  return (
    <section className="wg-hero">
      <div>
        <p className="wg-hero__greeting">
          Hallo {name} · {formatLongDate(overview.today)}
        </p>
        <h1>{headline(overview.stats)}</h1>
      </div>
      <ul className="wg-stats">
        {stats.map(([label, value]) => (
          <li key={label} className="wg-stat">
            <b>{value}</b>
            {label}
          </li>
        ))}
      </ul>
      <House className="wg-hero__art" />
    </section>
  );
}

export default function StartPage() {
  const { user } = useMember();
  const { wg, reload: reloadWg } = useWg();
  const { data, error, loading, reload } = useLoad(getOverview);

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
      {data ? <Hero overview={data} name={user.name} /> : <h1 className="wg-sr-only">Mein Plan</h1>}
      {error !== null && <ErrorState error={error} onRetry={retry} />}
      {wg && (
        <section className="wg-section">
          <Card>
            <div className="wg-stack">
              <h2>Hol deine WG dazu</h2>
              <p className="wg-muted">
                Mit diesem Code treten deine Mitbewohner bei.
              </p>
              <InviteCode code={wg.inviteCode} />
            </div>
          </Card>
        </section>
      )}
    </>
  );
}
