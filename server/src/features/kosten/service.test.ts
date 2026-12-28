/** Kosten (US-F4-1 bis US-F4-3) gegen eine echte Datenbank. */
import { contracted, failure, setup, TODAY } from '../../test/fixture.js';
import type { ExpenseInput } from './service.js';

function home() {
  const env = setup();
  const [anna, ben, cem] = env.household('Anna', 'Ben', 'Cem') as [number, number, number];
  const input = (change: Partial<ExpenseInput> = {}): ExpenseInput => ({
    amountCents: 1000,
    category: 'groceries',
    date: TODAY,
    payerId: anna,
    participantIds: [anna, ben, cem],
    ...change,
  });
  const add = (change?: Partial<ExpenseInput>, by = anna) =>
    env.cost.create(env.actor(by), input(change));
  const list = (by = anna, category?: ExpenseInput['category']) =>
    env.cost.list(env.actor(by), { months: 2, ...(category && { category }) });
  const balances = () => env.settlement.get(env.actor(anna)).balances.map((b) => b.balanceCents);
  return { ...env, anna, ben, cem, input, add, list, balances };
}

it('AK-F4-1a, AK-F4-1d: die Ausgabe steht in Liste und Salden, mit Anteilen je Person', () => {
  const h = home();
  const expense = contracted('Expense', h.add({ participantIds: [h.cem, h.anna, h.ben] }));
  expect(expense.shares.map((s) => [s.person.name, s.amountCents])).toEqual([
    ['Anna', 334],
    ['Ben', 333],
    ['Cem', 333],
  ]);
  expect(expense.myShareCents).toBe(334);
  const page = contracted('ExpensePage', h.list());
  expect(page.months).toMatchObject([{ month: '2026-12', totalCents: 1000 }]);
  expect(h.balances()).toEqual([666, -333, -333]);
});

it('AK-F4-1c: ohne Zweck der Kategoriename; fremde, leere und unbekannte Angaben sind 400', () => {
  const h = home();
  const [fremd] = h.household('Fremd') as [number];
  expect(h.add({ title: '' }).title).toBe('Lebensmittel');
  expect(h.add({ title: 'Obst' }).title).toBe('Obst');
  const bad: Partial<ExpenseInput>[] = [
    { payerId: fremd },
    { participantIds: [h.anna, fremd] },
    { participantIds: [] },
    { participantIds: [h.ben, h.ben] },
    { category: 'quatsch' as ExpenseInput['category'] },
  ];
  for (const change of bad) {
    expect(failure(() => h.add(change))).toEqual([400, 'UNGUELTIGE_EINGABE']);
  }
  expect(h.db.prepare('SELECT COUNT(*) FROM expenses').pluck().get()).toBe(2);
});

it('AK-F4-1b: nur 1 bis 10.000.000 ganze Cent, sonst 400 mit Beispiel, nie gerundet', () => {
  const h = home();
  for (const amountCents of [0, -5, 12.5, Number.NaN, 10_000_001]) {
    expect(failure(() => h.add({ amountCents }))).toEqual([400, 'UNGUELTIGE_EINGABE']);
  }
  expect(() => h.add({ amountCents: 0 })).toThrowError(
    expect.objectContaining({ fields: { amountCents: expect.stringContaining('12,50') } }),
  );
  expect([h.add({ amountCents: 1 }), h.add({ amountCents: 10_000_000 })]).toHaveLength(2);
});

