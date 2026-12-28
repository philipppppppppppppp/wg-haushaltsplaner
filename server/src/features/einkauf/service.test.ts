/** Einkaufsliste und Abrechnen (US-F6-1, US-F6-2) gegen eine echte Datenbank. */
import { contracted, failure, setup } from '../../test/fixture.js';
import { checkoutTitle } from './checkout.js';

function home() {
  const env = setup();
  const [anna, ben, cem] = env.household('Anna', 'Ben', 'Cem') as [number, number, number];
  const add = (name: string, by = anna, quantity?: string) =>
    env.shopping.add(env.actor(by), { name, ...(quantity && { quantity }) });
  const inCart = (itemId: number, value = true, by = anna) =>
    env.shopping.setInCart(env.actor(by), { itemId, inCart: value });
  const list = () => env.shopping.get(env.actor(anna));
  const cartIds = () =>
    list()
      .items.filter((i) => i.inCart)
      .map((i) => i.id);
  /** `itemIds` ist ohne Angabe der aktuelle Korb (frisch geöffneter Dialog). */
  const checkout = (amountCents = 1000, by = anna, itemIds = cartIds()) =>
    env.shopping.checkout(env.actor(by), { amountCents, itemIds });
  const count = (table: string) =>
    env.db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get() as number;
  return { ...env, anna, ben, cem, add, inCart, list, cartIds, checkout, count };
}

it('AK-F6-1a: alle sehen den Artikel mit Namen; leer oder zu lang ist 400', () => {
  const h = home();
  contracted('ShoppingItem', h.add('Hafermilch', h.ben, '2 l'));
  expect(contracted('ShoppingList', h.list()).items).toMatchObject([
    { name: 'Hafermilch', quantity: '2 l', inCart: false, addedBy: { name: 'Ben' } },
  ]);
  for (const call of [
    () => h.add('  '),
    () => h.add('x'.repeat(41)),
    () => h.add('Salz', h.anna, 'x'.repeat(13)),
  ]) {
    expect(failure(call)).toEqual([400, 'UNGUELTIGE_EINGABE']);
  }
  expect(h.add('x'.repeat(40), h.anna, 'y'.repeat(12)).name).toHaveLength(40);
});

it('AK-F6-1b: höchstens 6 Schnellvorschläge, ohne schon gelistete', () => {
  const h = home();
  expect(h.list().suggestions).toEqual([
    'Milch',
    'Brot',
    'Eier',
    'Spülmittel',
    'Klopapier',
    'Kaffee',
  ]);
  h.add('milch');
  h.add('Brot');
  expect(h.list().suggestions).toEqual([
    'Eier',
    'Spülmittel',
    'Klopapier',
    'Kaffee',
    'Nudeln',
    'Butter',
  ]);
});

it('AK-F6-1c: jedes Mitglied legt in den Korb und zurück, offene werden gezählt', () => {
  const h = home();
  const { id } = h.add('Brot');
  h.add('Eier');
  expect(contracted('ShoppingItem', h.inCart(id, true, h.cem)).inCart).toBe(true);
  expect(h.inCart(id, true, h.cem).inCart).toBe(true);
  const summary = h.shopping.openSummary(h.actor(h.anna));
  expect(summary.shoppingOpenCount).toBe(1);
  expect(summary.shoppingItems.map((i) => i.name)).toEqual(['Eier']);
  expect(h.inCart(id, false, h.ben).inCart).toBe(false);
});

it('AK-F6-1d: entfernen und Rückgängig durch Urheber oder Admin', () => {
  const h = home();
  const { id } = h.add('Brot');
  const ref = { itemId: id };
  contracted('UndoWindow', h.shopping.remove(h.actor(h.ben), ref));
  expect(h.list().items).toEqual([]);
  expect(failure(() => h.shopping.remove(h.actor(h.ben), ref))).toEqual([404, 'NICHT_GEFUNDEN']);
  expect(failure(() => h.shopping.restore(h.actor(h.cem), ref))).toEqual([
    403,
    'NUR_URHEBER_ODER_ADMIN',
  ]);
  contracted('ShoppingItem', h.shopping.restore(h.actor(h.ben), ref));
  expect(failure(() => h.shopping.restore(h.actor(h.ben), ref))).toEqual([
    409,
    'RUECKGAENGIG_NICHT_MOEGLICH',
  ]);
  h.shopping.remove(h.actor(h.ben), ref);
  h.clock.advance(11);
  expect(failure(() => h.shopping.restore(h.actor(h.ben), ref))).toEqual([
    409,
    'RUECKGAENGIG_NICHT_MOEGLICH',
  ]);
});

