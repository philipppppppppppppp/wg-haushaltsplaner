/** HTTP-Tests für /api/swaps* (US-F2). */
import { apiApp, call, contractLog, type Person } from '../../test/apiApp.js';
import { TODAY } from '../../test/fixture.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['tausch']);
const api = apiApp();
const [anna, ben, cleo] = api.household('Anna', 'Ben', 'Cleo');
const [fremd] = api.household('Fremd');

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);

async function task(who: Person) {
  const input = { title: 'Bad putzen', intervalDays: 7, dueDate: TODAY, assigneeId: who.id };
  return (await post(who, '/api/tasks', input)).body.id as number;
}

async function offer(withCounter = false) {
  const taskId = await task(anna!);
  const counterTaskId = withCounter ? await task(ben!) : undefined;
  const body = { taskId, toUserId: ben!.id, ...(counterTaskId && { counterTaskId }) };
  const res = await log.check(post(anna!, '/api/swaps', body), 201);
  return { id: res.body.id as number, taskId, counterTaskId };
}

const assignee = (taskId: number) =>
  api.db.prepare('SELECT assignee_id FROM tasks WHERE id = ?').pluck().get(taskId);

genericCases(log, ['tausch']);

it('AK-F2-1a, AK-F2-2a: anbieten und annehmen, ohne und mit Gegenaufgabe', async () => {
  for (const withCounter of [false, true]) {
    const swap = await offer(withCounter);
    const res = await log.check(post(ben!, `/api/swaps/${swap.id}/accept`), 200);
    expect(res.body.status).toBe('accepted');
    expect(assignee(swap.taskId)).toBe(ben!.id);
    if (swap.counterTaskId) expect(assignee(swap.counterTaskId)).toBe(anna!.id);
  }
  const list = await log.check(call(api, anna!, 'get', '/api/swaps'), 200);
  expect(list.body.history).toHaveLength(2);
});

it('AK-F2-2b, AK-F2-2c, AK-F2-2d: ablehnen, zurückziehen, nur die richtige Seite', async () => {
  const notAllowed = 'NICHT_BERECHTIGT';
  for (const [action, who, wrong] of [
    ['decline', ben!, anna!],
    ['withdraw', anna!, ben!],
  ] as const) {
    const url = `/api/swaps/${(await offer()).id}`;
    await log.check(post(wrong, `${url}/${action}`), 403, notAllowed);
    await log.check(post(cleo!, `${url}/accept`), 403, notAllowed);
    await log.check(post(who, `${url}/${action}`), 200);
    await log.check(post(who, `${url}/${action}`), 409, 'ANGEBOT_NICHT_OFFEN');
    await log.check(post(ben!, `${url}/accept`), 409, 'ANGEBOT_NICHT_OFFEN');
  }
});

it('AK-F2-1b: fremde, pausierte oder unpassende Aufgaben', async () => {
  const own = await task(anna!);
  const other = await task(ben!);
  const third = await task(cleo!);
  const create = (body: object) => post(anna!, '/api/swaps', body);
  await log.check(create({ taskId: other, toUserId: ben!.id }), 409, 'NICHT_DEINE_AUFGABE');
  await log.check(
    create({ taskId: own, toUserId: ben!.id, counterTaskId: third }),
    409,
    'GEGENAUFGABE_PASST_NICHT',
  );
  await call(api, anna!, 'patch', `/api/tasks/${own}`).send({ paused: true });
  await log.check(create({ taskId: own, toUserId: ben!.id }), 409, 'AUFGABE_PAUSIERT');
  const self = await log.check(
    create({ taskId: own, toUserId: anna!.id }),
    400,
    'UNGUELTIGE_EINGABE',
  );
  expect(self.body.error.fields).toHaveProperty('toUserId');
  await log.check(create({ taskId: own }), 400, 'UNGUELTIGE_EINGABE');
});

it('AK-F7-2c, AK-F2-2e: an oder von Abwesenden 409, das Angebot bleibt offen', async () => {
  const swap = await offer();
  api.db
    .prepare(
      `INSERT INTO absences (wg_id, user_id, from_date, to_date, created_at)
       SELECT wg_id, user_id, ?, ?, ? FROM memberships WHERE user_id = ?`,
    )
    .run(TODAY, TODAY, api.clock.now().toISOString(), ben!.id);
  await log.check(post(ben!, `/api/swaps/${swap.id}/accept`), 409, 'PERSON_ABWESEND');
  const taskId = await task(anna!);
  await log.check(post(anna!, '/api/swaps', { taskId, toUserId: ben!.id }), 409, 'PERSON_ABWESEND');
  const list = await log.check(call(api, ben!, 'get', '/api/swaps'), 200);
  expect(list.body.incoming.map((s: { id: number }) => s.id)).toContain(swap.id);
  api.db.prepare('DELETE FROM absences').run();
});

it('Q-SE-3, AK-A-4g: Angebote, Aufgaben und Personen einer anderen WG sind 404', async () => {
  const swap = await offer();
  const status = () => api.db.prepare('SELECT status FROM swaps WHERE id = ?').pluck().get(swap.id);
  for (const action of ['accept', 'decline', 'withdraw']) {
    await log.check(post(fremd!, `/api/swaps/${swap.id}/${action}`), 404, 'NICHT_GEFUNDEN');
  }
  expect(status()).toBe('open');
  const create = (body: object) => post(fremd!, '/api/swaps', body);
  await log.check(create({ taskId: swap.taskId, toUserId: anna!.id }), 404, 'NICHT_GEFUNDEN');
  await log.check(create({ taskId: swap.taskId, toUserId: fremd!.id }), 404, 'NICHT_GEFUNDEN');
  const list = await log.check(call(api, fremd!, 'get', '/api/swaps'), 200);
  expect(list.body).toEqual({ incoming: [], outgoing: [], history: [] });
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
