/** Ausgleichszahlungen in der Form des API-Vertrags, für Ausgleich und Datenauskunft. */
import type { Db } from '../db/database.js';
import { listMembers, personResolver, type PersonRef } from './members.js';

export interface PaymentView {
  id: number;
  from: PersonRef;
  to: PersonRef;
  amountCents: number;
  date: string;
}

export interface PaymentRow {
  id: number;
  fromUserId: number;
  toUserId: number;
  amountCents: number;
  date: string;
}

export function paymentViewer(db: Db, wgId: number): (row: PaymentRow) => PaymentView {
  const person = personResolver(listMembers(db, wgId));
  return (row) => ({
    id: row.id,
    from: person(row.fromUserId),
    to: person(row.toUserId),
    amountCents: row.amountCents,
    date: row.date,
  });
}

/** Nicht zurückgenommene Zahlungen der WG, neueste zuerst; `userId` nur die mit dieser Person. */
export function selectPayments(
  db: Db,
  wgId: number,
  options: { userId?: number; limit?: number } = {},
): PaymentView[] {
  const rows = db
    .prepare(
      `SELECT id, from_user_id AS fromUserId, to_user_id AS toUserId,
              amount_cents AS amountCents, date
       FROM payments
       WHERE wg_id = @wgId AND undone_at IS NULL
         AND (@userId IS NULL OR from_user_id = @userId OR to_user_id = @userId)
       ORDER BY date DESC, id DESC LIMIT @limit`,
    )
    .all({ wgId, userId: options.userId ?? null, limit: options.limit ?? -1 }) as PaymentRow[];
  return rows.map(paymentViewer(db, wgId));
}
