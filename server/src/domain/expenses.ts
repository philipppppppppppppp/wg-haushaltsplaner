/** Ausgaben anlegen und aufbereiten, für die Features „kosten“ und „einkauf“. */
import type { Db } from '../db/database.js';
import type { Actor } from './actor.js';
import { notFound } from './errors.js';
import { listMembers, memberOrder, personResolver, type PersonRef } from './members.js';
import { splitCents } from './money.js';

/** Werte aus dem Vertrag mit dem Namen, der ohne Zweck gespeichert wird (AK-F4-1c). */
export const CATEGORY_NAMES = {
  rent: 'Miete',
  utilities: 'Nebenkosten',
  groceries: 'Lebensmittel',
  household: 'Haushalt',
  leisure: 'Freizeit',
  other: 'Sonstiges',
} as const;

export type Category = keyof typeof CATEGORY_NAMES;

export interface ExpenseData {
  title: string;
  category: Category;
  date: string;
  amountCents: number;
  payerId: number;
  participantIds: readonly number[];
}

export interface ExpenseRecord {
  id: number;
  title: string;
  category: Category;
  date: string;
  amountCents: number;
  payerId: number;
  revision: number;
}

export interface ExpenseView {
  id: number;
  title: string;
  category: Category;
  date: string;
  amountCents: number;
  payer: PersonRef;
  shares: { person: PersonRef; amountCents: number }[];
  myShareCents: number | null;
}

/** Schreibt die Anteile neu (R7). Muss in einer Transaktion laufen. */
export function writeShares(db: Db, wgId: number, expenseId: number, data: ExpenseData): void {
  const chosen = new Set(data.participantIds);
  const ordered = memberOrder(db, wgId).filter((id) => chosen.has(id));
  db.prepare('DELETE FROM expense_shares WHERE expense_id = ?').run(expenseId);
  const insert = db.prepare(
    'INSERT INTO expense_shares (expense_id, user_id, amount_cents) VALUES (?, ?, ?)',
  );
  for (const share of splitCents(data.amountCents, ordered)) {
    insert.run(expenseId, share.userId, share.amountCents);
  }
}

/** Legt Ausgabe und Anteile an. Die Prüfung der Personen macht der Aufrufer. */
export function insertExpense(db: Db, wgId: number, data: ExpenseData, now: Date): number {
  const id = db
    .prepare(
      `INSERT INTO expenses (wg_id, title, category, date, amount_cents, payer_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .pluck()
    .get(
      wgId,
      data.title,
      data.category,
      data.date,
      data.amountCents,
      data.payerId,
      now.toISOString(),
    ) as number;
  writeShares(db, wgId, id, data);
  return id;
}

/** Nicht gelöschte Ausgaben; `tail` ergänzt Bedingungen und Sortierung. */
export function selectExpenses(
  db: Db,
  wgId: number,
  tail: string,
  ...params: unknown[]
): ExpenseRecord[] {
  return db
    .prepare(
      `SELECT id, title, category, date, amount_cents AS amountCents, payer_id AS payerId, revision
       FROM expenses WHERE wg_id = ? AND deleted_at IS NULL ${tail}`,
    )
    .all(wgId, ...params) as ExpenseRecord[];
}

/** 404 für gelöschte, unbekannte und fremde Ausgaben. */
export function requireExpense(db: Db, wgId: number, expenseId: number): ExpenseRecord {
  const [expense] = selectExpenses(db, wgId, 'AND id = ?', expenseId);
  if (!expense) throw notFound();
  return expense;
}

interface ShareRow {
  expenseId: number;
  userId: number;
  amountCents: number;
}

/** Anteile der Ausgaben, je Ausgabe in Mitgliederreihenfolge. */
export function loadShares(db: Db, wgId: number, ids: readonly number[]): Map<number, ShareRow[]> {
  const rows = db
    .prepare(
      `SELECT s.expense_id AS expenseId, s.user_id AS userId, s.amount_cents AS amountCents
       FROM expense_shares s
       JOIN memberships m ON m.user_id = s.user_id AND m.wg_id = ?
       WHERE s.expense_id IN (SELECT value FROM json_each(?))
       ORDER BY m.joined_at, m.id`,
    )
    .all(wgId, JSON.stringify(ids)) as ShareRow[];
  const shares = new Map<number, ShareRow[]>(ids.map((id) => [id, []]));
  for (const row of rows) shares.get(row.expenseId)!.push(row);
  return shares;
}

/** Formt Ausgaben in die Antwort des Vertrags, aus Sicht der handelnden Person. */
export function viewExpenses(
  db: Db,
  actor: Actor,
  records: readonly ExpenseRecord[],
): ExpenseView[] {
  const person = personResolver(listMembers(db, actor.wgId));
  const shares = loadShares(
    db,
    actor.wgId,
    records.map((r) => r.id),
  );
  return records.map((r) => {
    const own = shares.get(r.id)!;
    return {
      id: r.id,
      title: r.title,
      category: r.category,
      date: r.date,
      amountCents: r.amountCents,
      payer: person(r.payerId),
      shares: own.map((s) => ({ person: person(s.userId), amountCents: s.amountCents })),
      myShareCents: own.find((s) => s.userId === actor.userId)?.amountCents ?? null,
    };
  });
}

export function viewExpense(db: Db, actor: Actor, expenseId: number): ExpenseView {
  return viewExpenses(db, actor, [requireExpense(db, actor.wgId, expenseId)])[0]!;
}
