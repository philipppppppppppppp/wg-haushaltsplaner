/** Integrationstest M3 auf Service-Ebene: Einkauf wird zur Ausgabe und ändert die Salden. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { migrate, openDatabase } from '../db/database.js';
import { createAufteilungService } from '../features/aufteilung/service.js';
import { createKostenService } from '../features/kosten/service.js';
import { contracted, setup, START } from './fixture.js';

let dir: string;
beforeAll(() => (dir = mkdtempSync(path.join(tmpdir(), 'wg-m3-'))));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('Einkauf wird zur Ausgabe, ändert die Salden, wird ausgeglichen und überlebt den Neustart', () => {
  const file = path.join(dir, 'wg.db');
  const env = setup(file);
  const [anna, ben, cem] = env.household('Anna', 'Ben', 'Cem') as [number, number, number];
  const { id } = env.shopping.add(env.actor(ben), { name: 'Brot' });
  env.shopping.setInCart(env.actor(anna), { itemId: id, inCart: true });
  expect(env.settlement.balanceOf(env.actor(anna))).toBe(0);

  env.shopping.checkout(env.actor(anna), { amountCents: 1000, itemIds: [id] });
  const before = contracted('Settlement', env.settlement.get(env.actor(anna)));
  expect(before.balances.map((b) => b.balanceCents)).toEqual([666, -333, -333]);
  for (const s of before.suggestions) {
    env.settlement.pay(env.actor(anna), {
      fromUserId: s.from.id,
      toUserId: s.to.id,
      amountCents: s.amountCents,
      lastPaymentId: env.settlement.get(env.actor(anna)).lastPaymentId,
    });
  }
  const { wgId } = env.actor(anna);
  env.db.close();

  const db = openDatabase(file);
  expect(migrate(db)).toEqual([]);
  expect(db.pragma('foreign_key_check')).toEqual([]);
  const clock = { now: () => new Date(START) };
  const actor = { userId: cem, wgId, role: 'member' as const };
  const after = createAufteilungService(db, clock).get(actor);
  expect(after.balances.map((b) => b.balanceCents)).toEqual([0, 0, 0]);
  expect(after.payments).toHaveLength(2);
  expect(createKostenService(db, clock).stats(actor, {}).totalCents).toBe(1000);
  db.close();
});

it('AK-A-6c: geht die letzte Person, verschwinden auch Ausgaben, Zahlungen und Einkauf', () => {
  const env = setup();
  const [anna, ben] = env.household('Anna', 'Ben') as [number, number];
  const { id } = env.shopping.add(env.actor(anna), { name: 'Brot' });
  env.shopping.setInCart(env.actor(anna), { itemId: id, inCart: true });
  env.shopping.checkout(env.actor(anna), { amountCents: 500, itemIds: [id] });
  env.settlement.pay(env.actor(ben), {
    fromUserId: ben,
    toUserId: anna,
    amountCents: 250,
    lastPaymentId: null,
  });
  env.wg.leave(env.actor(ben));
  env.wg.leave(env.actor(anna));
  for (const table of [
    'expenses',
    'expense_shares',
    'payments',
    'shopping_items',
    'shopping_checkouts',
  ]) {
    expect(env.db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get()).toBe(0);
  }
});
