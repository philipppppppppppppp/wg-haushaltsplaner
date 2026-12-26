/** HTTP-Tests für /api/tasks* und /api/completions* (US-F1). */
import { apiApp, call, contractLog, type Person } from '../../test/apiApp.js';
import { TODAY } from '../../test/fixture.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['haushaltsplan']);
const api = apiApp();
const [anna, ben] = api.household('Anna', 'Ben');
const [fremd] = api.household('Fremd');

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);
const input = { title: '  Bad putzen ', intervalDays: 7, dueDate: TODAY };

async function newTask(who: Person, assigneeId = who.id) {
  const res = await log.check(post(who, '/api/tasks', { ...input, assigneeId }), 201);
  return res.body as { id: number; title: string; assignee: { id: number }; dueDate: string };
}

genericCases(log, ['haushaltsplan']);

it('AK-F1-1a, AK-F1-1b: anlegen mit getrimmtem Titel, mit und ohne Person', async () => {
  const chosen = await newTask(anna!, ben!.id);
  expect([chosen.title, chosen.assignee.id]).toEqual(['Bad putzen', ben!.id]);
  await log.check(post(anna!, '/api/tasks', input), 201);
  const list = await log.check(call(api, anna!, 'get', '/api/tasks'), 200);
  expect(list.body.today).toBe(TODAY);
});

it('AK-F1-1c: ungültige Eingaben melden das Feld und speichern nichts', async () => {
  const count = () => api.db.prepare('SELECT count(*) FROM tasks').pluck().get();
  const before = count();
  const cases: [object, string][] = [
    [{ ...input, title: '   ' }, 'title'],
    [{ ...input, title: 'x'.repeat(61) }, 'title'],
    [{ ...input, title: `Bad${' '.repeat(400)}` }, 'title'],
    [{ ...input, intervalDays: 5 }, 'intervalDays'],
    [{ ...input, dueDate: '2026-02-30' }, 'dueDate'],
    [{ ...input, assigneeId: '2' }, 'assigneeId'],
    [{ ...input, wgId: 2 }, 'wgId'],
  ];
  for (const [body, field] of cases) {
    const res = await log.check(post(anna!, '/api/tasks', body), 400, 'UNGUELTIGE_EINGABE');
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
  }
  expect(count()).toBe(before);
  const emoji = await log.check(
    post(anna!, '/api/tasks', { ...input, title: '🧹'.repeat(60) }),
    201,
  );
  expect([...emoji.body.title]).toHaveLength(60);
});

it('AK-F1-1d, AK-F1-4c: bearbeiten und pausieren; leerer oder falscher Patch 400', async () => {
  const task = await newTask(anna!);
  const patch = (body: object) => call(api, ben!, 'patch', `/api/tasks/${task.id}`).send(body);
  const res = await log.check(patch({ title: 'Küche', paused: true, assigneeId: ben!.id }), 200);
  expect([res.body.title, res.body.paused, res.body.assignee.id]).toEqual(['Küche', true, ben!.id]);
  await log.check(patch({}), 400, 'UNGUELTIGE_EINGABE');
  await log.check(patch({ paused: 'ja' }), 400, 'UNGUELTIGE_EINGABE');
  await log.check(patch({ assigneeId: fremd!.id }), 404, 'NICHT_GEFUNDEN');
});

