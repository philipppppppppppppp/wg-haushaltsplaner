/** HTTP-Tests für /api/wg* (US-A-4 bis US-A-6). */
import { apiApp, call, contractLog, type Person } from '../../test/apiApp.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['wg']);
const api = apiApp();
const [anna, ben, cleo] = api.household('Anna', 'Ben', 'Cleo');
const [fremd] = api.household('Fremd');

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);
const del = (who: Person, id: number) => call(api, who, 'delete', `/api/wg/members/${id}`);
const get = (who: Person) => call(api, who, 'get', '/api/wg');

genericCases(log, ['wg']);

it('AK-A-4a, AK-A-4c, AK-A-4d, AK-A-4e: gründen und mit Code beitreten', async () => {
  const founder = api.user('Dora');
  const joiner = api.user('Emil');
  const long = await log.check(
    post(founder, '/api/wg', { name: 'x'.repeat(41) }),
    400,
    'UNGUELTIGE_EINGABE',
  );
  expect(long.body.error.fields).toHaveProperty('name');
  await log.check(post(founder, '/api/wg', { name: '   ' }), 400, 'UNGUELTIGE_EINGABE');
  const created = await log.check(post(founder, '/api/wg', { name: '  WG Ahornweg ' }), 201);
  expect(created.body.name).toBe('WG Ahornweg');
  await log.check(post(founder, '/api/wg', { name: 'Zweite' }), 409, 'BEREITS_IN_WG');
  await log.check(post(joiner, '/api/wg/join', { code: '' }), 400, 'UNGUELTIGE_EINGABE');
  await log.check(post(joiner, '/api/wg/join', { code: 'FALSCH-222222' }), 404, 'CODE_UNBEKANNT');
  const code = ` ${(created.body.inviteCode as string).toLowerCase()} `;
  const joined = await log.check(post(joiner, '/api/wg/join', { code }), 200);
  expect(joined.body.members).toHaveLength(2);
  await log.check(post(joiner, '/api/wg/join', { code }), 409, 'BEREITS_IN_WG');
  await log.check(get(joiner), 200);
});

it('AK-A-5b, AK-A-5c: neuer Code und Adminrecht nur durch Admins', async () => {
  await log.check(post(ben!, '/api/wg/code'), 403, 'NUR_ADMIN');
  const renewed = await log.check(post(anna!, '/api/wg/code'), 200);
  expect((await get(anna!)).body.inviteCode).toBe(renewed.body.inviteCode);
  await log.check(post(ben!, `/api/wg/members/${cleo!.id}/admin`), 403, 'NUR_ADMIN');
  await log.check(post(anna!, `/api/wg/members/${anna!.id}/admin`), 200);
});

it('AK-A-5d, AK-A-5e: entfernen und rückgängig', async () => {
  await log.check(del(ben!, cleo!.id), 403, 'NUR_ADMIN');
  await log.check(del(anna!, anna!.id), 409, 'SELBST_ENTFERNEN');
  await log.check(del(anna!, cleo!.id), 200);
  await log.check(get(cleo!), 409, 'KEINE_WG');
  const restore = `/api/wg/members/${cleo!.id}/restore`;
  await log.check(post(ben!, restore), 403, 'NUR_ADMIN');
  await log.check(post(anna!, restore), 200);
  await log.check(post(anna!, restore), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
  await log.check(post(anna!, `/api/wg/members/${ben!.id}/restore`), 404, 'NICHT_GEFUNDEN');
});

it('Q-SE-3, AK-A-4g: Mitglieder einer anderen WG sind 404 und bleiben unverändert', async () => {
  const members = () => api.db.prepare('SELECT * FROM memberships ORDER BY id').all();
  const before = members();
  const url = `/api/wg/members/${ben!.id}`;
  await log.check(del(fremd!, ben!.id), 404, 'NICHT_GEFUNDEN');
  await log.check(post(fremd!, `${url}/admin`), 404, 'NICHT_GEFUNDEN');
  await log.check(post(fremd!, `${url}/restore`), 404, 'NICHT_GEFUNDEN');
  expect(members()).toEqual(before);
  const own = await log.check(get(fremd!), 200);
  expect(own.body.members).toHaveLength(1);
});

it('AK-A-6a, AK-A-6b: verlassen', async () => {
  const left = await log.check(post(anna!, '/api/wg/leave'), 200);
  expect(left.body.wgDeleted).toBe(false);
  await log.check(post(anna!, '/api/wg/leave'), 409, 'KEINE_WG');
});

it('AK-A-4d: zu viele falsche Codes ergeben 429', async () => {
  const limited = apiApp({ limits: true });
  const guesser = limited.user();
  const guess = () => call(limited, guesser, 'post', '/api/wg/join').send({ code: 'NEIN-222222' });
  for (let i = 0; i < 10; i += 1) await log.check(guess(), 404, 'CODE_UNBEKANNT');
  await log.check(guess(), 429, 'ZU_VIELE_VERSUCHE');
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
