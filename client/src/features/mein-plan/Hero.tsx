import type { Overview } from '../../api/types';
import { House } from '../../components/House';
import { formatLongDate } from '../../lib/format';
import { useWg } from '../../lib/wg';
import { headline } from './plan';

export function Hero({ overview, name }: { overview: Overview; name: string }) {
  const { wg } = useWg();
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
        <h1>{headline(overview)}</h1>
      </div>
      <ul className="wg-stats">
        {stats.map(([label, value]) => (
          <li key={label} className="wg-stat">
            <b>{value}</b>
            {label}
          </li>
        ))}
      </ul>
      <House className="wg-hero__art" people={wg?.members} />
    </section>
  );
}