it('AK-F1-3a, AK-F1-3b, AK-F1-3c, AK-F1-3e: abhaken und rückgängig', async () => {
  const task = await newTask(anna!);
  const url = `/api/tasks/${task.id}/complete`;
  await log.check(post(ben!, url, { dueDate: TODAY }), 403, 'NICHT_ZUSTAENDIG');
  await log.check(post(anna!, url, {}), 400, 'UNGUELTIGE_EINGABE');
  await log.check(post(anna!, url, { dueDate: '2026-12-01' }), 409, 'AUFGABE_VERAENDERT');
  const done = await log.check(post(anna!, url, { dueDate: TODAY }), 200);
  expect(done.body.task.assignee.id).toBe(ben!.id);

  const undo = `/api/completions/${done.body.completion.id}/undo`;
  const [, third] = [null, api.user('Cleo')];
  await log.check(post(third, undo), 409, 'KEINE_WG');
  api.db
    .prepare(
      "INSERT INTO memberships (wg_id, user_id, role, joined_at) SELECT wg_id, ?, 'member', ? FROM memberships WHERE user_id = ?",
    )
    .run(third.id, api.clock.now().toISOString(), anna!.id);
  await log.check(post(third, undo), 403, 'NUR_URHEBER_ODER_ADMIN');
  const back = await log.check(post(anna!, undo), 200);
  expect([back.body.assignee.id, back.body.dueDate]).toEqual([anna!.id, TODAY]);
  await log.check(post(anna!, undo), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
});

it('AK-F1-3f: pausierte Aufgabe lässt sich nicht abhaken', async () => {
  const task = await newTask(anna!);
  await log.check(call(api, anna!, 'patch', `/api/tasks/${task.id}`).send({ paused: true }), 200);
  await log.check(
    post(anna!, `/api/tasks/${task.id}/complete`, { dueDate: TODAY }),
    409,
    'AUFGABE_PAUSIERT',
  );
});

it('AK-F1-2d: zuletzt erledigt mit Anzahl; unsinnige Anzahl 400', async () => {
  const list = await log.check(call(api, anna!, 'get', '/api/completions?limit=1'), 200);
  expect(list.body.completions.length).toBeLessThanOrEqual(1);
  await log.check(call(api, anna!, 'get', '/api/completions'), 200);
  for (const query of ['limit=0', 'limit=51', 'limit=abc', 'limit=', 'limit=1&limit=2']) {
    await log.check(
      call(api, anna!, 'get', `/api/completions?${query}`),
      400,
      'UNGUELTIGE_EINGABE',
    );
  }
});

it('AK-F1-5a, AK-F1-5b, AK-F1-5c: löschen nur Admins, wiederherstellen innerhalb 10 Minuten', async () => {
  const task = await newTask(anna!);
  const url = `/api/tasks/${task.id}`;
  await log.check(call(api, ben!, 'delete', url), 403, 'NUR_ADMIN');
  await log.check(call(api, anna!, 'delete', url), 200);
  await log.check(post(ben!, `${url}/restore`), 403, 'NUR_URHEBER_ODER_ADMIN');
  await log.check(post(anna!, `${url}/restore`), 200);
  await log.check(post(anna!, `${url}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
  await log.check(call(api, anna!, 'delete', url), 200);
  api.clock.advance(11);
  await log.check(post(anna!, `${url}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
});

it('Q-SE-3, AK-A-4g: Aufgaben einer anderen WG sind 404 und bleiben unverändert', async () => {
  const task = await newTask(anna!);
  const done = await log.check(
    post(anna!, `/api/tasks/${task.id}/complete`, { dueDate: TODAY }),
    200,
  );
  const url = `/api/tasks/${task.id}`;
  const snapshot = () => api.db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id);
  const before = snapshot();
  const notFound = 'NICHT_GEFUNDEN';
  await log.check(call(api, fremd!, 'patch', url).send({ paused: true }), 404, notFound);
  await log.check(call(api, fremd!, 'delete', url), 404, notFound);
  await log.check(post(fremd!, `${url}/restore`), 404, notFound);
  await log.check(post(fremd!, `${url}/complete`, { dueDate: TODAY }), 404, notFound);
  await log.check(post(fremd!, `/api/completions/${done.body.completion.id}/undo`), 404, notFound);
  await log.check(post(fremd!, '/api/tasks', { ...input, assigneeId: anna!.id }), 404, notFound);
  expect(snapshot()).toEqual(before);
  const list = await log.check(call(api, fremd!, 'get', '/api/tasks'), 200);
  expect(list.body.tasks).toEqual([]);
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
