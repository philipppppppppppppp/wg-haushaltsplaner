/* Auswertung eines Monats mit 6-Monats-Balken (AK-F4-3b, 3c, 3d). */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { getExpenseStats } from '../../api/expenses';
import type { ExpenseStats } from '../../api/types';
import { Avatar, memberClass } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/States';
import { useOnDataChange } from '../../lib/changes';
import { monthName, shortMonthName } from '../../lib/format';
import { formatEuro } from '../../lib/money';
import { useMember } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { barValue } from './barValue';
import { categoryOf } from './categories';

/** Kurzform über den schmalen Säulen; die genauen Beträge stehen darunter und im aria-label. */
function columnLabel(cents: number): string {
  if (cents < 100_000) return String(Math.round(cents / 100));
  return `${(cents / 100_000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Tsd.`;
}

interface Selection {
  history: ExpenseStats['history'];
  selected: string;
  onSelect: (month: string) => void;
}

/**
 * Rollt nur die Auswahlzeile, bis der gewählte Knopf ganz zu sehen ist (#63).
 * `scrollIntoView` würde auch die Seite verschieben.
 */
function useShowPressed(selected: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    const pressed = row?.querySelector('[aria-pressed="true"]');
    if (!row || !pressed) return;
    const view = row.getBoundingClientRect();
    const button = pressed.getBoundingClientRect();
    // Am Rand bleibt so viel Luft, wie `scroll-padding` vorgibt.
    const style = getComputedStyle(row);
    const start = view.left + (parseFloat(style.scrollPaddingLeft) || 0);
    const end = view.right - (parseFloat(style.scrollPaddingRight) || 0);
    // Rechts überstehend: vorwärts. Links abgeschnitten: zurück.
    row.scrollLeft += Math.max(0, button.right - end) + Math.min(0, button.left - start);
  }, [selected]);
  return ref;
}

function MonthChips({ history, selected, onSelect }: Selection) {
  const row = useShowPressed(selected);
  return (
    <div className="wg-chips wg-chips--scroll" role="group" aria-label="Monat" ref={row}>
      {history.map(({ month }) => (
        <button
          key={month}
          type="button"
          className="wg-filter"
          aria-pressed={month === selected}
          onClick={() => onSelect(month)}
        >
          {shortMonthName(month)} {month.slice(2, 4)}
        </button>
      ))}
    </div>
  );
}

function History({ history, selected, onSelect }: Selection) {
  const max = Math.max(...history.map((entry) => entry.totalWithoutRentCents));
  const current = history.find((entry) => entry.month === selected);
  return (
    <Card>
      <h2>Letzte 6 Monate ohne Miete</h2>
      <div className="wg-months" role="group" aria-label="Monat wählen, Summen ohne Miete">
        {history.map(({ month, totalWithoutRentCents: cents }) => (
          <button
            key={month}
            type="button"
            className="wg-month"
            aria-pressed={month === selected}
            // Beginnt mit dem sichtbaren Text, damit Sprachsteuerung den Knopf findet.
            aria-label={`${columnLabel(cents)} ${shortMonthName(month)} – ${monthName(month)} ${month.slice(0, 4)}: ${formatEuro(cents)}`}
            onClick={() => onSelect(month)}
          >
            {/* Die Leerzeichen trennen Betrag und Monat auch für Vorleser und Prüfwerkzeuge. */}
            <span>{columnLabel(cents)}</span>{' '}
            <span className="wg-month__track">
              <span className="wg-month__fill" style={barValue(cents, max)} />
            </span>{' '}
            <span>{shortMonthName(month)}</span>
          </button>
        ))}
      </div>
      <p className="wg-meta">
        In Euro, auf ganze Beträge gerundet.
        {current && ` ${monthName(selected)} genau: ${formatEuro(current.totalWithoutRentCents)}.`}
      </p>
    </Card>
  );
}

function ByCategory({ entries }: { entries: ExpenseStats['byCategory'] }) {
  const max = Math.max(0, ...entries.map((entry) => entry.totalCents));
  return (
    <Card>
      <h2>Nach Kategorie</h2>
      <ul className="wg-bars">
        {entries.map(({ category, totalCents }) => (
          <li key={category} className="wg-bar">
            <div className="wg-bar__label">
              <span className="wg-bar__name">{categoryOf(category).label}</span>
              <b>{formatEuro(totalCents)}</b>
            </div>
            <div className="wg-bar__track" aria-hidden="true">
              <span className="wg-bar__fill" style={barValue(totalCents, max)} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ByPayer({ entries }: { entries: ExpenseStats['byPayer'] }) {
  const { user } = useMember();
  const max = Math.max(0, ...entries.map((entry) => entry.totalCents));
  return (
    <Card>
      <h2>Wer hat bezahlt?</h2>
      <ul className="wg-bars">
        {entries.map(({ person, totalCents }) => (
          <li key={person.id} className={`wg-bar ${memberClass(person)}`}>
            <div className="wg-bar__label">
              <span className="wg-bar__name">
                <Avatar person={person} size="small" />
                {person.id === user.id ? 'Du' : person.name}
              </span>
              <b>{formatEuro(totalCents)}</b>
            </div>
            <div className="wg-bar__track" aria-hidden="true">
              <span className="wg-bar__fill" style={barValue(totalCents, max)} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Totals({ stats }: { stats: ExpenseStats }) {
  return (
    <div className="wg-totals">
      <p className="wg-total wg-total--main">
        <b>{formatEuro(stats.totalCents)}</b>gesamt im {monthName(stats.month)}
      </p>
      <p className="wg-total">
        <b>{formatEuro(stats.myShareCents)}</b>dein Anteil
      </p>
      <p className="wg-total">
        <b>{formatEuro(stats.totalWithoutRentCents)}</b>ohne Miete
      </p>
    </div>
  );
}

const loadCurrent = () => getExpenseStats();

function useStats(month: string | undefined) {
  const custom = useCallback(() => getExpenseStats(month), [month]);
  const current = month === undefined;
  return useLoad(current ? loadCurrent : custom, current);
}

export function ExpenseOverview({ onCreate }: { onCreate: () => void }) {
  const [month, setMonth] = useState<string>();
  const { data, error, loading, reload, refresh } = useStats(month);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);

  if (loading) return <Skeleton />;
  const selection = data && {
    history: data.history,
    selected: month ?? data.month,
    onSelect: setMonth,
  };
  return (
    <>
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && selection && (
        <div className="wg-stack">
          <MonthChips {...selection} />
          <Totals stats={data} />
          {data.totalCents === 0 && (
            <EmptyState
              title={`Keine Ausgaben im ${monthName(data.month)}`}
              text="Erfasse eine Ausgabe, dann siehst du hier die Auswertung."
              action={<Button onClick={onCreate}>Ausgabe erfassen</Button>}
            />
          )}
          <div className="wg-columns">
            {data.totalCents > 0 && <ByCategory entries={data.byCategory} />}
            <History {...selection} />
            {data.totalCents > 0 && <ByPayer entries={data.byPayer} />}
          </div>
        </div>
      )}
    </>
  );
}
