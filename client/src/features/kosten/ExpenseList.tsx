/* Ausgaben je Monat mit Filter (AK-F4-3a, 3d). */
import { useCallback, useState } from 'react';
import { listExpenses } from '../../api/expenses';
import type { Category, Expense, ExpenseMonth, ExpensePage } from '../../api/types';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/States';
import { useOnDataChange } from '../../lib/changes';
import { formatShortDate, monthName } from '../../lib/format';
import { formatEuro } from '../../lib/money';
import { useMember } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useWg } from '../../lib/wg';
import { CATEGORIES, categoryOf } from './categories';

/** Zuerst die 2 neuesten Monate; mit `all` seitenweise bis zum ältesten. */
async function loadExpenses(category: Category | null, all: boolean): Promise<ExpensePage> {
  const filter = category ? { category } : {};
  const page = await listExpenses(filter);
  if (!all) return page;
  const months = [...page.months];
  let before = page.nextBefore;
  while (before) {
    const older = await listExpenses({ ...filter, months: 24, before });
    months.push(...older.months);
    // Jede Seite muss weiter zurückreichen, sonst wäre die Schleife endlos.
    before = older.nextBefore && older.nextBefore < before ? older.nextBefore : null;
  }
  return { months, olderMonths: 0, nextBefore: null };
}

/** „für alle“, sonst die Namen. */
function useParticipants() {
  const { user } = useMember();
  const { wg } = useWg();
  return (expense: Expense) => {
    const ids = new Set(expense.shares.map((share) => share.person.id));
    const members = wg?.members ?? [];
    const everyone = ids.size === members.length && members.every((member) => ids.has(member.id));
    if (everyone) return 'für alle';
    const names = expense.shares.map(({ person }) => (person.id === user.id ? 'dich' : person.name));
    return `für ${names.join(', ')}`;
  };
}

/** Großer Tag am linken Rand; vorgelesen wird das Datum aus der Meta-Zeile. */
function DayMark({ date }: { date: string }) {
  // „So., 20.12.“ enthält beides.
  const [weekday, day] = formatShortDate(date).split(' ');
  return (
    <span className="wg-day-mark" aria-hidden="true">
      <b>{Number(day?.slice(0, 2))}</b>
      {weekday?.replace(',', '')}
    </span>
  );
}

function Row({ expense, onEdit }: { expense: Expense; onEdit: (expense: Expense) => void }) {
  const { user } = useMember();
  const participants = useParticipants();
  const category = categoryOf(expense.category);
  const payer = expense.payer.id === user.id ? 'dir' : expense.payer.name;
  const mine = expense.myShareCents;
  return (
    <li>
      <button type="button" className="wg-rowbtn" onClick={() => onEdit(expense)}>
        <DayMark date={expense.date} />
        <span className="wg-rowbtn__text">
          <b>{expense.title}</b>
          <span className="wg-meta">
            <span className="wg-sr-only">{formatShortDate(expense.date)}, </span>
            {category.label}, von {payer}, {participants(expense)}
          </span>
        </span>
        <span className="wg-rowbtn__amount">
          <b>{formatEuro(expense.amountCents)}</b>
          <span className="wg-meta">
            {mine === null ? 'ohne dich' : `dein Teil ${formatEuro(mine)}`}
          </span>
        </span>
      </button>
    </li>
  );
}

function Month({ month, onEdit }: { month: ExpenseMonth; onEdit: (expense: Expense) => void }) {
  return (
    <section className="wg-section">
      <div className="wg-section-head">
        <h2>
          {monthName(month.month)} {month.month.slice(0, 4)}
        </h2>
        <b className="wg-ledger__sum">{formatEuro(month.totalCents)}</b>
      </div>
      <ul className="wg-list wg-ledger">
        {month.expenses.map((expense) => (
          <Row key={expense.id} expense={expense} onEdit={onEdit} />
        ))}
      </ul>
    </section>
  );
}

interface Actions {
  onEdit: (expense: Expense) => void;
  onCreate: () => void;
}

/** Die erste Ansicht. Als feste Funktion, damit ihr Stand gemerkt werden kann. */
const loadRecent = () => loadExpenses(null, false);

function Empty({ filtered, onCreate }: { filtered: boolean; onCreate: () => void }) {
  return (
    <EmptyState
      title="Keine Ausgaben"
      text={
        filtered
          ? 'In dieser Kategorie gibt es noch nichts. Wähle „Alle“ oder erfasse eine Ausgabe.'
          : 'Erfasse die erste Ausgabe, dann siehst du hier, wer was bezahlt hat.'
      }
      action={<Button onClick={onCreate}>Ausgabe erfassen</Button>}
    />
  );
}

function useExpenses(category: Category | null, all: boolean) {
  const custom = useCallback(() => loadExpenses(category, all), [category, all]);
  const first = category === null && !all;
  return useLoad(first ? loadRecent : custom, first);
}

function Months({ category, onEdit, onCreate }: Actions & { category: Category | null }) {
  const [all, setAll] = useState(false);
  const { data, error, loading, reload, refresh } = useExpenses(category, all);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);

  return (
    <>
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data?.months.length === 0 && <Empty filtered={category !== null} onCreate={onCreate} />}
      {data?.months.map((month) => <Month key={month.month} month={month} onEdit={onEdit} />)}
      {data && data.olderMonths > 0 && (
        <div className="wg-row wg-row--center wg-section">
          <Button variant="ghost" busy={all && error === null} onClick={() => setAll(true)}>
            Ältere Monate anzeigen ({data.olderMonths})
          </Button>
        </div>
      )}
    </>
  );
}

const FILTERS: readonly { id: Category | null; label: string }[] = [
  { id: null, label: 'Alle' },
  ...CATEGORIES,
];

export function ExpenseList(props: Actions) {
  const [category, setCategory] = useState<Category | null>(null);
  return (
    <>
      <div className="wg-chips wg-chips--scroll" role="group" aria-label="Kategorie">
        {FILTERS.map((filter) => (
          <button
            key={filter.id ?? 'all'}
            type="button"
            className="wg-filter"
            aria-pressed={category === filter.id}
            onClick={() => setCategory(filter.id)}
          >
            {filter.label}
          </button>
        ))}
      </div>
      {/* Ein neuer Filter beginnt wieder bei den neuesten Monaten. */}
      <Months key={category ?? 'all'} category={category} {...props} />
    </>
  );
}
