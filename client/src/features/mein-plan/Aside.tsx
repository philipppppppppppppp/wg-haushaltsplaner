/* Seitenspalte „Aus der WG“. Weitere Karten kommen mit ihren Funktionen (AK-F1-2d). */
import type { Overview } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Card } from '../../components/Card';
import { InviteCode } from '../../components/InviteCode';
import { relativeDay } from '../../lib/format';
import { useWg } from '../../lib/wg';

function InviteCard() {
  const { wg } = useWg();
  if (wg?.members.length !== 1) return null;
  return (
    <Card>
      <div className="wg-stack">
        <h2>Hol deine WG dazu</h2>
        <p className="wg-muted">Mit diesem Code treten deine Mitbewohner bei.</p>
        <InviteCode code={wg.inviteCode} />
      </div>
    </Card>
  );
}

export function Aside({ overview }: { overview: Overview }) {
  const { recentCompletions, today } = overview;
  return (
    <aside className="wg-dash__aside" aria-label="Aus der WG">
      <InviteCard />
      <Card>
        <div className="wg-stack">
          <h2>Zuletzt erledigt</h2>
          {recentCompletions.length === 0 ? (
            <p className="wg-muted">Noch nichts erledigt.</p>
          ) : (
            <ul className="wg-mini">
              {recentCompletions.map((done) => (
                <li key={done.id}>
                  <Avatar person={done.person} size="small" />
                  <div className="wg-item__text">
                    <span>
                      <b>{done.person.name}</b> · {done.title}
                    </span>
                    <span className="wg-meta">{relativeDay(done.date, today)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </aside>
  );
}
