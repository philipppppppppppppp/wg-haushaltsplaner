/** HTTP-Tests für /api/absences* (US-F7-1, US-F7-2) und „Wer ist weg?“ in der Übersicht. */
import { seedDemo } from '../../db/seed.js';
import { startSession } from '../../middleware/sessions.js';
import { apiApp, call, contractLog, operations, urlOf, type Person } from '../../test/apiApp.js';
import { TODAY } from '../../test/fixture.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['anwesenheit']);
const api = apiApp();
const [anna, ben, cleo] = api.household('Anna', 'Ben', 'Cleo');
const [fremd] = api.household('Fremd');
const solo = api.user('Solo');

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);
const create = (who: Person, body: object) => post(who, '/api/absences', body);
const list = async (who: Person) =>
  (await log.check(call(api, who, 'get', '/api/absences'), 200)).body;
const count = () => api.db.prepare('SELECT count(*) FROM absences').pluck().get();

/** Trägt ein (Standard: heute) und liefert die Adresse des Eintrags. */
async function absence(who: Person, from = TODAY, to = TODAY) {
  const res = await log.check(create(who, { from, to }), 201);
  return `/api/absences/${res.body.absence.id as number}`;
}

genericCases(log, ['anwesenheit']);

it('AK-A-4f: ohne WG 409 KEINE_WG', async () => {
  for (const { method, template } of operations(['anwesenheit'])) {
    await log.check(call(api, solo, method, urlOf(template)), 409, 'KEINE_WG');
  }
});

it('AK-F7-1a, AK-F7-2a: eintragen trimmt, leerer Grund heißt „Abwesend“, Aufgaben werden verteilt', async () => {
  const task = { title: 'Bad putzen', intervalDays: 7, dueDate: TODAY, assigneeId: ben!.id };
  await post(anna!, '/api/tasks', task);
  const body = { from: TODAY, to: '2027-01-02', reason: '  \u0000 ' };
  const res = await log.check(create(ben!, body), 201);
  expect(res.body).toMatchObject({ reassignedCount: 1, absence: { reason: 'Abwesend' } });
  const long = { from: TODAY, to: TODAY, reason: `  ${'🏖'.repeat(40)}  ` };
  const trimmed = await log.check(create(ben!, long), 201);
  expect(trimmed.body.absence.reason).toBe('🏖'.repeat(40));
  expect((await list(cleo!)).today).toBe(TODAY);
});

it('AK-F7-1a: ungültige Zeiträume und Felder werden am Feld erklärt, nichts wird gespeichert', async () => {
  const before = count();
  const day = { from: '2027-01-02', to: '2027-01-02' };
  const cases: [string, object, string][] = [
    ['to', { ...day, to: '2027-01-01' }, 'vor dem Beginn'],
    ['to', { ...day, to: '2028-01-03' }, '366 Tage'],
    ['from', { ...day, from: '2027-02-30' }, 'gültiges Datum'],
    ['from', { to: day.to }, 'gültiges Datum'],
    ['to', { ...day, to: 'morgen' }, 'gültiges Datum'],
    ['to', { ...day, to: '2'.repeat(50_000) }, 'gültiges Datum'],
    ['reason', { ...day, reason: 'x'.repeat(41) }, '40 Zeichen'],
    ['reason', { ...day, reason: ' '.repeat(50_000) }, '40 Zeichen'],
    ['userId', { ...day, userId: '1' }, 'Person'],
    ['userId', { ...day, userId: 0 }, 'Person'],
    ['wgId', { ...day, wgId: 1 }, 'nicht'],
  ];
  for (const [field, body, part] of cases) {
    const res = await log.check(create(anna!, body), 400, 'UNGUELTIGE_EINGABE');
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
    expect(res.body.error.fields[field]).toContain(part);
  }
  expect(count()).toBe(before);
});

it('AK-F7-1b: für andere nur Admins, fremde Personen gibt es nicht', async () => {
  const day = { from: TODAY, to: TODAY };
  await log.check(create(ben!, { ...day, userId: cleo!.id }), 403, 'NICHT_BERECHTIGT');
  await log.check(create(anna!, { ...day, userId: cleo!.id }), 201);
  await log.check(create(anna!, { ...day, userId: fremd!.id }), 404, 'NICHT_GEFUNDEN');
});

it('AK-F7-1c: löschen darf nur die Person oder ein Admin, mit Rückgängig', async () => {
  const own = await absence(ben!);
  await log.check(call(api, cleo!, 'delete', own), 403, 'NICHT_BERECHTIGT');
  const deleted = await log.check(call(api, ben!, 'delete', own).send({}), 200);
  expect(deleted.body.undoUntil).toBeDefined();
  await log.check(call(api, ben!, 'delete', own), 404, 'NICHT_GEFUNDEN');
  await log.check(post(cleo!, `${own}/restore`), 403, 'NUR_URHEBER_ODER_ADMIN');
  await log.check(post(ben!, `${own}/restore`), 200);
  await log.check(post(ben!, `${own}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
  await log.check(call(api, anna!, 'delete', own), 200);
  api.clock.advance(11);
  await log.check(post(anna!, `${own}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
});

it('Q-SE-3: Abwesenheiten einer anderen WG sind 404 und unsichtbar', async () => {
  const own = await absence(ben!);
  await log.check(call(api, fremd!, 'delete', own), 404, 'NICHT_GEFUNDEN');
  await log.check(post(fremd!, `${own}/restore`), 404, 'NICHT_GEFUNDEN');
  await log.check(call(api, ben!, 'delete', own), 200);
  await log.check(post(fremd!, `${own}/restore`), 404, 'NICHT_GEFUNDEN');
  expect((await list(fremd!)).absences).toEqual([]);
  const overview = await call(api, fremd!, 'get', '/api/overview');
  expect(overview.body.absences).toEqual([]);
});

it('AK-F1-2d: die Übersicht zeigt laufende Abwesenheiten und die der nächsten 14 Tage', async () => {
  const [dora] = api.household('Dora');
  // Heute ist der 26.12.2026, der 14. Tag danach der 09.01.2027.
  await absence(dora!, '2026-12-01', '2026-12-25');
  await absence(dora!, '2026-12-01', TODAY);
  await absence(dora!, '2027-01-09', '2027-01-20');
  await absence(dora!, '2027-01-10', '2027-01-10');
  const res = await call(api, dora!, 'get', '/api/overview');
  expect(res.body.absences.map((a: { from: string }) => a.from)).toEqual([
    '2026-12-01',
    '2027-01-09',
  ]);
});

it('Soll: mit den Demo-Daten antwortet jede Route in unter 300 ms', async () => {
  const demo = apiApp();
  const seed = await seedDemo(demo.db, { now: demo.clock.now, hashPassword: () => 'ohne' });
  const id = seed!.userIds.anna;
  const { token } = startSession(demo.db, { userId: id, client: 'native' }, demo.clock.now());
  const timed = async (method: 'get' | 'post' | 'delete', url: string, body?: object) => {
    const started = performance.now();
    const res = await call(demo, { id, token }, method, url).send(body);
    expect(performance.now() - started, `${method} ${url}`).toBeLessThan(300);
    expect(res.status).toBeLessThan(300);
    return res;
  };
  const range = { from: TODAY, to: '2027-01-02' };
  const created = await timed('post', '/api/absences', range);
  const own = `/api/absences/${created.body.absence.id as number}`;
  await timed('delete', own);
  await timed('post', `${own}/restore`);
  await timed('get', '/api/absences');
  await timed('get', '/api/overview');
  await timed('get', '/api/account/export');
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
