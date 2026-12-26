/** Q-LE-1: „Mein Plan“ und WG-Plan mit 6 Personen und einem Jahr Verlauf. */
import { addDays } from '../domain/clock.js';
import { setup, TODAY } from './fixture.js';

it('Q-LE-1: die Plan-Abfragen bleiben mit 6 Personen und 1 Jahr Verlauf schnell', () => {
  const t = setup();
  const people = t.household('Anna', 'Ben', 'Clara', 'David', 'Eva', 'Finn');
  const tasks = Array.from({ length: 30 }, (_, i) => t.task(people[0]!, people[i % 6]));
  const { wgId } = t.actor(people[0]!);
  const completion = t.db.prepare(
    `INSERT INTO completions (wg_id, task_id, title, user_id, done_on, created_at)
     VALUES (?, ?, 'Verlauf', ?, ?, ?)`,
  );
  const swap = t.db.prepare(
    `INSERT INTO swaps (wg_id, from_user_id, to_user_id, task_id, status, created_at, resolved_at)
     VALUES (?, ?, ?, ?, 'declined', ?, ?)`,
  );
  t.db.transaction(() => {
    for (let day = 0; day < 365; day += 1) {
      const date = addDays(TODAY, -day);
      const at = `${date}T10:00:00.000Z`;
      for (let i = 0; i < 12; i += 1) {
        completion.run(wgId, tasks[i]!.id, people[i % 6], date, at);
      }
      swap.run(wgId, people[day % 6], people[(day + 1) % 6], tasks[day % 30]!.id, at, at);
      if (day % 7 === 0) t.away(people[day % 6]!, date, addDays(date, 3));
    }
  })();

  const actor = t.actor(people[1]!);
  const started = performance.now();
  for (let i = 0; i < 20; i += 1) {
    t.plan.list(actor);
    t.plan.listCompletions(actor, { limit: 10 });
    t.plan.getStats(actor);
    t.swap.list(actor);
    t.wg.get(actor);
  }
  // Grenze je Durchlauf weit unter den 300 ms für eine Antwort.
  expect((performance.now() - started) / 20).toBeLessThan(50);

  const plans = [
    `SELECT id FROM completions WHERE wg_id = 1 AND undone_at IS NULL
     ORDER BY done_on DESC, id DESC LIMIT 10`,
    `SELECT id FROM tasks WHERE wg_id = 1 AND deleted_at IS NULL ORDER BY paused, due_date, id`,
    `SELECT id FROM swaps WHERE wg_id = 1 AND status <> 'open'
     ORDER BY resolved_at DESC, id DESC LIMIT 10`,
  ].map((sql) => JSON.stringify(t.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all()));
  for (const plan of plans) {
    expect(plan).toContain('USING');
    expect(plan).not.toContain('TEMP B-TREE');
  }
});
