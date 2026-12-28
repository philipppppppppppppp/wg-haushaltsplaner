/** Aufteilung und Ausgleich (US-F5-1, US-F5-2) gegen eine echte Datenbank. */
import { contracted, failure, setup, TODAY } from '../../test/fixture.js';

/** Anna zahlt 9,00 € für drei: Ben und Cem schulden je 3,00 €. Dora ist unbeteiligt. */
function home() {
  const env = setup();
  const [anna, ben, cem, dora] = env.household('Anna', 'Ben', 'Cem', 'Dora') as [
    number,
    number,
    number,
    number,
  ];
  env.cost.create(env.actor(anna), {
    amountCents: 900,
    category: 'household',
    date: TODAY,
    payerId: anna,
    participantIds: [anna, ben, cem],
  });
  const get = (by = anna) => env.settlement.get(env.actor(by));
  /** `lastPaymentId` ist ohne Angabe der aktuelle Stand (frisch geladene Anzeige). */
  const pay = (
    by: number,
    from = ben,
    to = anna,
    amountCents = 300,
    lastPaymentId = get().lastPaymentId,
  ) =>
    env.settlement.pay(env.actor(by), {
      fromUserId: from,
      toUserId: to,
      amountCents,
      lastPaymentId,
    });
  return { ...env, anna, ben, cem, dora, get, pay };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

it('AK-F5-1a: Salden je Person, zusammen 0', () => {
  const h = home();
  const result = contracted('Settlement', h.get());
  expect(result.balances.map((b) => [b.person.name, b.balanceCents])).toEqual([
    ['Anna', 600],
    ['Ben', -300],
    ['Cem', -300],
    ['Dora', 0],
  ]);
  expect(sum(result.balances.map((b) => b.balanceCents))).toBe(0);
  expect(h.settlement.balanceOf(h.actor(h.ben))).toBe(-300);
});

it.each([
  ['ausgetreten', (h: ReturnType<typeof home>) => h.wg.leave(h.actor(h.ben))],
  [
    'entfernt',
    (h: ReturnType<typeof home>) => h.wg.removeMember(h.actor(h.anna), { userId: h.ben }),
  ],
  [
    'gelöscht',
    (h: ReturnType<typeof home>) => {
      h.wg.leave(h.actor(h.ben));
      h.db
        .prepare(`UPDATE users SET deleted_at = ?, email = NULL, password_hash = NULL WHERE id = ?`)
        .run(TODAY, h.ben);
    },
  ],
])('AK-F5-1b: %s mit Saldo bleibt als „Ehemaliges Mitglied“ dabei', (_case, depart) => {
  const h = home();
  depart(h);
  const result = contracted('Settlement', h.get());
  expect(result.balances[1]).toMatchObject({
    person: { id: h.ben, name: 'Ehemaliges Mitglied', former: true },
    balanceCents: -300,
  });
  expect(sum(result.balances.map((b) => b.balanceCents))).toBe(0);
  // AK-F5-2b: Die verbleibende Seite darf die Zahlung eintragen.
  expect(h.pay(h.anna).payment.from.former).toBe(true);
  expect(h.get().balances.map((b) => b.person.id)).not.toContain(h.ben);
});

it('AK-F5-2a: nach allen Vorschlägen ist jeder Saldo 0', () => {
  const h = home();
  expect(h.get().suggestions).toHaveLength(2);
  h.pay(h.anna);
  h.pay(h.anna, h.cem);
  const after = contracted('Settlement', h.get());
  expect(after.suggestions).toEqual([]);
  expect(after.balances.every((b) => b.balanceCents === 0)).toBe(true);
});

it('AK-F5-2b: nur Beteiligte oder Admin; die Zahlung hat das heutige Datum', () => {
  const h = home();
  expect(h.get(h.dora).suggestions.map((s) => s.canPay)).toEqual([false, false]);
  expect(h.get(h.cem).suggestions.map((s) => s.canPay)).toEqual([false, true]);
  expect(h.get(h.anna).suggestions.map((s) => s.canPay)).toEqual([true, true]);
  expect(failure(() => h.pay(h.dora))).toEqual([403, 'NICHT_BERECHTIGT']);
  const created = contracted('PaymentCreated', h.pay(h.ben));
  expect(created.payment.date).toBe(TODAY);
  expect(h.get().balances.map((b) => b.balanceCents)).toEqual([300, 0, -300, 0]);
});

it('AK-F5-2c: veralteter Vorschlag oder Doppeltipp ergibt 409 und keine Zahlung', () => {
  const h = home();
  expect(failure(() => h.pay(h.anna, h.ben, h.anna, 299))).toEqual([409, 'VORSCHLAG_VERALTET']);
  expect(failure(() => h.pay(h.anna, h.anna, h.ben))).toEqual([409, 'VORSCHLAG_VERALTET']);
  h.pay(h.ben);
  expect(failure(() => h.pay(h.ben))).toEqual([409, 'VORSCHLAG_VERALTET']);
  expect(h.get().payments).toHaveLength(1);
});

/**
 * A legt 6 € für B und 4 € für C aus, D 2 € für C und 8 € für E. Nachdem C an A 2 € gezahlt
 * hat, schlägt R9 genau diese Zahlung noch einmal vor.
 */
function fivePeople() {
  const env = setup();
  const [a, b, c, d, e] = env.household('A', 'B', 'C', 'D', 'E') as [
    number,
    number,
    number,
    number,
    number,
  ];
  for (const [payerId, debtor, amountCents] of [
    [a, b, 600],
    [a, c, 400],
    [d, c, 200],
    [d, e, 800],
  ] as const) {
    env.cost.create(env.actor(payerId), {
      amountCents,
      category: 'household',
      date: TODAY,
      payerId,
      participantIds: [debtor],
    });
  }
  const transfer = { fromUserId: c, toUserId: a, amountCents: 200 };
  const get = () => env.settlement.get(env.actor(a));
  const seen = () => get().lastPaymentId;
  const pay = (by = c, lastPaymentId = seen()) =>
    env.settlement.pay(env.actor(by), { ...transfer, lastPaymentId });
  const suggested = () =>
    get().suggestions.some(
      (s) => s.from.id === c && s.to.id === a && s.amountCents === transfer.amountCents,
    );
  return { ...env, a, c, pay, get, seen, suggested };
}

it('AK-F5-2c: derselbe Vorschlag erneut, ein Doppeltipp bucht nur einmal', () => {
  const h = fivePeople();
  const before = h.seen();
  h.pay();
  expect(h.suggested()).toBe(true);
  expect(failure(() => h.pay(h.c, before))).toEqual([409, 'VORSCHLAG_VERALTET']);
  // Der zweite Tipp kann die neu geladene Anzeige treffen: Dann greift die 60-Sekunden-Sperre.
  expect(() => h.pay()).toThrow(/gerade schon gebucht.*nach einer Minute/);
  expect(h.get().payments).toHaveLength(1);
  expect(h.settlement.balanceOf(h.actor(h.c))).toBe(-400);
});

it('AK-F5-2c: veraltete Anzeige bucht auch nach über 60 Sekunden nichts', () => {
  const h = fivePeople();
  const before = h.seen();
  h.pay();
  h.clock.advance(60);
  expect(h.suggested()).toBe(true);
  expect(() => h.pay(h.a, before)).toThrow(/eingetragen oder zurückgenommen/);
  expect(h.get().payments).toHaveLength(1);
});

it('AK-F5-2c: auf frischer Anzeige ist die zweite Zahlung nach 60 Sekunden möglich', () => {
  const h = fivePeople();
  h.pay();
  h.clock.advance(59 / 60);
  expect(failure(() => h.pay())).toEqual([409, 'VORSCHLAG_VERALTET']);
  h.clock.advance(1 / 60);
  h.pay();
  expect(h.get().payments).toHaveLength(2);
  expect(h.settlement.balanceOf(h.actor(h.c))).toBe(-200);
});

it('AK-F5-2c: nach „Rückgängig“ ist die Zahlung sofort wieder möglich', () => {
  const h = fivePeople();
  h.settlement.undoPayment(h.actor(h.c), { paymentId: h.pay().payment.id });
  h.pay();
  expect(h.get().payments).toHaveLength(1);
});

it('AK-F5-2c: „Rückgängig“ macht nur Anzeigen wieder gültig, seit denen nichts Gültiges dazukam', () => {
  const h = home();
  expect(h.get().lastPaymentId).toBeNull();
  const first = h.pay(h.ben).payment.id;
  const second = h.pay(h.cem, h.cem).payment.id;
  expect(h.get().lastPaymentId).toBe(second);
  h.settlement.undoPayment(h.actor(h.cem), { paymentId: second });
  // Die ID springt zurück: Wer nur die erste Zahlung gesehen hat, ist wieder aktuell.
  expect(h.get().lastPaymentId).toBe(first);
  expect(contracted('PaymentCreated', h.pay(h.cem, h.cem, h.anna, 300, first)).payment.id).toBe(
    second + 1,
  );
  // Wer die zurückgenommene Zahlung gesehen hat, ist veraltet, auch wenn die ID frei wirkt.
  expect(failure(() => h.pay(h.ben, h.ben, h.anna, 300, second))).toEqual([
    409,
    'VORSCHLAG_VERALTET',
  ]);
});

it('AK-F5-2c: eine zurückgenommene ältere Zahlung bucht über eine alte Anzeige nichts doppelt', () => {
  const h = home();
  const before = h.get().lastPaymentId;
  const benPaid = h.pay(h.ben).payment.id;
  h.pay(h.cem, h.cem);
  h.settlement.undoPayment(h.actor(h.ben), { paymentId: benPaid });
  // Bens Vorschlag ist wieder offen, aber seit der alten Anzeige gilt Cems Zahlung.
  expect(failure(() => h.pay(h.anna, h.ben, h.anna, 300, before))).toEqual([
    409,
    'VORSCHLAG_VERALTET',
  ]);
  expect(h.get().payments).toHaveLength(1);
});

it('AK-F5-2d: Rückgängig entfernt die Zahlung; nur Urheber oder Admin, 10 Minuten, einmal', () => {
  const h = home();
  const ref = { paymentId: h.pay(h.ben).payment.id };
  const undo = (by: number) => () => h.settlement.undoPayment(h.actor(by), ref);
  expect(failure(undo(h.cem))).toEqual([403, 'NUR_URHEBER_ODER_ADMIN']);
  undo(h.ben)();
  expect(h.get().payments).toEqual([]);
  expect(h.get().balances[1]!.balanceCents).toBe(-300);
  expect(failure(undo(h.ben))).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
  const late = { paymentId: h.pay(h.ben).payment.id };
  h.clock.advance(11);
  expect(failure(() => h.settlement.undoPayment(h.actor(h.anna), late))).toEqual([
    409,
    'RUECKGAENGIG_NICHT_MOEGLICH',
  ]);
});

it('AK-F5-2e: die letzten 8 Zahlungen, neueste zuerst', () => {
  const h = home();
  const insert = h.db.prepare(
    `INSERT INTO payments (wg_id, from_user_id, to_user_id, amount_cents, date, created_by,
                           created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const { wgId } = h.actor(h.anna);
  for (let day = 1; day <= 10; day += 1) {
    const date = `2026-11-${String(day).padStart(2, '0')}`;
    insert.run(wgId, h.ben, h.anna, day, date, h.ben, date);
  }
  const { payments } = contracted('Settlement', h.get());
  expect(payments.map((p) => p.amountCents)).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
});

it('Q-SE-3: fremde IDs sind 404, eine andere WG sieht und ändert nichts', () => {
  const h = home();
  const paymentId = h.pay(h.ben).payment.id;
  const [fremd] = h.household('Fremd') as [number];
  expect(h.get(fremd)).toMatchObject({ suggestions: [], payments: [] });
  expect(failure(() => h.pay(h.anna, fremd))).toEqual([404, 'NICHT_GEFUNDEN']);
  expect(failure(() => h.pay(fremd))).toEqual([404, 'NICHT_GEFUNDEN']);
  expect(failure(() => h.settlement.undoPayment(h.actor(fremd), { paymentId }))).toEqual([
    404,
    'NICHT_GEFUNDEN',
  ]);
});