it('AK-F6-2a: Ausgabe für alle, heute, von mir bezahlt; offene Artikel bleiben', () => {
  const h = home();
  h.inCart(h.add('Brot').id);
  h.inCart(h.add('Eier').id);
  h.add('Kaffee');
  const result = contracted('Checkout', h.checkout(1000, h.ben));
  expect(result.removedCount).toBe(2);
  expect(result.expense).toMatchObject({
    title: 'Einkauf: Eier, Brot',
    category: 'groceries',
    date: '2026-12-26',
    payer: { id: h.ben },
    myShareCents: 333,
  });
  expect(result.expense.shares.map((s) => s.amountCents)).toEqual([334, 333, 333]);
  expect(h.list().items.map((i) => i.name)).toEqual(['Kaffee']);
});

it('AK-F6-2a: Artikelnamen werden nach 40 Zeichen mit „ …“ gekürzt', () => {
  expect(checkoutTitle(['a'.repeat(40)])).toBe(`Einkauf: ${'a'.repeat(40)}`);
  expect(checkoutTitle(['a'.repeat(39), 'b'])).toBe(`Einkauf: ${'a'.repeat(39)}, …`);
  expect([...checkoutTitle(['🍎'.repeat(40), '🍐'])]).toHaveLength(9 + 40 + 2);
});

it('AK-F6-2b: leerer Korb oder Doppeltipp 409, ungültiger Betrag 400, nichts ändert sich', () => {
  const h = home();
  h.add('Kaffee');
  expect(failure(() => h.checkout())).toEqual([409, 'KORB_LEER']);
  h.inCart(h.add('Brot').id);
  for (const amount of [0, -1, 9.99, 10_000_001]) {
    expect(failure(() => h.checkout(amount))).toEqual([400, 'UNGUELTIGE_EINGABE']);
  }
  expect([h.count('expenses'), h.list().items.length]).toEqual([0, 2]);
  h.checkout();
  expect(failure(() => h.checkout(1000, h.ben))).toEqual([409, 'KORB_LEER']);
  expect(h.count('expenses')).toBe(1);
});

it('AK-F6-2b: ein Korb, der nicht den gesehenen Artikeln entspricht, ergibt 409 ohne Ausgabe', () => {
  const h = home();
  const coffee = h.add('Kaffee').id;
  h.inCart(coffee);
  const seen = h.cartIds();
  h.checkout(600);
  const eggs = h.add('Eier').id;
  h.inCart(eggs);
  const bread = h.add('Brot').id;
  h.inCart(bread);
  for (const itemIds of [
    seen, // abgerechnet, inzwischen liegt Neues im Korb
    [], // nichts gesehen
    [eggs], // ein Artikel kam dazu
    [eggs, bread, coffee], // einer zu viel
    [eggs, coffee], // gleiche Anzahl, anderer Artikel
    [eggs, eggs], // doppelt
  ]) {
    expect(failure(() => h.checkout(600, h.ben, itemIds))).toEqual([409, 'KORB_GEAENDERT']);
  }
  expect(h.count('expenses')).toBe(1);
  expect(h.cartIds()).toHaveLength(2);
  // Die Reihenfolge ist egal.
  expect(h.checkout(700, h.ben, [eggs, bread]).removedCount).toBe(2);
});

it('AK-F6-2b: entfernt oder zurückgelegt zählt als geänderter Korb', () => {
  const h = home();
  const [first, second] = [h.add('Brot').id, h.add('Eier').id];
  h.inCart(first);
  h.inCart(second);
  const seen = h.cartIds();
  h.inCart(second, false);
  expect(failure(() => h.checkout(500, h.anna, seen))).toEqual([409, 'KORB_GEAENDERT']);
  h.inCart(second);
  h.shopping.remove(h.actor(h.anna), { itemId: second });
  expect(failure(() => h.checkout(500, h.anna, seen))).toEqual([409, 'KORB_GEAENDERT']);
  expect(h.count('expenses')).toBe(0);
});

