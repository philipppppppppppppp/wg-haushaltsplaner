/* Ausgabe erfassen und bearbeiten (US-F4-1). */
import { useId } from 'react';
import { RequestError } from '../../api/client';
import { createExpense, updateExpense } from '../../api/expenses';
import type { Expense, ExpenseInput, Member } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { ChoiceField } from '../../components/ChoiceField';
import { Dialog } from '../../components/Dialog';
import { Field, FormAlert } from '../../components/Field';
import { Skeleton } from '../../components/States';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { localDate } from '../../lib/format';
import { amountInput, formatEuro } from '../../lib/money';
import { useMember } from '../../lib/session';
import { staleErrors } from '../../lib/useHeldChoice';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';
import { useRefreshWgOnOpen, useWg } from '../../lib/wg';
import { CATEGORIES, categoryOf } from './categories';
import { rememberPayer } from './lastPayer';
import {
  toExpenseInput,
  useParticipantChoice,
  usePayerChoice,
  validateExpense,
  type ExpenseValues,
  type ParticipantChoice,
} from './useExpenseForm';

function CategoryPicker({ expense }: { expense?: Expense }) {
  return (
    <fieldset className="wg-fieldset">
      <legend>Kategorie</legend>
      <div className="wg-pickset">
        {CATEGORIES.map((category) => (
          <label key={category.id} className="wg-pick">
            <input
              type="radio"
              name="category"
              value={category.id}
              defaultChecked={category.id === (expense?.category ?? 'groceries')}
            />
            <span>
              <span className={`wg-dot ${category.tone}`} />
              {category.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ParticipantPicker({ choice, error }: { choice: ParticipantChoice; error?: string }) {
  const { user } = useMember();
  const errorId = useId();
  return (
    <fieldset className="wg-fieldset" aria-describedby={error ? errorId : undefined}>
      <legend>Aufgeteilt auf</legend>
      <div className="wg-pickset">
        {choice.people.map((person, index) => (
          <label key={person.id} className="wg-pick">
            <input
              type="checkbox"
              checked={choice.selected.has(person.id)}
              aria-invalid={error && index === 0 ? true : undefined}
              onChange={() => choice.toggle(person.id)}
            />
            <span>
              <Avatar person={person} size="small" />
              {person.id === user.id ? 'Ich' : person.name}
              {choice.gone.has(person.id) && ' (nicht mehr verfügbar)'}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p className="wg-field-error" id={errorId}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Anteile, wie der Server sie nach R7 berechnet hat (AK-F4-1d). */
function Shares({ expense }: { expense: Expense }) {
  const { user } = useMember();
  return (
    <div className="wg-stack">
      <h3>Gespeicherte Anteile</h3>
      <ul className="wg-mini" aria-label="Gespeicherte Anteile">
        {expense.shares.map(({ person, amountCents }) => (
          <li key={person.id}>
            <Avatar person={person} size="small" />
            <span className="wg-grow">{person.id === user.id ? 'Du' : person.name}</span>
            <b>{formatEuro(amountCents)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Speichert und liefert die Meldung dazu. */
function useSave(expense: Expense | undefined, wgId: number) {
  return async (input: ExpenseInput): Promise<string> => {
    if (!expense) {
      const created = await createExpense(input);
      rememberPayer(wgId, input.payerId);
      return `${formatEuro(created.amountCents)} für „${created.title}“ erfasst.`;
    }
    try {
      await updateExpense(expense.id, input);
      return 'Ausgabe gespeichert.';
    } catch (error) {
      if (!(error instanceof RequestError && error.status === 404)) throw error;
      return 'Nicht gespeichert: Diese Ausgabe gibt es nicht mehr. Die Ansicht wurde neu geladen.';
    }
  };
}

/** Ohne eigenen Zweck trägt die Ausgabe den Kategorienamen und folgt ihm beim Wechsel (AK-F4-1c). */
function ownTitle(expense: Expense): string {
  return expense.title === categoryOf(expense.category).label ? '' : expense.title;
}

function TextFields({ expense, errors }: { expense?: Expense; errors: FieldErrors }) {
  return (
    <div className="wg-fields">
      <Field
        label="Betrag in €"
        name="amountCents"
        inputMode="decimal"
        autoComplete="off"
        maxLength={20}
        placeholder="0,00"
        defaultValue={expense && amountInput(expense.amountCents)}
        error={errors.amountCents}
        data-autofocus
      />
      <Field
        label="Wofür?"
        name="title"
        maxLength={60}
        placeholder="z. B. Wocheneinkauf"
        hint="Leer: Name der Kategorie"
        defaultValue={expense && ownTitle(expense)}
        error={errors.title}
      />
    </div>
  );
}

interface FormProps {
  expense?: Expense;
  members: Member[];
  wgId: number;
  onClose: () => void;
  onDelete: (expense: Expense) => void;
}

function ExpenseForm({ expense, members, wgId, onClose, onDelete }: FormProps) {
  const payer = usePayerChoice(expense, members, wgId);
  const participants = useParticipantChoice(expense, members);
  const save = useSave(expense, wgId);
  const showToast = useToast();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<ExpenseValues>({
    validate: (values) => ({
      ...validateExpense(values, participants),
      ...staleErrors({ payerId: payer }),
    }),
    send: async (values) => {
      const message = await save(toExpenseInput(values, participants.ids));
      onClose();
      showToast({ message });
      dataChanged();
    },
  });

  return (
    <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
      <TextFields expense={expense} errors={fieldErrors} />
      <CategoryPicker expense={expense} />
      <div className="wg-fields">
        <Field
          label="Datum"
          name="date"
          type="date"
          defaultValue={expense?.date ?? localDate(new Date().toISOString())}
          error={fieldErrors.date}
        />
        <ChoiceField label="Bezahlt von" name="payerId" choice={payer} error={fieldErrors.payerId} />
      </div>
      <ParticipantPicker choice={participants} error={fieldErrors.participantIds} />
      {expense && <Shares expense={expense} />}
      <FormAlert message={formError} />
      <div className="wg-dialog__actions">
        <Button variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" busy={busy}>
          {expense ? 'Speichern' : 'Ausgabe speichern'}
        </Button>
      </div>
      {expense && (
        <Button variant="danger" wide onClick={() => onDelete(expense)}>
          Ausgabe löschen
        </Button>
      )}
    </form>
  );
}

export function ExpenseDialog(props: Omit<FormProps, 'members' | 'wgId'>) {
  const { wg } = useWg();
  useRefreshWgOnOpen();
  return (
    <Dialog title={props.expense ? 'Ausgabe bearbeiten' : 'Neue Ausgabe'} onClose={props.onClose}>
      {wg ? <ExpenseForm {...props} members={wg.members} wgId={wg.id} /> : <Skeleton />}
    </Dialog>
  );
}
