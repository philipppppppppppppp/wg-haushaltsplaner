/** Auswertung eines Monats (US-F4-3): alle Summen aus ganzen Cent. */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { addMonths } from '../../domain/clock.js';
import { loadShares, selectExpenses, type ExpenseRecord } from '../../domain/expenses.js';
import { listMembers, memberOrder, personResolver } from '../../domain/members.js';

const HISTORY_MONTHS = 6;

const sum = (records: readonly ExpenseRecord[]) => records.reduce((a, r) => a + r.amountCents, 0);

/** AK-F4-3c: nur Kategorien mit Betrag, absteigend; zusammen ergeben sie die Gesamtsumme. */
function byCategory(records: readonly ExpenseRecord[]) {
  const categories = [...new Set(records.map((r) => r.category))].sort();
  return categories
    .map((category) => ({
      category,
      totalCents: sum(records.filter((r) => r.category === category)),
    }))
    .sort((a, b) => b.totalCents - a.totalCents);
}

/** Alle Mitglieder (auch mit 0) und Ehemalige, die im Monat bezahlt haben. */
function byPayer(db: Db, wgId: number, records: readonly ExpenseRecord[]) {
  const members = listMembers(db, wgId);
  const person = personResolver(members);
  const shown = new Set([...members.map((m) => m.id), ...records.map((r) => r.payerId)]);
  return memberOrder(db, wgId)
    .filter((id) => shown.has(id))
    .map((id) => ({ person: person(id), totalCents: sum(records.filter((r) => r.payerId === id)) }))
    .sort((a, b) => b.totalCents - a.totalCents);
}

function myShare(db: Db, actor: Actor, records: readonly ExpenseRecord[]): number {
  const shares = loadShares(
    db,
    actor.wgId,
    records.map((r) => r.id),
  );
  return [...shares.values()]
    .flat()
    .filter((s) => s.userId === actor.userId)
    .reduce((a, s) => a + s.amountCents, 0);
}

/** Die letzten 6 Monate bis `current`, älteste zuerst, ohne Miete. */
function history(db: Db, wgId: number, current: string) {
  const total = db
    .prepare(
      `SELECT COALESCE(SUM(amount_cents), 0) FROM expenses
       WHERE wg_id = ? AND deleted_at IS NULL AND category <> 'rent' AND substr(date, 1, 7) = ?`,
    )
    .pluck();
  return Array.from({ length: HISTORY_MONTHS }, (_, i) => {
    const month = addMonths(current, i - HISTORY_MONTHS + 1);
    return { month, totalWithoutRentCents: total.get(wgId, month) as number };
  });
}

export function monthStats(db: Db, actor: Actor, month: string, current: string) {
  const records = selectExpenses(db, actor.wgId, 'AND substr(date, 1, 7) = ?', month);
  return {
    month,
    totalCents: sum(records),
    myShareCents: myShare(db, actor, records),
    totalWithoutRentCents: sum(records.filter((r) => r.category !== 'rent')),
    byCategory: byCategory(records),
    byPayer: byPayer(db, actor.wgId, records),
    history: history(db, actor.wgId, current),
  };
}
