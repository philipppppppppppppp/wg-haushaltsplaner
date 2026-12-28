import { hashPassword } from '../../lib/password.js';
import { contracted, failure, setup, START, TODAY } from '../../test/fixture.js';

const PASSWORD = 'geheime-kastanie-7';

/** Anna (Admin), Jonas und Mira mit je eigenen Einträgen; dazu eine fremde WG. */
async function household() {
  const t = setup();
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const [other] = t.household('Fremd') as [number];
  const hash = await hashPassword(PASSWORD);
  t.db.prepare('UPDATE users SET password_hash = ?').run(hash);
  return { ...t, anna, jonas, mira, other, hash };
}

type Household = Awaited<ReturnType<typeof household>>;

/** Einträge jeder Art mit und ohne Anna. */
function fill(t: Household) {
  const mine = t.task(t.anna, t.anna);
  const theirs = t.task(t.anna, t.jonas);
  const stake = t.task(t.anna, t.mira);
  t.plan.complete(t.actor(t.anna), { taskId: mine.id, dueDate: TODAY });
  t.plan.update(t.actor(t.anna), { taskId: mine.id, assigneeId: t.anna });
  const swap = t.swap.offer(t.actor(t.anna), { taskId: mine.id, toUserId: t.jonas });
  t.swap.offer(t.actor(t.jonas), { taskId: theirs.id, toUserId: t.mira });
  const duel = t.duel.challenge(t.actor(t.mira), {
    opponentId: t.anna,
    stakeTaskId: stake.id,
    moves: ['paper', 'paper', 'paper'],
  });
  const expense = (payerId: number, participantIds: number[], title: string) =>
    t.cost.create(t.actor(payerId), {
      amountCents: 900,
      category: 'other',
      date: TODAY,
      payerId,
      participantIds,
      title,
    });
  expense(t.anna, [t.jonas], 'bezahlt');
  expense(t.jonas, [t.anna, t.jonas], 'beteiligt');
  expense(t.jonas, [t.mira], 'ohne Anna');
  const gone = expense(t.anna, [t.anna], 'gelöscht');
  t.cost.remove(t.actor(t.anna), { expenseId: gone.id });
  const [suggestion] = t.settlement.get(t.actor(t.anna)).suggestions;
  t.settlement.pay(t.actor(t.anna), {
    fromUserId: suggestion!.from.id,
    toUserId: suggestion!.to.id,
    amountCents: suggestion!.amountCents,
    lastPaymentId: null,
  });
  t.absence.create(t.actor(t.anna), { from: '2027-03-01', to: '2027-03-02' });
  t.absence.create(t.actor(t.jonas), { from: '2027-03-01', to: '2027-03-02' });
  t.shopping.add(t.actor(t.anna), { name: 'Hafer' });
  t.shopping.add(t.actor(t.jonas), { name: 'Senf' });
  const removed = t.shopping.add(t.actor(t.anna), { name: 'Weg' });
  t.shopping.remove(t.actor(t.anna), { itemId: removed.id });
  t.task(t.other, t.other);
  return { mine, swap, duel };
}

