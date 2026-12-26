/** HTTP-Tests für GET /api/overview (US-F1-2) und /api/health. */
import request from 'supertest';
import { apiApp, call, contractLog, type Person } from '../test/apiApp.js';
import { TODAY } from '../test/fixture.js';
import { genericCases } from '../test/generic.js';

const log = contractLog(['uebersicht', 'health']);
const api = apiApp();
const [anna, ben] = api.household('Anna', 'Ben');
const [fremd] = api.household('Fremd');

const overview = (who: Person) => call(api, who, 'get', '/api/overview');
const post = (who: Person, url: string, body: object) => call(api, who, 'post', url).send(body);

async function task(who: Person, dueDate: string) {
  const input = { title: 'Bad putzen', intervalDays: 7, dueDate, assigneeId: who.id };
  return (await post(who, '/api/tasks', input)).body.id as number;
}

genericCases(log, ['uebersicht', 'health']);

it('AK-F1-2c: leere WG', async () => {
  const res = await log.check(overview(fremd!), 200);
  expect(res.body).toMatchObject({ wgName: 'WG Testallee', wgTaskCount: 0, myTasks: [] });
});

it('AK-F1-2a, AK-F1-2b, AK-F1-2d, AK-F2-2f: nur eigene offene Aufgaben, Kennzahlen, Anfragen', async () => {
  const overdue = await task(anna!, '2026-12-20');
  await task(anna!, TODAY);
  const paused = await task(anna!, TODAY);
  await call(api, anna!, 'patch', `/api/tasks/${paused}`).send({ paused: true });
  const theirs = await task(ben!, TODAY);
  await post(ben!, '/api/swaps', { taskId: theirs, toUserId: anna!.id });
  const before = (await log.check(overview(anna!), 200)).body;
  expect(before.stats).toEqual({ open: 2, overdue: 1, doneLast7Days: 0 });
  expect(before.myTasks.map((t: { id: number }) => t.id)[0]).toBe(overdue);
  expect([before.counts.incomingSwaps, before.wgTaskCount]).toEqual([1, 4]);
  await post(anna!, `/api/tasks/${overdue}/complete`, { dueDate: '2026-12-20' });
  const after = (await log.check(overview(anna!), 200)).body;
  expect(after.stats).toEqual({ open: 1, overdue: 0, doneLast7Days: 1 });
  expect(after.recentCompletions).toHaveLength(1);
});

it('AK-M-3b: health ohne Anmeldung', async () => {
  await log.check(request(api.app).get('/api/health'), 200);
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
