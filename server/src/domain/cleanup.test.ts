import { createLogger } from '../lib/logger.js';
import { failure, setup, START, TODAY } from '../test/fixture.js';
import { purgeExpired, startCleanup } from './cleanup.js';

function household() {
  const t = setup();
  const [anna, jonas] = t.household('Anna', 'Jonas') as [number, number];
  const count = (table: string) =>
    t.db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get() as number;
  const purge = () => {
    purgeExpired(t.db, t.clock.now());
    expect(t.db.pragma('foreign_key_check')).toEqual([]);
  };
  return { ...t, anna, jonas, count, purge };
}

/** Von allem eines löschen. */
function deleteEverything(t: ReturnType<typeof household>) {
  const task = t.task(t.anna, t.anna);
  const expense = t.cost.create(t.actor(t.anna), {
    amountCents: 700,
    category: 'other',
    date: TODAY,
    payerId: t.anna,
    participantIds: [t.anna, t.jonas],
  });
  const item = t.shopping.add(t.actor(t.anna), { name: 'Brot' });
  const { absence } = t.absence.create(t.actor(t.anna), { from: '2027-05-01', to: '2027-05-02' });
  t.plan.remove(t.actor(t.anna), { taskId: task.id });
  t.cost.remove(t.actor(t.anna), { expenseId: expense.id });
  t.shopping.remove(t.actor(t.anna), { itemId: item.id });
  t.absence.remove(t.actor(t.anna), { absenceId: absence.id });
  return { taskId: task.id, expenseId: expense.id, itemId: item.id, absenceId: absence.id };
}

const TABLES = ['tasks', 'expenses', 'expense_shares', 'shopping_items', 'absences'];

