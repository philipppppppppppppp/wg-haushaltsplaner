/* Werte, Auswahl und Prüfung für „Ausgabe erfassen/bearbeiten“. */
import { useState } from 'react';
import type { Category, Expense, ExpenseInput, Id, Member, PersonRef } from '../../api/types';
import { parseAmount } from '../../lib/money';
import { useMember } from '../../lib/session';
import { STALE_MESSAGE, useHeldChoice } from '../../lib/useHeldChoice';
import type { FieldErrors } from '../../lib/useSubmit';
import { lastPayer } from './lastPayer';

export type ExpenseValues = {
  amountCents: string;
  title: string;
  category: string;
  date: string;
  payerId: string;
};

type Person = Pick<PersonRef, 'id' | 'name' | 'color'> & { former?: boolean };

function uniqueById(people: Person[]): Person[] {
  return [...new Map(people.map((person) => [person.id, person])).values()].sort(
    (a, b) => a.id - b.id,
  );
}

/** Wer beteiligt sein kann: die Mitglieder, beim Bearbeiten dazu die bisher Beteiligten. */
export function useParticipantChoice(expense: Expense | undefined, members: Member[]) {
  const before = expense?.shares.map((share) => share.person) ?? [];
  const [initial] = useState(members);
  const [selected, setSelected] = useState<ReadonlySet<Id>>(
    () => new Set((expense ? before : members).map((person) => person.id)),
  );
  const allowed = new Set([...members, ...before].map((person) => person.id));
  // Wer inzwischen ausgezogen ist, bleibt sichtbar: Die Auswahl ändert sich nie still.
  const people = uniqueById([...initial, ...members, ...before]);
  const gone = new Set(people.filter((person) => !allowed.has(person.id)).map((p) => p.id));

  function toggle(id: Id) {
    setSelected((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const ids = people.filter((person) => selected.has(person.id)).map((person) => person.id);
  return { people, selected, gone, ids, toggle };
}

export type ParticipantChoice = ReturnType<typeof useParticipantChoice>;

export function usePayerChoice(expense: Expense | undefined, members: Member[], wgId: Id) {
  const { user } = useMember();
  const payers = uniqueById([...members, ...(expense ? [expense.payer] : [])]);
  const [initial] = useState(() => {
    if (expense) return expense.payer.id;
    const last = lastPayer(wgId);
    return members.some((member) => member.id === last) ? last : user.id;
  });
  return useHeldChoice(
    payers.map(({ id, name }) => ({ value: String(id), label: id === user.id ? 'Ich' : name })),
    String(initial),
    expense?.payer.name,
  );
}

function participantError({ ids, gone }: ParticipantChoice): string | undefined {
  if (ids.length === 0) return 'Wähle mindestens eine Person aus.';
  return ids.some((id) => gone.has(id)) ? STALE_MESSAGE : undefined;
}

export function validateExpense(
  values: ExpenseValues,
  participants: ParticipantChoice,
): FieldErrors {
  const errors: FieldErrors = {};
  const amount = parseAmount(values.amountCents);
  if (!amount.ok) errors.amountCents = amount.message;
  if (!values.date) errors.date = 'Wähle ein gültiges Datum.';
  const people = participantError(participants);
  if (people) errors.participantIds = people;
  return errors;
}

/** Erst nach `validateExpense` aufrufen: Der Betrag ist dann gültig. */
export function toExpenseInput(values: ExpenseValues, participantIds: Id[]): ExpenseInput {
  const amount = parseAmount(values.amountCents);
  const title = values.title.trim();
  return {
    amountCents: amount.ok ? amount.cents : 0,
    category: values.category as Category,
    date: values.date,
    payerId: Number(values.payerId),
    participantIds,
    ...(title && { title }),
  };
}
