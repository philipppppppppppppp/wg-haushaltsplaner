import { createAufteilungService } from '../features/aufteilung/service.js';
import { createDuellService } from '../features/duell/service.js';
import { createEinkaufService } from '../features/einkauf/service.js';
import { createHaushaltsplanService } from '../features/haushaltsplan/service.js';
import { createKostenService } from '../features/kosten/service.js';
import { createTauschService } from '../features/tausch/service.js';
import { createWgService } from '../features/wg/service.js';
import { contracted, START } from '../test/fixture.js';
import { migrate, openDatabase } from './database.js';
import { DEMO_CODE, DEMO_PASSWORD, seedDemo } from './seed.js';

const deps = {
  now: () => new Date(START),
  hashPassword: (password: string) => Promise.resolve(`attrappe:${password}`),
};

async function seeded() {
  const db = openDatabase(':memory:');
  migrate(db);
  const context = await seedDemo(db, deps);
  return { db, context: context! };
}

describe('Demo-Daten', () => {
  it('AK-A-4b: die Demo-WG hat den Code KASTANIE-7K2QXM, Anna ist Admin', async () => {
    const { db, context } = await seeded();
    const actor = { userId: context.userIds.anna, wgId: context.wgId, role: 'admin' as const };
    const wg = contracted('Wg', createWgService(db, deps).get(actor));
    expect(wg.inviteCode).toBe(DEMO_CODE);
    expect(wg.members.map((m) => m.name)).toEqual(['Anna', 'Jonas', 'Mira', 'Tim']);
    const login = db
      .prepare('SELECT email, password_hash AS hash FROM users WHERE id = ?')
      .get(actor.userId);
    expect(login).toEqual({ email: 'anna@wg.local', hash: `attrappe:${DEMO_PASSWORD}` });
  });

  it('zeigt überfällige, heutige und pausierte Aufgaben sowie Verlauf und Tausch', async () => {
    const { db, context } = await seeded();
    const actor = { userId: context.userIds.anna, wgId: context.wgId, role: 'admin' as const };
    const plan = createHaushaltsplanService(db, deps);
    const { today, tasks } = contracted('TaskList', plan.list(actor));
    expect(tasks.some((x) => x.dueDate < today && !x.paused)).toBe(true);
    expect(tasks.some((x) => x.dueDate === today)).toBe(true);
    expect(tasks.some((x) => x.paused)).toBe(true);
    contracted('CompletionList', plan.listCompletions(actor, { limit: 10 }));
    const swaps = contracted('SwapList', createTauschService(db, deps).list(actor));
    expect([swaps.incoming.length, swaps.outgoing.length, swaps.history.length]).toEqual([1, 1, 2]);
  });

  it('AK-F3-3a: ein offenes Duell von Jonas an Mira, für Anna nicht sichtbar', async () => {
    const { db, context } = await seeded();
    const duell = createDuellService(db, deps);
    const as = (userId: number) => ({ userId, wgId: context.wgId, role: 'member' as const });
    const { incoming } = contracted('DuelList', duell.list(as(context.userIds.mira)));
    expect(incoming).toMatchObject([
      { challenger: { name: 'Jonas' }, challengerStake: { title: 'Pflanzen gießen' } },
    ]);
    const anna = duell.list(as(context.userIds.anna));
    expect([anna.incoming, anna.outgoing]).toEqual([[], []]);
  });

  it('AK-F3-3a, AK-F3-5c: ein offenes und ein gespieltes Setzkasten-Duell', async () => {
    const { db, context } = await seeded();
    const duell = createDuellService(db, deps);
    const as = (userId: number) => ({ userId, wgId: context.wgId, role: 'member' as const });
    const open = contracted('DuelList', duell.list(as(context.userIds.jonas))).incoming;
    expect(open).toMatchObject([{ game: 'setzkasten', challenger: { name: 'Mira' } }]);
    const { history } = duell.list(as(context.userIds.anna));
    expect(history).toMatchObject([
      {
        game: 'setzkasten',
        result: {
          scores: { challenger: 55, opponent: 36 },
          winner: { name: 'Jonas' },
          transferredTask: { title: 'Altglas wegbringen' },
        },
      },
    ]);
    // Zieht Mira zurück, gilt ihr Ergebnis weiter.
    const mira = as(context.userIds.mira);
    duell.withdraw(mira, { duelId: open[0]!.id });
    const run = duell.startRun(mira, { game: 'setzkasten' });
    expect(run).toMatchObject({ seed: open[0]!.seed, score: expect.any(Number) });
  });

  it('AK-F4-3b, AK-F5-1a, AK-F6-1c: Ausgaben aus 6 Monaten, Zahlungen und Einkaufsliste', async () => {
    const { db, context } = await seeded();
    const actor = { userId: context.userIds.anna, wgId: context.wgId, role: 'admin' as const };
    const cost = createKostenService(db, deps);
    const page = contracted('ExpensePage', cost.list(actor, { months: 24 }));
    expect(page.months.map((m) => m.month)).toEqual([
      '2026-12',
      '2026-11',
      '2026-10',
      '2026-09',
      '2026-08',
      '2026-07',
    ]);
    expect(page.months.every((m) => m.expenses.every((e) => e.date <= context.today))).toBe(true);
    const settlement = contracted('Settlement', createAufteilungService(db, deps).get(actor));
    expect(settlement.payments).toHaveLength(8);
    expect(settlement.suggestions.length).toBeGreaterThan(0);
    const list = contracted('ShoppingList', createEinkaufService(db, deps).get(actor));
    expect(list.items.map((i) => i.name)).toEqual([
      'Hafermilch',
      'Spülmittel',
      'Tomaten',
      'Kaffeebohnen',
      'Brot',
      'Klopapier',
    ]);
    expect(list.items.filter((i) => i.inCart)).toHaveLength(2);
  });

  it('läuft ein zweites Mal ohne Änderung durch', async () => {
    const { db } = await seeded();
    await expect(seedDemo(db, deps)).resolves.toBeNull();
    expect(db.prepare('SELECT COUNT(*) FROM users').pluck().get()).toBe(4);
  });

  it('bricht in der Produktion ab (Bedrohungsmodell T19)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const db = openDatabase(':memory:');
    migrate(db);
    await expect(seedDemo(db, deps)).rejects.toThrow('Produktion');
    vi.unstubAllEnvs();
  });
});
