/** Salden nach R8, für Kosten, Ausgleich und Übersicht. */
import type { Db } from '../db/database.js';
import { listMembers, memberOrder } from './members.js';
import type { UserBalance } from './money.js';

const BALANCES = `
  SELECT userId, SUM(cents) AS balanceCents FROM (
    SELECT payer_id AS userId, amount_cents AS cents FROM expenses
    WHERE wg_id = @wgId AND deleted_at IS NULL
    UNION ALL
    SELECT s.user_id, -s.amount_cents FROM expense_shares s JOIN expenses e ON e.id = s.expense_id
    WHERE e.wg_id = @wgId AND e.deleted_at IS NULL
    UNION ALL
    SELECT from_user_id, amount_cents FROM payments WHERE wg_id = @wgId AND undone_at IS NULL
    UNION ALL
    SELECT to_user_id, -amount_cents FROM payments WHERE wg_id = @wgId AND undone_at IS NULL
  ) GROUP BY userId`;

/**
 * In Mitgliederreihenfolge: alle Mitglieder (auch ausgeglichene) und Ehemalige, deren Saldo
 * nicht 0 ist (AK-F5-1b). Die Summe ist immer 0.
 */
export function loadBalances(db: Db, wgId: number): UserBalance[] {
  const rows = db.prepare(BALANCES).all({ wgId }) as UserBalance[];
  const byUser = new Map(rows.map((r) => [r.userId, r.balanceCents]));
  const current = new Set(listMembers(db, wgId).map((m) => m.id));
  return memberOrder(db, wgId)
    .map((userId) => ({ userId, balanceCents: byUser.get(userId) ?? 0 }))
    .filter((b) => current.has(b.userId) || b.balanceCents !== 0);
}
