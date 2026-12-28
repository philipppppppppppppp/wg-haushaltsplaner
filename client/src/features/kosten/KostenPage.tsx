/* „Kosten“: Ausgaben, Übersicht und Ausgleich (F4, F5). */
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { RequestError } from '../../api/client';
import { deleteExpense, getExpenseStats, restoreExpense } from '../../api/expenses';
import type { Expense } from '../../api/types';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { Segment } from '../../components/Segment';
import { useToast } from '../../components/toastContext';
import { dataChanged, useOnDataChange } from '../../lib/changes';
import { monthName } from '../../lib/format';
import { formatEuro } from '../../lib/money';
import { conflictMessage, undoWith } from '../../lib/useAction';
import { useKeepFocus } from '../../lib/useKeepFocus';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { ExpenseDialog } from './ExpenseDialog';
import { ExpenseList } from './ExpenseList';
import { ExpenseOverview } from './ExpenseOverview';
import { SettlementView } from './SettlementView';

const VIEWS = [
  { value: 'ausgaben', label: 'Ausgaben' },
  { value: 'uebersicht', label: 'Übersicht' },
  { value: 'ausgleich', label: 'Ausgleich' },
] as const;

type View = (typeof VIEWS)[number]['value'];

/** Die Ansicht steht in der Adresse, damit „Mein Plan“ direkt zum Ausgleich führen kann. */
function useView() {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find(({ value }) => value === params.get('ansicht'))?.value ?? 'ausgaben';
  const show = (next: View) => setParams({ ansicht: next }, { replace: true });
  return [view, show] as const;
}

const currentStats = () => getExpenseStats();

/** „Dezember bisher 120,00 € ausgegeben“ */
function useMonthSummary(): string | undefined {
  const { data, reload, refresh } = useLoad(currentStats);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  if (!data) return undefined;
  return `${monthName(data.month)} bisher ${formatEuro(data.totalCents)} ausgegeben`;
}

type Open = { kind: 'form'; expense?: Expense } | { kind: 'delete'; expense: Expense } | null;

function useRemove() {
  const showToast = useToast();
  return async (expense: Expense) => {
    try {
      await deleteExpense(expense.id);
      showToast({
        message: 'Ausgabe gelöscht.',
        undo: undoWith(() => restoreExpense(expense.id)),
      });
    } catch (error) {
      // Schon von jemand anderem gelöscht: erklären statt im Dialog festhängen.
      if (!(error instanceof RequestError && error.status === 404)) throw error;
      showToast({ message: conflictMessage(error) });
    } finally {
      dataChanged();
    }
  };
}

export default function KostenPage() {
  const [view, show] = useView();
  const summary = useMonthSummary();
  const [open, setOpen] = useState<Open>(null);
  const remove = useRemove();
  const close = () => setOpen(null);
  const create = () => setOpen({ kind: 'form' });
  useKeepFocus();

  return (
    <>
      <PageHeader
        title="Kosten"
        text={summary}
        actions={
          <Button onClick={create}>
            <Icon name="plus" />
            Ausgabe
          </Button>
        }
      />
      <Segment label="Ansicht" options={VIEWS} value={view} onChange={show} />
      {view === 'ausgaben' && (
        <ExpenseList onCreate={create} onEdit={(expense) => setOpen({ kind: 'form', expense })} />
      )}
      {view === 'uebersicht' && <ExpenseOverview onCreate={create} />}
      {view === 'ausgleich' && <SettlementView />}
      {open?.kind === 'form' && (
        <ExpenseDialog
          expense={open.expense}
          onClose={close}
          onDelete={(expense) => setOpen({ kind: 'delete', expense })}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDialog
          title="Ausgabe löschen?"
          text={`„${open.expense.title}“ über ${formatEuro(open.expense.amountCents)} wird für alle gelöscht, auch aus den Salden.`}
          confirmLabel="Löschen"
          onConfirm={() => remove(open.expense)}
          onClose={close}
        />
      )}
    </>
  );
}
