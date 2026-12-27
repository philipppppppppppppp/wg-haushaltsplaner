import { createDuellService } from '../features/duell/service.js';
import { createHaushaltsplanService } from '../features/haushaltsplan/service.js';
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
    expect([anna.incoming, anna.outgoing, anna.history]).toEqual([[], [], []]);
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
