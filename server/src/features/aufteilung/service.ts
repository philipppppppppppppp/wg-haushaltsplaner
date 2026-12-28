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
/** So lange gilt dieselbe Überweisung als Doppeltipp, auch auf schon neu geladener Anzeige. */
const REPEAT_BLOCK_MS = 60_000;

export interface PaymentInput {
  fromUserId: number;
  toUserId: number;
  amountCents: number;
}

/** `lastPaymentId` ist der Stand, den die Person beim Bestätigen gesehen hat. */
export interface PaymentRequest extends PaymentInput {
  lastPaymentId: number | null;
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

  /** Die neueste nicht zurückgenommene Zahlung der WG. */
  const lastPaymentId = (wgId: number) =>
    db
      .prepare('SELECT MAX(id) FROM payments WHERE wg_id = ? AND undone_at IS NULL')
      .pluck()
      .get(wgId) as number | null;

  /**
   * AK-F5-2c: Nach einer Zahlung kann R9 denselben Vorschlag erneut ergeben, die Salden allein
   * erkennen eine veraltete Anzeige deshalb nicht. IDs werden nie neu vergeben: Stimmt der
   * gesehene Wert, ist seither keine Zahlung dazugekommen, die noch gilt, auch wenn inzwischen
   * eine gebucht und wieder zurückgenommen wurde.
   */
  function assertSeenCurrent(wgId: number, seen: number | null): void {
    if (seen === lastPaymentId(wgId)) return;
    throw new AppError(
      409,
      'VORSCHLAG_VERALTET',
      'Inzwischen wurde eine Zahlung eingetragen oder zurückgenommen. ' +
        'Lade die Seite neu und prüfe den Vorschlag.',
    );
  }

  /**
   * Der Stand oben erkennt nicht, ob jemand auf der schon neu geladenen Anzeige sofort noch
   * einmal tippt (Doppeltipp, wenn R9 denselben Vorschlag erneut ergibt).
   */
  function assertNotJustPaid(wgId: number, input: PaymentInput): void {
    const since = new Date(deps.now().getTime() - REPEAT_BLOCK_MS).toISOString();
    const recent = db
      .prepare(
        `SELECT 1 FROM payments WHERE wg_id = ? AND from_user_id = ? AND to_user_id = ?
           AND amount_cents = ? AND undone_at IS NULL AND created_at > ?`,
      )
      .get(wgId, input.fromUserId, input.toUserId, input.amountCents, since);
    if (recent) {
      throw new AppError(
        409,
        'VORSCHLAG_VERALTET',
        'Diese Zahlung wurde gerade schon gebucht. Ist wirklich eine zweite gemeint, ' +
          'tippe nach einer Minute noch einmal auf „Bezahlt“.',
      );
    }
  }

  /**
   * 404 für IDs, die nie zur WG gehörten; 403; 409, wenn die Anzeige veraltet war, dieselbe
   * Zahlung gerade gebucht wurde oder der Vorschlag nicht mehr passt.
   */
  function assertPayable(actor: Actor, input: PaymentRequest): void {
    const known = memberOrder(db, actor.wgId);
    if (![input.fromUserId, input.toUserId].every((id) => known.includes(id))) throw notFound();
    if (!mayPay(actor, input)) {
      throw new AppError(
        403,
        'NICHT_BERECHTIGT',
        'Das dürfen nur die betroffenen Personen. Bitte sie darum.',
      );
    }
    assertSeenCurrent(actor.wgId, input.lastPaymentId);
    assertNotJustPaid(actor.wgId, input);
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
        lastPaymentId: lastPaymentId(actor.wgId),
      };
    },

    /** Eigener Saldo für die Übersicht. */
    balanceOf(actor: Actor): number {
      const own = loadBalances(db, actor.wgId).find((b) => b.userId === actor.userId);
      return own?.balanceCents ?? 0;
    },

    /** AK-F5-2c: Die Prüfungen und das Eintragen laufen in einer Transaktion. */
    pay(actor: Actor, input: PaymentRequest) {
      return db
        .transaction(() => {
          assertPayable(actor, input);
          const now = deps.now();
          const row = {
            fromUserId: input.fromUserId,
            toUserId: input.toUserId,
            amountCents: input.amountCents,
            date: dayOf(now),
          };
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
