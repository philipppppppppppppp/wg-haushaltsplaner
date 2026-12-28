/** Salden, Ausgleichsvorschläge und Zahlungen (US-F5-1, US-F5-2). */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { loadBalances } from '../../domain/balances.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { notFound } from '../../domain/errors.js';
import { listMembers, memberOrder, personResolver, type PersonRef } from '../../domain/members.js';
import { suggestTransfers, type Transfer } from '../../domain/money.js';
import { assertMayUndo, assertStillUndoable, undoUntil } from '../../domain/undo.js';
import { AppError } from '../../lib/errors.js';

const RECENT_PAYMENTS = 8;

export interface PaymentInput {
  fromUserId: number;
  toUserId: number;
  amountCents: number;
}

export interface PaymentView {
  id: number;
  from: PersonRef;
  to: PersonRef;
  amountCents: number;
  date: string;
}

interface PaymentRow extends PaymentInput {
  id: number;
  date: string;
}

const SELECT_PAYMENT = `SELECT id, from_user_id AS fromUserId, to_user_id AS toUserId,
  amount_cents AS amountCents, date FROM payments`;

/** AK-F5-2b: „Bezahlt“ dürfen die beiden Beteiligten und Admins. */
const mayPay = (actor: Actor, t: PaymentInput) =>
  actor.role === 'admin' || actor.userId === t.fromUserId || actor.userId === t.toUserId;

const sameTransfer = (a: Transfer, b: PaymentInput) =>
  a.fromUserId === b.fromUserId && a.toUserId === b.toUserId && a.amountCents === b.amountCents;

export function createAufteilungService(db: Db, deps: Clock) {
  const people = (wgId: number) => personResolver(listMembers(db, wgId));

  function paymentViewer(wgId: number): (row: PaymentRow) => PaymentView {
    const person = people(wgId);
    return (row) => ({
      id: row.id,
      from: person(row.fromUserId),
      to: person(row.toUserId),
      amountCents: row.amountCents,
      date: row.date,
    });
  }

  /** 404 für IDs, die nie zur WG gehörten; 403; 409, wenn der Vorschlag nicht mehr passt. */
  function assertPayable(actor: Actor, input: PaymentInput): void {
    const known = memberOrder(db, actor.wgId);
    if (![input.fromUserId, input.toUserId].every((id) => known.includes(id))) throw notFound();
    if (!mayPay(actor, input)) {
      throw new AppError(
        403,
        'NICHT_BERECHTIGT',
        'Das dürfen nur die betroffenen Personen. Bitte sie darum.',
      );
    }
    const open = suggestTransfers(loadBalances(db, actor.wgId));
    if (!open.some((t) => sameTransfer(t, input))) {
      throw new AppError(
        409,
        'VORSCHLAG_VERALTET',
        'Die Salden haben sich geändert. Lade die Seite neu und prüfe den Vorschlag.',
      );
    }
  }

  return {
    get(actor: Actor) {
      const person = people(actor.wgId);
      const balances = loadBalances(db, actor.wgId);
      const payments = db
        .prepare(
          `${SELECT_PAYMENT} WHERE wg_id = ? AND undone_at IS NULL
           ORDER BY date DESC, id DESC LIMIT ?`,
        )
        .all(actor.wgId, RECENT_PAYMENTS) as PaymentRow[];
      return {
        balances: balances.map((b) => ({
          person: person(b.userId),
          balanceCents: b.balanceCents,
        })),
        suggestions: suggestTransfers(balances).map((t) => ({
          from: person(t.fromUserId),
          to: person(t.toUserId),
          amountCents: t.amountCents,
          canPay: mayPay(actor, t),
        })),
        payments: payments.map(paymentViewer(actor.wgId)),
      };
    },

    /** Eigener Saldo für die Übersicht. */
    balanceOf(actor: Actor): number {
      const own = loadBalances(db, actor.wgId).find((b) => b.userId === actor.userId);
      return own?.balanceCents ?? 0;
    },

    /** AK-F5-2c: Die Prüfung und das Eintragen laufen zusammen, ein Doppeltipp zahlt nur einmal. */
    pay(actor: Actor, input: PaymentInput) {
      return db
        .transaction(() => {
          assertPayable(actor, input);
          const now = deps.now();
          const row = { ...input, date: dayOf(now) };
          const id = db
            .prepare(
              `INSERT INTO payments (wg_id, from_user_id, to_user_id, amount_cents, date,
                                     created_by, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
            )
            .pluck()
            .get(
              actor.wgId,
              row.fromUserId,
              row.toUserId,
              row.amountCents,
              row.date,
              actor.userId,
              now.toISOString(),
            ) as number;
          return { payment: paymentViewer(actor.wgId)({ ...row, id }), undoUntil: undoUntil(now) };
        })
        .immediate();
    },

    undoPayment(actor: Actor, input: { paymentId: number }): void {
      db.transaction(() => {
        const row = db
          .prepare(
            `SELECT created_by AS createdBy, created_at AS createdAt, undone_at AS undoneAt
             FROM payments WHERE id = ? AND wg_id = ?`,
          )
          .get(input.paymentId, actor.wgId) as
          { createdBy: number; createdAt: string; undoneAt: string | null } | undefined;
        if (!row) throw notFound();
        assertMayUndo(actor, row.createdBy);
        assertStillUndoable(row, deps.now());
        db.prepare('UPDATE payments SET undone_at = ? WHERE id = ?').run(
          deps.now().toISOString(),
          input.paymentId,
        );
      }).immediate();
    },
  };
}