it('AK-F6-2a: auch ein sehr voller Korb lässt sich abrechnen', () => {
  const h = home();
  for (let i = 0; i < 1500; i += 1) h.inCart(h.add(`Artikel ${i}`).id);
  expect(h.checkout(100).removedCount).toBe(1500);
});

it('AK-F6-2b: scheitert ein Schritt, bleibt nichts zurück (alles oder nichts)', () => {
  const h = home();
  h.inCart(h.add('Brot').id);
  h.db.exec(`CREATE TRIGGER stoerung BEFORE UPDATE OF checkout_id ON shopping_items
             BEGIN SELECT RAISE(ABORT, 'Störung'); END`);
  expect(() => h.checkout()).toThrow('Störung');
  for (const table of ['expenses', 'expense_shares', 'shopping_checkouts']) {
    expect(h.count(table)).toBe(0);
  }
  expect(h.list().items).toMatchObject([{ name: 'Brot', inCart: true }]);
});

it('AK-F6-2c: Rückgängig entfernt die Ausgabe und legt die Artikel zurück in den Korb', () => {
  const h = home();
  h.inCart(h.add('Brot').id);
  const ref = { checkoutId: h.checkout(900, h.ben).checkoutId };
  const undo = (by: number) => () => h.shopping.undoCheckout(h.actor(by), ref);
  expect(failure(undo(h.cem))).toEqual([403, 'NUR_URHEBER_ODER_ADMIN']);
  undo(h.ben)();
  expect(h.list().items).toMatchObject([{ name: 'Brot', inCart: true }]);
  expect(h.cost.list(h.actor(h.anna), { months: 2 }).months).toEqual([]);
  expect(h.settlement.balanceOf(h.actor(h.ben))).toBe(0);
  expect(failure(undo(h.ben))).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
});

it('AK-F6-2c: nach Ändern oder Löschen der Ausgabe und nach 10 Minuten 409', () => {
  const h = home();
  const run = () => {
    h.inCart(h.add('Brot').id);
    return h.checkout(900);
  };
  const impossible = (checkoutId: number) =>
    expect(failure(() => h.shopping.undoCheckout(h.actor(h.anna), { checkoutId }))).toEqual([
      409,
      'RUECKGAENGIG_NICHT_MOEGLICH',
    ]);
  const edited = run();
  h.cost.update(h.actor(h.ben), {
    expenseId: edited.expense.id,
    amountCents: 950,
    category: 'groceries',
    date: '2026-12-26',
    payerId: h.anna,
    participantIds: [h.anna],
  });
  impossible(edited.checkoutId);
  const deleted = run();
  h.cost.remove(h.actor(h.ben), { expenseId: deleted.expense.id });
  impossible(deleted.checkoutId);
  const late = run();
  h.clock.advance(11);
  impossible(late.checkoutId);
});

it('Q-SE-3: eine andere WG sieht und ändert nichts', () => {
  const h = home();
  const { id } = h.add('Brot');
  const removed = h.add('Salz');
  h.shopping.remove(h.actor(h.anna), { itemId: removed.id });
  h.inCart(h.add('Eier').id);
  const { checkoutId } = h.checkout();
  const [fremd] = h.household('Fremd') as [number];
  const actor = h.actor(fremd);
  expect(h.shopping.get(actor).items).toEqual([]);
  for (const call of [
    () => h.shopping.setInCart(actor, { itemId: id, inCart: true }),
    () => h.shopping.remove(actor, { itemId: id }),
    () => h.shopping.restore(actor, { itemId: removed.id }),
    () => h.shopping.undoCheckout(actor, { checkoutId }),
  ]) {
    expect(failure(call)).toEqual([404, 'NICHT_GEFUNDEN']);
  }
  expect(failure(() => h.shopping.checkout(actor, { amountCents: 100, itemIds: [id] }))).toEqual([
    409,
    'KORB_LEER',
  ]);
});
