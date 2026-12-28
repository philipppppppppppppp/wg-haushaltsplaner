import type { Overview } from '../../api/types';
import { Avatar } from '../../components/Avatar';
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
      <div className="wg-hero__text">
        <h1>{headline(overview)}</h1>
        <p className="wg-hero__greeting">
          Hallo {name}, heute ist {formatLongDate(overview.today)}.
        </p>
        <ul className="wg-stats">
          {stats.map(([label, value]) => (
            <li key={label} className="wg-stat">
              <b>{value}</b>
              {label}
            </li>
          ))}
        </ul>
      </div>
      {/* Zierde: wer in der WG wohnt und wer gerade weg ist. */}
      {wg && (
        <div className="wg-hero__people" aria-hidden="true">
          {wg.members.map((member) => (
            <Avatar key={member.id} person={member} away={member.away} />
          ))}
        </div>
      )}
    </section>
  );
}
