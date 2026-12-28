/** Datenauskunft und Konto löschen (US-D-1, US-D-2, docs/sicherheit/datenschutz.md). */
import type { Db } from '../../db/database.js';
import { selectAbsences, type AbsenceView } from '../../domain/absences.js';
import type { Actor, User } from '../../domain/actor.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { leaveWg } from '../../domain/departure.js';
import { duelViewer, selectDuels, type DuelView } from '../../domain/duelViews.js';
import { selectExpenses, viewExpenses, type ExpenseView } from '../../domain/expenses.js';
import { FORMER_NAME, findMembership } from '../../domain/members.js';
import { selectPayments, type PaymentView } from '../../domain/paymentViews.js';
import { selectShoppingItems, type ShoppingItemView } from '../../domain/shoppingViews.js';
import { selectSwaps, swapViewer, type SwapView } from '../../domain/swapViews.js';
import { listTasks } from '../../domain/tasks.js';
import {
  listCompletionViews,
  taskViewer,
  type CompletionView,
  type TaskView,
} from '../../domain/taskViews.js';
import { AppError } from '../../lib/errors.js';
import { verifyPassword } from '../../lib/password.js';
import { notLoggedIn } from '../../middleware/auth.js';
import { endAllSessions } from '../../middleware/sessions.js';

export interface AccountDeleteInput {
  password?: string;
  confirm?: string;
}

/** Eine der erlaubten Farben aus users.color; angezeigt wird Ehemaligen ohnehin Grau. */
const NEUTRAL_COLOR = '#2f7d6a';
const CONFIRM_WORD = 'LÖSCHEN';

interface WgData {
  tasks: TaskView[];
  completions: CompletionView[];
  swaps: SwapView[];
  duels: DuelView[];
  expenses: ExpenseView[];
  payments: PaymentView[];
  absences: AbsenceView[];
  shoppingItems: ShoppingItemView[];
}

export interface AccountExport extends WgData {
  exportedAt: string;
  account: {
    name: string;
    email: string;
    signInMethods: string[];
    role: Actor['role'] | null;
  };
  wg: { name: string } | null;
}

const NO_WG_DATA: WgData = {
  tasks: [],
  completions: [],
  swaps: [],
  duels: [],
  expenses: [],
  payments: [],
  absences: [],
  shoppingItems: [],
};

const missingConfirmation = () =>
  new AppError(
    400,
    'BESTAETIGUNG_FEHLT',
    'Bitte bestätige mit deinem Passwort oder tippe LÖSCHEN ein.',
  );

const wrongPassword = () => {
  const message = 'Das Passwort stimmt nicht. Bitte gib es noch einmal ein.';
  return new AppError(403, 'PASSWORT_FALSCH', message, { password: message });
};

export function createDatenschutzService(db: Db, deps: Clock) {
  function account(userId: number) {
    const row = db
      .prepare(
        `SELECT display_name AS name, email, password_hash AS hash FROM users
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .get(userId) as { name: string; email: string; hash: string | null } | undefined;
    if (!row) throw notLoggedIn();
    return row;
  }

  function signInMethods(userId: number, hash: string | null): string[] {
    const providers = db
      .prepare('SELECT provider FROM identities WHERE user_id = ? ORDER BY provider')
      .pluck()
      .all(userId) as string[];
    return hash === null ? providers : ['password', ...providers];
  }

  /** Nur Einträge dieser WG, an denen die Person beteiligt ist, vollständig. */
  function wgData(actor: Actor): WgData {
    const { wgId, userId } = actor;
    const own = { wgId, userId };
    return {
      tasks: listTasks(db, wgId)
        .filter((t) => t.assigneeId === userId)
        .map(taskViewer(db, wgId, dayOf(deps.now()))),
      completions: listCompletionViews(db, wgId, -1, null, userId),
      swaps: selectSwaps(
        db,
        `WHERE s.wg_id = @wgId AND (s.from_user_id = @userId OR s.to_user_id = @userId)
         ORDER BY s.id DESC`,
        own,
      ).map(swapViewer(db, wgId)),
      duels: selectDuels(
        db,
        `WHERE d.wg_id = @wgId AND (d.challenger_id = @userId OR d.opponent_id = @userId)
         ORDER BY d.id DESC`,
        own,
      ).map(duelViewer(db, wgId)),
      expenses: viewExpenses(
        db,
        actor,
        selectExpenses(
          db,
          wgId,
          `AND (payer_id = ? OR EXISTS (SELECT 1 FROM expense_shares s
             WHERE s.expense_id = expenses.id AND s.user_id = ?))
           ORDER BY date DESC, id DESC`,
          userId,
          userId,
        ),
      ),
      payments: selectPayments(db, wgId, { userId }),
      absences: selectAbsences(db, actor, 'AND user_id = ?', userId),
      shoppingItems: selectShoppingItems(db, wgId, { addedBy: userId }),
    };
  }

  function confirmed(input: AccountDeleteInput, hash: string | null): Promise<boolean> {
    if (hash === null) {
      if (input.confirm !== CONFIRM_WORD) throw missingConfirmation();
      return Promise.resolve(true);
    }
    // Bei einem Passwort-Konto genügt das Wort nie.
    if (!input.password) throw missingConfirmation();
    return verifyPassword(input.password, hash);
  }

  /** Alles Persönliche in einem Schritt; Verläufe bleiben ohne Namen (R8). */
  function erase(userId: number): void {
    const now = deps.now();
    const membership = findMembership(db, userId);
    if (membership) leaveWg(db, membership.wgId, userId, now);
    // Auch Reste aus früheren WGs: Abwesenheiten und gespeicherte Spielergebnisse.
    for (const table of ['absences', 'duel_runs', 'identities']) {
      db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
    }
    endAllSessions(db, userId);
    db.prepare(
      `UPDATE users SET email = NULL, password_hash = NULL, display_name = ?, color = ?,
       deleted_at = ? WHERE id = ?`,
    ).run(FORMER_NAME, NEUTRAL_COLOR, now.toISOString(), userId);
  }

  return {
    exportData(user: User): AccountExport {
      return db.transaction(() => {
        const { name, email, hash } = account(user.userId);
        const membership = findMembership(db, user.userId);
        const actor = membership && { userId: user.userId, ...membership };
        const wg = actor
          ? (db.prepare('SELECT name FROM wgs WHERE id = ?').get(actor.wgId) as { name: string })
          : null;
        return {
          exportedAt: deps.now().toISOString(),
          account: {
            name,
            email,
            signInMethods: signInMethods(user.userId, hash),
            role: actor?.role ?? null,
          },
          wg,
          ...(actor ? wgData(actor) : NO_WG_DATA),
        };
      })();
    },

    /** AK-D-2a, AK-D-2b: erst bestätigen, dann in einer Transaktion löschen. */
    async deleteAccount(user: User, input: AccountDeleteInput): Promise<void> {
      const { hash } = account(user.userId);
      if (!(await confirmed(input, hash))) throw wrongPassword();
      db.transaction(() => {
        // Wurde während der Prüfung gelöscht oder das Passwort geändert, gilt sie nicht mehr.
        if (account(user.userId).hash !== hash) throw wrongPassword();
        erase(user.userId);
      }).immediate();
    },
  };
}