it('AK-F4-1e: jedes Mitglied bearbeitet; Ehemalige bleiben, kommen aber nicht neu dazu', () => {
  const h = home();
  const old = h.add({ payerId: h.cem, participantIds: [h.anna, h.cem] });
  const other = h.add({ participantIds: [h.anna, h.ben] });
  h.wg.leave(h.actor(h.cem));
  const changed = contracted(
    'Expense',
    h.cost.update(h.actor(h.ben), {
      expenseId: old.id,
      ...h.input({ amountCents: 2001, payerId: h.cem, participantIds: [h.anna, h.ben, h.cem] }),
    }),
  );
  expect(changed.payer).toMatchObject({ name: 'Ehemaliges Mitglied', former: true });
  expect(changed.shares.map((s) => s.amountCents)).toEqual([667, 667, 667]);
  for (const change of [{ payerId: h.cem }, { participantIds: [h.anna, h.cem] }]) {
    expect(
      failure(() => h.cost.update(h.actor(h.anna), { expenseId: other.id, ...h.input(change) })),
    ).toEqual([400, 'UNGUELTIGE_EINGABE']);
    expect(failure(() => h.add(change))).toEqual([400, 'UNGUELTIGE_EINGABE']);
  }
});

it('R7: Ehemalige behalten ihren Platz bei den Restcents', () => {
  const h = home();
  const old = h.add();
  h.wg.leave(h.actor(h.anna));
  const changed = h.cost.update(h.actor(h.ben), { expenseId: old.id, ...h.input() });
  expect(changed.shares.map((s) => [s.person.id, s.amountCents])).toEqual([
    [h.anna, 334],
    [h.ben, 333],
    [h.cem, 333],
  ]);
});

it('AK-F4-2a, AK-F4-2b: löschen nimmt sie überall heraus, Rückgängig bringt sie unverändert', () => {
  const h = home();
  const expense = h.add({}, h.ben);
  const ref = { expenseId: expense.id };
  contracted('UndoWindow', h.cost.remove(h.actor(h.ben), ref));
  expect(h.list().months).toEqual([]);
  expect(h.balances()).toEqual([0, 0, 0]);
  expect(h.cost.stats(h.actor(h.anna), {}).totalCents).toBe(0);
  // Doppeltipp: ein zweites Löschen findet nichts.
  expect(failure(() => h.cost.remove(h.actor(h.ben), ref))).toEqual([404, 'NICHT_GEFUNDEN']);
  expect(failure(() => h.cost.restore(h.actor(h.cem), ref))).toEqual([
    403,
    'NUR_URHEBER_ODER_ADMIN',
  ]);
  const restored = h.cost.restore(h.actor(h.ben), ref);
  expect(restored).toEqual(h.cost.list(h.actor(h.ben), { months: 2 }).months[0]!.expenses[0]);
  expect(restored.shares).toEqual(expense.shares);
  expect(failure(() => h.cost.restore(h.actor(h.ben), ref))).toEqual([
    409,
    'RUECKGAENGIG_NICHT_MOEGLICH',
  ]);
});

it('AK-F4-2b: nach 10 Minuten 409, ein Admin darf vorher, nie Gelöschtes ist 404', () => {
  const h = home();
  const [first, second] = [h.add({}, h.ben), h.add({}, h.ben)];
  expect(failure(() => h.cost.restore(h.actor(h.ben), { expenseId: first.id }))).toEqual([
    404,
    'NICHT_GEFUNDEN',
  ]);
  h.cost.remove(h.actor(h.ben), { expenseId: first.id });
  h.cost.restore(h.actor(h.anna), { expenseId: first.id });
  h.cost.remove(h.actor(h.ben), { expenseId: second.id });
  h.clock.advance(11);
  expect(failure(() => h.cost.restore(h.actor(h.ben), { expenseId: second.id }))).toEqual([
    409,
    'RUECKGAENGIG_NICHT_MOEGLICH',
  ]);
});

