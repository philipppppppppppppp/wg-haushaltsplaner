/* Seitenspalte „Aus der WG“. Weitere Karten kommen mit ihren Funktionen (AK-F1-2d). */
import { Link } from 'react-router';
import type { Overview } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Card } from '../../components/Card';
import { InviteCode } from '../../components/InviteCode';
import { relativeDay } from '../../lib/format';
import { formatEuro } from '../../lib/money';
import { useWg } from '../../lib/wg';

function InviteCard() {
  const { wg } = useWg();
  if (wg?.members.length !== 1) return null;
  return (
    <section className="wg-plain">
      <h2>Hol deine WG dazu</h2>
      <p className="wg-muted">Mit diesem Code treten deine Mitbewohner bei.</p>
      <InviteCode code={wg.inviteCode} />
    </section>
  );
}

function balanceHint(cents: number): { tone: string; text: string } {
  if (cents > 0) return { tone: 'wg-amount-big wg-pos', text: 'Du bekommst Geld von der WG.' };
  if (cents < 0) return { tone: 'wg-amount-big wg-neg', text: 'Du schuldest der WG Geld.' };
  return { tone: 'wg-amount-big', text: 'Alles ausgeglichen.' };
}

function BalanceCard({ cents }: { cents: number }) {
  const { tone, text } = balanceHint(cents);
  return (
    <Card tone="soft">
      <div className="wg-stack">
        <h2>Dein Saldo</h2>
        <p className={tone}>
          {cents > 0 && '+'}
          {formatEuro(cents)}
        </p>
        <p className="wg-muted wg-small">{text}</p>
        <Link className="wg-link" to="/kosten?ansicht=ausgleich">
          Wer schuldet wem?
        </Link>
      </div>
    </Card>
  );
}

const SHOWN_ITEMS = 6;

function ShoppingLines({ overview }: { overview: Overview }) {
  const count = overview.shoppingOpenCount;
  const items = overview.shoppingItems.slice(0, SHOWN_ITEMS);
  return (
    <section className="wg-plain">
      <div className="wg-section-head">
        <h2>Einkaufsliste</h2>
        <Link className="wg-link" to="/einkauf">
          {count} offen
        </Link>
      </div>
      {count === 0 ? (
        <p className="wg-muted">Nichts auf der Liste.</p>
      ) : (
        <ul className="wg-lines">
          {items.map((item) => (
            <li key={item.id}>{item.name}</li>
          ))}
          {count > items.length && <li>+{count - items.length}</li>}
        </ul>
      )}
    </section>
  );
}

export function Aside({ overview }: { overview: Overview }) {
  const { recentCompletions, today } = overview;
  return (
    <aside className="wg-dash__aside" aria-label="Aus der WG">
      <InviteCard />
      <BalanceCard cents={overview.balanceCents} />
      <ShoppingLines overview={overview} />
      <section className="wg-plain">
        <h2>Zuletzt erledigt</h2>
        {recentCompletions.length === 0 ? (
          <p className="wg-muted">Noch nichts erledigt.</p>
        ) : (
          <ul className="wg-lines">
            {recentCompletions.map((done) => (
              <li key={done.id}>
                <Avatar person={done.person} size="small" />
                <div className="wg-item__text">
                  <span>
                    <b>{done.person.name}</b>, {done.title}
                  </span>
                  <span className="wg-meta">{relativeDay(done.date, today)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
