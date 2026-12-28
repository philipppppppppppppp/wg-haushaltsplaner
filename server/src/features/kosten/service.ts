/** Ausgaben erfassen, ändern, löschen und auswerten (US-F4-1 bis US-F4-3). */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { notFound } from '../../domain/errors.js';
import {
  CATEGORY_NAMES,
  insertExpense,
  loadShares,
  requireExpense,
  selectExpenses,
  viewExpense,
  viewExpenses,
  writeShares,
  type Category,
  type ExpenseData,
  type ExpenseView,
} from '../../domain/expenses.js';
import { listMembers } from '../../domain/members.js';
import { assertAmountCents } from '../../domain/money.js';
import {
  assertMayUndo,
  assertStillUndoable,
  findUndo,
  markUndone,
  recordUndo,
  undoUntil,
} from '../../domain/undo.js';
import { AppError } from '../../lib/errors.js';
import { monthStats } from './stats.js';

export interface ExpenseInput {
  amountCents: number;
  category: Category;
  date: string;
  payerId: number;
  participantIds: number[];
  title?: string;
}

export interface ExpenseQuery {
  category?: Category;
  months: number;
  before?: string;
}

/** Wer vor dem Bearbeiten schon dabei war und deshalb auch als Ehemalige bleiben darf. */
interface Previous {
  payerId?: number;
  participantIds: number[];
}

const invalid = (field: string, message: string) =>
  new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', { [field]: message });

export function createKostenService(db: Db, deps: Clock) {
  /** AK-F4-1c, AK-F4-1e: nur Mitglieder neu hinzufügen; Ehemalige dürfen ihre Rolle behalten. */
  function assertPeople(wgId: number, input: ExpenseInput, previous: Previous): void {
    const current = new Set(listMembers(db, wgId).map((m) => m.id));
    if (!current.has(input.payerId) && input.payerId !== previous.payerId) {
      throw invalid('payerId', 'Wähle als Zahler eine Person aus deiner WG.');
    }
    const ids = input.participantIds;
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      throw invalid('participantIds', 'Wähle mindestens eine Person, jede nur einmal.');
    }
    if (ids.some((id) => !current.has(id) && !previous.participantIds.includes(id))) {
      throw invalid('participantIds', 'Wähle nur Personen aus deiner WG.');
    }
  }

  /** AK-F4-1c: ohne Zweck gilt der Kategoriename. */
  function dataOf(wgId: number, input: ExpenseInput, previous: Previous): ExpenseData {
    assertAmountCents(input.amountCents);
    if (!Object.hasOwn(CATEGORY_NAMES, input.category)) {
      throw invalid('category', 'Wähle eine Kategorie aus der Liste.');
    }
    assertPeople(wgId, input, previous);
    return { ...input, title: input.title?.trim() || CATEGORY_NAMES[input.category] };
  }

  /** Monate mit Ausgaben (neueste zuerst), passend zu Filter und `before`. */
  function monthsWithExpenses(wgId: number, query: ExpenseQuery): string[] {
    return db
      .prepare(
        `SELECT DISTINCT substr(date, 1, 7) AS month FROM expenses
         WHERE wg_id = @wgId AND deleted_at IS NULL
           AND (@category IS NULL OR category = @category)
           AND (@before IS NULL OR substr(date, 1, 7) < @before)
         ORDER BY month DESC`,
      )
      .pluck()
      .all({
        wgId,
        category: query.category ?? null,
        before: query.before ?? null,
      }) as string[];
  }

  return {
    /** AK-F4-3a: je Monat mit Summe; bei Kategoriefilter die Summe der gefilterten Einträge. */
    list(actor: Actor, query: ExpenseQuery) {
      const all = monthsWithExpenses(actor.wgId, query);
      const shown = all.slice(0, query.months);
      const category = query.category ?? null;
      const records = selectExpenses(
        db,
        actor.wgId,
        `AND substr(date, 1, 7) IN (SELECT value FROM json_each(?))
         AND (? IS NULL OR category = ?) ORDER BY date DESC, id DESC`,
        JSON.stringify(shown),
        category,
        category,
      );
      const expenses = viewExpenses(db, actor, records);
      const months = shown.map((month) => {
        const own = expenses.filter((e) => e.date.startsWith(month));
        return { month, totalCents: own.reduce((a, e) => a + e.amountCents, 0), expenses: own };
      });
      const olderMonths = all.length - shown.length;
      return { months, olderMonths, nextBefore: olderMonths > 0 ? shown.at(-1)! : null };
    },

    create(actor: Actor, input: ExpenseInput): ExpenseView {
      return db
        .transaction(() => {
          const data = dataOf(actor.wgId, input, { participantIds: [] });
          return viewExpense(db, actor, insertExpense(db, actor.wgId, data, deps.now()));
        })
        .immediate();
    },

    /** AK-F4-1e: Jedes Mitglied darf jede Ausgabe der WG ersetzen. */
    update(actor: Actor, input: { expenseId: number } & ExpenseInput): ExpenseView {
      return db
        .transaction(() => {
          const { expenseId, ...fields } = input;
          const before = requireExpense(db, actor.wgId, expenseId);
          const shares = loadShares(db, actor.wgId, [expenseId]).get(expenseId)!;
          const data = dataOf(actor.wgId, fields, {
            payerId: before.payerId,
            participantIds: shares.map((s) => s.userId),
          });
          db.prepare(
            `UPDATE expenses SET title = ?, category = ?, date = ?, amount_cents = ?,
             payer_id = ?, revision = revision + 1 WHERE id = ?`,
          ).run(data.title, data.category, data.date, data.amountCents, data.payerId, expenseId);
          writeShares(db, actor.wgId, expenseId, data);
          return viewExpense(db, actor, expenseId);
        })
        .immediate();
    },

    remove(actor: Actor, input: { expenseId: number }) {
      return db
        .transaction(() => {
          requireExpense(db, actor.wgId, input.expenseId);
          const now = deps.now();
          db.prepare(
            'UPDATE expenses SET deleted_at = ?, revision = revision + 1 WHERE id = ?',
          ).run(now.toISOString(), input.expenseId);
          recordUndo(db, {
            wgId: actor.wgId,
            kind: 'expense_delete',
            targetId: input.expenseId,
            actorId: actor.userId,
            snapshot: {},
            now,
          });
          return { undoUntil: undoUntil(now) };
        })
        .immediate();
    },

    restore(actor: Actor, input: { expenseId: number }): ExpenseView {
      return db
        .transaction(() => {
          const operation = findUndo(db, actor.wgId, 'expense_delete', input.expenseId);
          if (!operation) throw notFound();
          assertMayUndo(actor, operation.actorId);
          assertStillUndoable(operation, deps.now());
          db.prepare(
            'UPDATE expenses SET deleted_at = NULL, revision = revision + 1 WHERE id = ?',
          ).run(input.expenseId);
          markUndone(db, operation.id, deps.now());
          return viewExpense(db, actor, input.expenseId);
        })
        .immediate();
    },

    stats(actor: Actor, input: { month?: string }) {
      const current = dayOf(deps.now()).slice(0, 7);
      return monthStats(db, actor, input.month ?? current, current);
    },
  };
}