it('AK-F4-3a: je Monat mit Summe, neueste zuerst, gefiltert, 2 Monate je Seite', () => {
  const h = home();
  h.add({ date: '2026-09-02', amountCents: 100 });
  h.add({ date: '2026-10-05', amountCents: 200 });
  h.add({ date: '2026-12-01', amountCents: 300 });
  h.add({ date: '2026-12-20', amountCents: 400, category: 'rent', participantIds: [h.ben] });
  const page = contracted('ExpensePage', h.list());
  expect(page.months.map((m) => [m.month, m.totalCents])).toEqual([
    ['2026-12', 700],
    ['2026-10', 200],
  ]);
  expect(page.months[0]!.expenses.map((e) => e.myShareCents)).toEqual([null, 100]);
  expect([page.olderMonths, page.nextBefore]).toEqual([1, '2026-10']);
  const older = h.cost.list(h.actor(h.anna), { months: 24, before: '2026-10' });
  expect(older.months.map((m) => m.month)).toEqual(['2026-09']);
  expect([older.olderMonths, older.nextBefore]).toEqual([0, null]);
  const filtered = contracted('ExpensePage', h.list(h.anna, 'groceries'));
  expect(filtered.months.map((m) => m.totalCents)).toEqual([300, 200]);
});

it('AK-F4-3b, AK-F4-3c: Auswertung mit centgenauen Summen und 6-Monats-Verlauf', () => {
  const h = home();
  h.add({ amountCents: 240000, category: 'rent' });
  h.add({ amountCents: 1001, payerId: h.ben });
  h.add({ amountCents: 500, category: 'leisure', participantIds: [h.ben] });
  h.add({ amountCents: 700, date: '2026-07-31' });
  h.add({ amountCents: 900, date: '2026-06-30' });
  const stats = contracted('ExpenseStats', h.cost.stats(h.actor(h.anna), {}));
  expect(stats).toMatchObject({
    month: '2026-12',
    totalCents: 241501,
    myShareCents: 80000 + 334,
    totalWithoutRentCents: 1501,
  });
  expect(stats.byCategory.map((c) => c.category)).toEqual(['rent', 'groceries', 'leisure']);
  expect(stats.byCategory.reduce((a, c) => a + c.totalCents, 0)).toBe(stats.totalCents);
  expect(stats.byPayer.map((p) => [p.person.name, p.totalCents])).toEqual([
    ['Anna', 240500],
    ['Ben', 1001],
    ['Cem', 0],
  ]);
  expect(stats.history.map((m) => [m.month, m.totalWithoutRentCents])).toEqual([
    ['2026-07', 700],
    ['2026-08', 0],
    ['2026-09', 0],
    ['2026-10', 0],
    ['2026-11', 0],
    ['2026-12', 1501],
  ]);
  const june = h.cost.stats(h.actor(h.anna), { month: '2026-06' });
  expect([june.totalCents, june.history.at(-1)!.month]).toEqual([900, '2026-12']);
});

it('AK-F4-3d: ohne Ausgaben leere Liste und Auswertung mit 0', () => {
  const h = home();
  expect(contracted('ExpensePage', h.list())).toEqual({
    months: [],
    olderMonths: 0,
    nextBefore: null,
  });
  const stats = contracted('ExpenseStats', h.cost.stats(h.actor(h.anna), {}));
  expect([stats.totalCents, stats.byCategory]).toEqual([0, []]);
});

it('Q-SE-3: eine andere WG sieht und ändert nichts', () => {
  const h = home();
  const expense = h.add();
  const removed = h.add();
  h.cost.remove(h.actor(h.anna), { expenseId: removed.id });
  const [fremd] = h.household('Fremd') as [number];
  const actor = h.actor(fremd);
  expect(h.cost.list(actor, { months: 24 }).months).toEqual([]);
  expect(h.cost.stats(actor, {}).totalCents).toBe(0);
  const own = h.input({ payerId: fremd, participantIds: [fremd] });
  for (const call of [
    () => h.cost.update(actor, { expenseId: expense.id, ...own }),
    () => h.cost.remove(actor, { expenseId: expense.id }),
    () => h.cost.restore(actor, { expenseId: removed.id }),
  ]) {
    expect(failure(call)).toEqual([404, 'NICHT_GEFUNDEN']);
  }
});