describe('Datenauskunft (US-D-1)', () => {
  it('AK-D-1a: Konto, WG und alle meine Einträge, passend zum Vertrag', async () => {
    const t = await household();
    const { mine, swap, duel } = fill(t);
    const data = contracted('AccountExport', t.privacy.exportData({ userId: t.anna }));
    expect(data).toMatchObject({
      exportedAt: t.clock.now().toISOString(),
      account: { name: 'Anna', signInMethods: ['password'], role: 'admin' },
      wg: { name: 'WG Testallee 1' },
    });
    expect(data.account.email).toMatch(/@wg\.local$/);
    expect(data.tasks.map((x) => x.id)).toEqual([mine.id]);
    expect(data.completions).toMatchObject([{ person: { id: t.anna } }]);
    expect(data.swaps.map((x) => x.id)).toEqual([swap.id]);
    expect(data.duels.map((x) => x.id)).toEqual([duel.id]);
    expect(data.expenses.map((e) => e.title).sort()).toEqual(['beteiligt', 'bezahlt']);
    expect(data.payments.length).toBe(1);
    expect(data.absences).toMatchObject([{ person: { id: t.anna }, canDelete: true }]);
    expect(data.shoppingItems.map((i) => i.name)).toEqual(['Hafer']);
  });

  it('AK-D-1a: vollständig, nicht nur die letzten 10', async () => {
    const t = await household();
    const task = t.task(t.anna, t.anna);
    for (let i = 0; i < 12; i += 1) {
      const { id } = t.swap.offer(t.actor(t.anna), { taskId: task.id, toUserId: t.jonas });
      t.swap.withdraw(t.actor(t.anna), { swapId: id });
      const duel = t.duel.challenge(t.actor(t.anna), {
        opponentId: t.jonas,
        stakeTaskId: task.id,
        moves: ['rock', 'rock', 'rock'],
      });
      t.duel.withdraw(t.actor(t.anna), { duelId: duel.id });
      t.cost.create(t.actor(t.anna), {
        amountCents: 100,
        category: 'other',
        date: TODAY,
        payerId: t.anna,
        participantIds: [t.jonas],
      });
      t.db
        .prepare(
          `INSERT INTO completions (wg_id, title, user_id, done_on, created_at)
           VALUES (?, 'Alt', ?, '2026-01-01', ?)`,
        )
        .run(t.actor(t.anna).wgId, t.anna, START);
    }
    const data = t.privacy.exportData({ userId: t.anna });
    const lists = [data.swaps, data.completions, data.duels, data.expenses];
    expect(lists.map((list) => list.length)).toEqual([12, 12, 12, 12]);
  });

  it('AK-D-1b: kein Hash, keine fremde E-Mail, keine verdeckten Züge, Protokolle oder Punkte', async () => {
    const t = await household();
    fill(t);
    t.db
      .prepare(
        "INSERT INTO identities (user_id, provider, subject) VALUES (?, 'google', 'sub-geheim')",
      )
      .run(t.anna);
    const own = t.task(t.anna, t.anna);
    const { runId, seed } = t.duel.startRun(t.actor(t.anna), { game: 'setzkasten' });
    t.db
      .prepare('UPDATE duel_runs SET log = ?, score = 4321 WHERE id = ?')
      .run('PROTOKOLLGEHEIM', runId);
    t.duel.challenge(t.actor(t.anna), { opponentId: t.jonas, stakeTaskId: own.id, runId });
    const data = contracted('AccountExport', t.privacy.exportData({ userId: t.anna }));
    expect(data.account.signInMethods).toEqual(['password', 'google']);
    const json = JSON.stringify(data);
    const emails = t.db.prepare('SELECT email FROM users WHERE id <> ?').pluck().all(t.anna);
    for (const secret of ['scrypt$', 'sub-geheim', 'PROTOKOLLGEHEIM', '4321', ...emails]) {
      expect(json).not.toContain(secret as string);
    }
    expect(json).not.toMatch(/Moves|"rounds"|"scores":\{/);
    expect(data.duels.every((d) => d.status === 'open' && d.result === null)).toBe(true);
    expect(data.duels.map((d) => d.seed)).toContain(seed);
  });

  it('AK-D-1b: nur die aktuelle WG; ohne WG leere Listen (Q-SE-3)', async () => {
    const t = await household();
    fill(t);
    const foreign = contracted('AccountExport', t.privacy.exportData({ userId: t.other }));
    expect([foreign.tasks.length, foreign.expenses.length, foreign.swaps.length]).toEqual([
      1, 0, 0,
    ]);
    t.wg.leave(t.actor(t.anna));
    const data = contracted('AccountExport', t.privacy.exportData({ userId: t.anna }));
    expect(data).toMatchObject({ wg: null, account: { role: null }, tasks: [], expenses: [] });
    expect([data.completions, data.swaps, data.duels, data.payments]).toEqual([[], [], [], []]);
    expect([data.absences, data.shoppingItems]).toEqual([[], []]);
  });
});

/** Fehlerstatus und -code eines abgelehnten Versprechens. */
const rejected = (call: Promise<unknown>) =>
  call.then(
    () => {
      throw new Error('Es wurde kein Fehler geworfen');
    },
    (error: unknown) =>
      failure(() => {
        throw error;
      }),
  );

describe('Konto löschen (US-D-2)', () => {
  const users = (t: Household) => t.db.prepare('SELECT * FROM users ORDER BY id').all();

  it('AK-D-2a: falsches Passwort 403 ohne jede Änderung, ohne Bestätigung 400', async () => {
    const t = await household();
    fill(t);
    const before = [users(t), t.privacy.exportData({ userId: t.anna })];
    const remove = (input: object) => t.privacy.deleteAccount({ userId: t.anna }, input);
    expect(await rejected(remove({ password: 'falsch-falsch' }))).toEqual([403, 'PASSWORT_FALSCH']);
    for (const input of [{}, { password: '' }, { confirm: 'LÖSCHEN' }]) {
      expect(await rejected(remove(input))).toEqual([400, 'BESTAETIGUNG_FEHLT']);
    }
    expect([users(t), t.privacy.exportData({ userId: t.anna })]).toEqual(before);
  });

  it('AK-D-2b: Konto ohne Passwort nur mit dem Wort „LÖSCHEN“', async () => {
    const t = await household();
    t.db.prepare('UPDATE users SET password_hash = NULL WHERE id = ?').run(t.jonas);
    t.db
      .prepare("INSERT INTO identities (user_id, provider, subject) VALUES (?, 'apple', 'sub-1')")
      .run(t.jonas);
    const remove = (input: object) => t.privacy.deleteAccount({ userId: t.jonas }, input);
    for (const input of [{}, { confirm: 'löschen' }, { password: PASSWORD }]) {
      expect(await rejected(remove(input))).toEqual([400, 'BESTAETIGUNG_FEHLT']);
    }
    await remove({ confirm: 'LÖSCHEN' });
    expect(t.db.prepare('SELECT COUNT(*) FROM identities').pluck().get()).toBe(0);
  });

  it('AK-D-2a: ändert sich das Passwort während der Prüfung, bricht das Löschen ab', async () => {
    const t = await household();
    const pending = t.privacy.deleteAccount({ userId: t.anna }, { password: PASSWORD });
    t.db.prepare("UPDATE users SET password_hash = 'neu' WHERE id = ?").run(t.anna);
    expect(await rejected(pending)).toEqual([403, 'PASSWORT_FALSCH']);
    expect(t.actor(t.anna).role).toBe('admin');
  });

  it('AK-D-2a: zwei gleichzeitige Aufrufe löschen nur einmal (401)', async () => {
    const t = await household();
    const call = () => t.privacy.deleteAccount({ userId: t.anna }, { password: PASSWORD });
    const results = await Promise.allSettled([call(), call()]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const reason = results.find((r) => r.status === 'rejected')!.reason as object;
    expect(reason).toMatchObject({ status: 401 });
  });

  it('AK-D-2a: Konto wird anonym; Sitzungen, Verknüpfungen, Abwesenheiten sind weg', async () => {
    const t = await household();
    fill(t);
    t.db
      .prepare(
        `INSERT INTO sessions (user_id, token_hash, client, created_at, last_used_at, expires_at)
         VALUES (?, ?, 'web', ?, ?, ?)`,
      )
      .run(t.anna, 'a'.repeat(64), START, START, '2027-02-01T00:00:00.000Z');
    // Rest aus einer früheren WG.
    t.db
      .prepare(
        `INSERT INTO absences (wg_id, user_id, from_date, to_date, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(t.actor(t.other).wgId, t.anna, TODAY, TODAY, START);
    await t.privacy.deleteAccount({ userId: t.anna }, { password: PASSWORD });
    expect(t.db.prepare('SELECT * FROM users WHERE id = ?').get(t.anna)).toMatchObject({
      email: null,
      password_hash: null,
      display_name: 'Ehemaliges Mitglied',
      deleted_at: t.clock.now().toISOString(),
    });
    const count = (table: string) =>
      t.db.prepare(`SELECT COUNT(*) FROM ${table} WHERE user_id = ?`).pluck().get(t.anna);
    for (const table of ['sessions', 'identities', 'absences', 'duel_runs']) {
      expect(count(table)).toBe(0);
    }
  });

  it('AK-D-2c: Aufgaben wandern, offene Angebote verfallen, Jonas wird nachrücken', async () => {
    const t = await household();
    const { mine, swap, duel } = fill(t);
    await t.privacy.deleteAccount({ userId: t.anna }, { password: PASSWORD });
    const tasks = t.plan.list(t.actor(t.jonas)).tasks;
    expect(tasks.find((x) => x.id === mine.id)!.assignee.id).not.toBe(t.anna);
    const swaps = t.swap.list(t.actor(t.jonas)).history;
    expect(swaps.find((s) => s.id === swap.id)).toMatchObject({
      status: 'expired',
      from: { name: 'Ehemaliges Mitglied', former: true },
    });
    expect(t.duel.list(t.actor(t.mira)).history).toMatchObject([
      { id: duel.id, status: 'expired' },
    ]);
    expect(t.actor(t.jonas).role).toBe('admin');
  });

  it('AK-D-2c: Ausgaben, Zahlungen und Erledigtes bleiben, die Salden stimmen', async () => {
    const t = await household();
    fill(t);
    // Nach der Zahlung ist wieder etwas offen, damit die gelöschte Person in der Abrechnung bleibt.
    t.cost.create(t.actor(t.anna), {
      amountCents: 300,
      category: 'other',
      date: TODAY,
      payerId: t.anna,
      participantIds: [t.jonas],
    });
    const before = t.settlement.get(t.actor(t.jonas));
    const totals = t.cost.stats(t.actor(t.jonas), {}).totalCents;
    await t.privacy.deleteAccount({ userId: t.anna }, { password: PASSWORD });
    const after = contracted('Settlement', t.settlement.get(t.actor(t.jonas)));
    expect(after.balances.map((b) => b.balanceCents)).toEqual(
      before.balances.map((b) => b.balanceCents),
    );
    expect(after.balances[0]!.person).toMatchObject({ name: 'Ehemaliges Mitglied', former: true });
    expect(after.payments).toHaveLength(1);
    expect(t.cost.stats(t.actor(t.jonas), {}).totalCents).toBe(totals);
    const { completions } = t.plan.listCompletions(t.actor(t.jonas), { limit: 10 });
    expect(completions[0]!.person.name).toBe('Ehemaliges Mitglied');
  });

  it('AK-D-2c: die letzte Person löscht die WG samt Daten', async () => {
    const t = await household();
    t.task(t.other, t.other);
    await t.privacy.deleteAccount({ userId: t.other }, { password: PASSWORD });
    expect(t.db.prepare('SELECT COUNT(*) FROM wgs').pluck().get()).toBe(1);
    expect(t.db.prepare('SELECT COUNT(*) FROM tasks').pluck().get()).toBe(0);
  });

  it('AK-D-2a: danach steht in keiner Tabelle mehr Name oder E-Mail (auch nicht im Rückgängig)', async () => {
    const t = await household();
    const name = 'Zacharias Ungewöhnlich';
    const email = 'zacharias.ungewoehnlich@wg.local';
    t.db
      .prepare('UPDATE users SET display_name = ?, email = ? WHERE id = ?')
      .run(name, email, t.anna);
    fill(t);
    // Jede Art von Rückgängig-Vorgang, an dem die Person beteiligt ist.
    t.wg.removeMember(t.actor(t.anna), { userId: t.mira });
    t.wg.restoreMember(t.actor(t.anna), { userId: t.mira });
    const gone = t.task(t.anna, t.anna);
    t.plan.remove(t.actor(t.anna), { taskId: gone.id });
    const [absence] = t.absence.list(t.actor(t.anna)).absences;
    t.absence.remove(t.actor(t.anna), { absenceId: absence!.id });
    await t.privacy.deleteAccount({ userId: t.anna }, { password: PASSWORD });

    const tables = t.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .pluck()
      .all() as string[];
    expect(tables).toContain('undo_operations');
    const dump = JSON.stringify(
      tables.map((table) => t.db.prepare(`SELECT * FROM "${table}"`).all()),
    );
    expect(dump).toContain('Jonas');
    expect(dump).not.toContain('Zacharias');
    expect(dump.toLowerCase()).not.toContain('ungewoehnlich');
  });
});