describe('Tägliches Aufräumen (Datenschutzkonzept)', () => {
  it('Q-SA-1: innerhalb der 10 Minuten bleibt alles wiederherstellbar', () => {
    const t = household();
    const ids = deleteEverything(t);
    t.clock.advance(10);
    t.purge();
    t.plan.restore(t.actor(t.anna), ids);
    t.cost.restore(t.actor(t.anna), ids);
    t.shopping.restore(t.actor(t.anna), ids);
    t.absence.restore(t.actor(t.anna), ids);
  });

  it('R10: nach dem Lauf ist Gelöschtes weg, Rückgängig ergibt weiter 409', () => {
    const t = household();
    const ids = deleteEverything(t);
    const kept = t.task(t.anna, t.jonas);
    t.wg.removeMember(t.actor(t.anna), { userId: t.jonas });
    t.clock.advance(11);
    t.purge();
    expect(TABLES.map(t.count)).toEqual([1, 0, 0, 0, 0]);
    expect(t.plan.list(t.actor(t.anna)).tasks.map((x) => x.id)).toEqual([kept.id]);
    const anna = t.actor(t.anna);
    const restores = [
      () => t.absence.restore(anna, ids),
      () => t.plan.restore(anna, ids),
      () => t.cost.restore(anna, ids),
      () => t.shopping.restore(anna, ids),
      () => t.wg.restoreMember(anna, { userId: t.jonas }),
    ];
    for (const restore of restores) {
      expect(failure(restore)).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
    }
  });

  it('R10: Rückgängig-Vorgänge bleiben 30 Tage, danach sind sie weg', () => {
    const t = household();
    const ids = deleteEverything(t);
    t.clock.advance(30 * 24 * 60);
    t.purge();
    expect(t.count('undo_operations')).toBe(4);
    t.clock.advance(1);
    t.purge();
    expect(t.count('undo_operations')).toBe(0);
    expect(failure(() => t.plan.restore(t.actor(t.anna), ids))).toEqual([404, 'NICHT_GEFUNDEN']);
  });

  it('Salden, Verlauf und Statistik sind vorher und nachher gleich', () => {
    const t = household();
    // Aufgabe mit Erledigtem, Tausch und gespieltem Duell, danach gelöscht.
    const used = t.task(t.anna, t.anna);
    const other = t.task(t.anna, t.jonas);
    const done = t.task(t.anna, t.anna);
    t.plan.complete(t.actor(t.anna), { taskId: done.id, dueDate: TODAY });
    const swap = t.swap.offer(t.actor(t.anna), { taskId: used.id, toUserId: t.jonas });
    t.swap.decline(t.actor(t.jonas), { swapId: swap.id });
    const duel = t.duel.challenge(t.actor(t.jonas), {
      opponentId: t.anna,
      stakeTaskId: other.id,
      moves: ['rock', 'rock', 'rock'],
    });
    t.duel.play(t.actor(t.anna), {
      duelId: duel.id,
      stakeTaskId: used.id,
      moves: ['rock', 'rock', 'rock'],
    });
    for (const task of [used, other, done]) {
      t.plan.remove(t.actor(t.anna), { taskId: task.id });
    }
    // Abgerechneter Einkauf und eine bezahlte Überweisung.
    const item = t.shopping.add(t.actor(t.anna), { name: 'Brot' });
    t.shopping.setInCart(t.actor(t.anna), { itemId: item.id, inCart: true });
    t.shopping.checkout(t.actor(t.anna), { amountCents: 500, itemIds: [item.id] });
    t.settlement.pay(t.actor(t.jonas), {
      fromUserId: t.jonas,
      toUserId: t.anna,
      amountCents: 250,
      lastPaymentId: null,
    });
    deleteEverything(t);
    t.clock.advance(11);
    const snapshot = () => [
      t.settlement.get(t.actor(t.anna)),
      t.cost.list(t.actor(t.anna), { months: 6 }),
      t.cost.stats(t.actor(t.anna), {}),
      t.plan.listCompletions(t.actor(t.anna), { limit: 10 }),
      t.plan.getStats(t.actor(t.anna)).doneLast7Days,
      t.swap.list(t.actor(t.anna)),
      t.duel.list(t.actor(t.anna)),
      t.privacy.exportData({ userId: t.anna }),
    ];
    const before = snapshot();
    t.purge();
    expect(snapshot()).toEqual(before);
    // Nur die Aufgabe ohne Tausch und Duell ist wirklich weg.
    expect(t.db.prepare('SELECT id FROM tasks ORDER BY id').pluck().all()).toEqual([
      used.id,
      other.id,
    ]);
    expect(t.count('shopping_items')).toBe(0);
  });

  it('entfernt abgelaufene Sitzungen und Nonces, gültige bleiben', () => {
    const t = household();
    const session = t.db.prepare(
      `INSERT INTO sessions (user_id, token_hash, client, created_at, last_used_at, expires_at)
       VALUES (?, ?, 'web', ?, ?, ?)`,
    );
    session.run(t.anna, 'a'.repeat(64), START, START, START);
    session.run(t.anna, 'b'.repeat(64), START, START, '2027-02-01T00:00:00.000Z');
    const nonce = t.db.prepare('INSERT INTO auth_nonces (nonce_hash, expires_at) VALUES (?, ?)');
    nonce.run('c'.repeat(64), START);
    nonce.run('d'.repeat(64), '2027-02-01T00:00:00.000Z');
    t.clock.advance(1);
    t.purge();
    expect([t.count('sessions'), t.count('auth_nonces')]).toEqual([1, 1]);
  });

  describe('Zeitplan', () => {
    afterEach(() => vi.useRealTimers());

    it('läuft beim Start und alle 24 Stunden, bis er angehalten wird', () => {
      vi.useFakeTimers();
      const t = household();
      const now = vi.fn(t.clock.now);
      const stop = startCleanup(t.db, createLogger('error'), now);
      vi.advanceTimersByTime(2 * 86_400_000);
      expect(now).toHaveBeenCalledTimes(3);
      stop();
      vi.advanceTimersByTime(86_400_000);
      expect(now).toHaveBeenCalledTimes(3);
    });

    it('loggt einen Fehler und läuft weiter', () => {
      vi.useFakeTimers();
      const t = household();
      const lines: string[] = [];
      t.db.close();
      const logger = createLogger('error', (line) => lines.push(line));
      const stop = startCleanup(t.db, logger, t.clock.now);
      vi.advanceTimersByTime(86_400_000);
      stop();
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('Aufräumen fehlgeschlagen');
    });
  });
});
