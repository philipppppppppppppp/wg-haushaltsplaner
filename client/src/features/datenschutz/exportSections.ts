/* Die Auskunft in Worten: je Art eine Überschrift und eine Zeile pro Eintrag. */
import type { AccountExport, PersonRef } from '../../api/types';
import { formatRange, formatShortDate, intervalLabel, localDate } from '../../lib/format';
import { formatEuro } from '../../lib/money';

export interface ExportSection {
  title: string;
  lines: { id: number; text: string }[];
}

const SIGN_IN = { password: 'E-Mail und Passwort', apple: 'Apple', google: 'Google' };
const ROLE = { admin: 'Admin', member: 'Mitglied' };
const STATUS = {
  open: 'offen',
  accepted: 'angenommen',
  declined: 'abgelehnt',
  withdrawn: 'zurückgezogen',
  expired: 'verfallen',
  finished: 'gespielt',
};

const names = (from: PersonRef, to: PersonRef) => `${from.name} an ${to.name}`;

export function accountRows({ account, wg }: AccountExport): [string, string][] {
  return [
    ['Name', account.name],
    ['E-Mail', account.email],
    ['Anmeldung', account.signInMethods.map((method) => SIGN_IN[method]).join(', ')],
    ['WG', wg?.name ?? 'keine'],
    ['Rolle', account.role ? ROLE[account.role] : 'keine'],
  ];
}

function section<T extends { id: number }>(
  title: string,
  items: T[],
  text: (item: T) => string,
): ExportSection {
  return { title, lines: items.map((item) => ({ id: item.id, text: text(item) })) };
}

export function exportSections(data: AccountExport): ExportSection[] {
  return [
    section('Aufgaben', data.tasks, (task) => `${task.title}, ${intervalLabel(task.intervalDays)}`),
    section('Erledigt', data.completions, (done) => `${done.title}, ${formatShortDate(done.date)}`),
    section(
      'Tausch',
      data.swaps,
      (swap) => `${names(swap.from, swap.to)}: ${swap.task.title}, ${STATUS[swap.status]}`,
    ),
    section(
      'Duelle',
      data.duels,
      (duel) =>
        `${duel.challenger.name} gegen ${duel.opponent.name}, ${STATUS[duel.status]}, ${formatShortDate(localDate(duel.createdAt))}`,
    ),
    section(
      'Ausgaben',
      data.expenses,
      (expense) =>
        `${expense.title}, ${formatShortDate(expense.date)}, ${formatEuro(expense.amountCents)}, bezahlt von ${expense.payer.name}`,
    ),
    section(
      'Zahlungen',
      data.payments,
      (payment) =>
        `${names(payment.from, payment.to)}: ${formatEuro(payment.amountCents)}, ${formatShortDate(payment.date)}`,
    ),
    section(
      'Abwesenheiten',
      data.absences,
      (absence) => `${absence.reason}, ${formatRange(absence.from, absence.to, localDate(data.exportedAt))}`,
    ),
    section('Von dir auf die Einkaufsliste gesetzt', data.shoppingItems, (item) => item.name),
  ];
}
