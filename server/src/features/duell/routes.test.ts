/** HTTP-Tests für /api/duels* (US-F3). */
import { apiApp, call, contractLog, type Person } from '../../test/apiApp.js';
import { TODAY } from '../../test/fixture.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['duell']);
const api = apiApp();
const [anna, ben, cleo] = api.household('Anna', 'Ben', 'Cleo');
const [fremd] = api.household('Fremd');

const ROCKS = ['rock', 'rock', 'rock'];
const PAPERS = ['paper', 'paper', 'paper'];

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);

async function task(who: Person) {
  const input = {
    title: 'Bad putzen',
    intervalDays: 7,
    dueDate: TODAY,
    assigneeId: who.id,
  };
  return (await post(who, '/api/tasks', input)).body.id as number;
}

async function challenge() {
  const stakeTaskId = await task(anna!);
  const body = { opponentId: ben!.id, stakeTaskId, moves: ROCKS };
  const res = await log.check(post(anna!, '/api/duels', body), 201);
  return {
    id: res.body.id as number,
    stakeTaskId,
    url: `/api/duels/${res.body.id as number}`,
  };
}

const assignee = (taskId: number) =>
  api.db.prepare('SELECT assignee_id FROM tasks WHERE id = ?').pluck().get(taskId);
const status = (duelId: number) =>
  api.db.prepare('SELECT status FROM duels WHERE id = ?').pluck().get(duelId);

function away(who: Person) {
  api.db
    .prepare(
      `INSERT INTO absences (wg_id, user_id, from_date, to_date, created_at)
       SELECT wg_id, user_id, ?, ?, ? FROM memberships WHERE user_id = ?`,
    )
    .run(TODAY, TODAY, api.clock.now().toISOString(), who.id);
}

genericCases(log, ['duell']);

it('AK-F3-4b, AK-F3-4d: Startlage holen; mit offener Herausforderung 409', async () => {
  // Eigene WG, damit das offene Duell die übrigen Fälle nicht berührt.
  const [eva, fritz] = api.household('Eva', 'Fritz') as [Person, Person];
  const start = () => post(eva, '/api/duels/runs', { game: 'setzkasten' });
  const { runId } = (await log.check(start(), 200)).body as { runId: number };
  const input = { opponentId: fritz.id, stakeTaskId: await task(eva), runId, log: '' };
  await log.check(post(eva, '/api/duels', input), 201);
  await log.check(start(), 409, 'DUELL_LAEUFT');
  await log.check(post(eva, '/api/duels', input), 409, 'DUELL_LAEUFT');
});

it('AK-F3-2a, AK-F3-2b: spielen wertet aus und gibt die Aufgabe weiter', async () => {
  const duel = await challenge();
  const stakeTaskId = await task(ben!);
  const res = await log.check(post(ben!, `${duel.url}/play`, { stakeTaskId, moves: PAPERS }), 200);
  expect(res.body.result).toMatchObject({
    opponentWins: 3,
    winner: { id: ben!.id },
  });
  expect([assignee(duel.stakeTaskId), assignee(stakeTaskId)]).toEqual([anna!.id, anna!.id]);
  const list = await log.check(call(api, cleo!, 'get', '/api/duels'), 200);
  expect(list.body.history[0].id).toBe(duel.id);
});

it('AK-F3-1e, AK-F3-2d: nur die richtige Seite, danach ist das Duell zu', async () => {
  const stakeTaskId = await task(ben!);
  const play = { stakeTaskId, moves: PAPERS };
  for (const [action, who, wrong] of [
    ['decline', ben!, anna!],
    ['withdraw', anna!, ben!],
  ] as const) {
    const duel = await challenge();
    await log.check(post(wrong, `${duel.url}/${action}`), 403, 'NICHT_BERECHTIGT');
    await log.check(post(cleo!, `${duel.url}/${action}`), 403, 'NICHT_BERECHTIGT');
    await log.check(post(cleo!, `${duel.url}/play`, play), 403, 'NICHT_BERECHTIGT');
    await log.check(post(anna!, `${duel.url}/play`, play), 403, 'NICHT_BERECHTIGT');
    await log.check(post(who, `${duel.url}/${action}`), 200);
    await log.check(post(who, `${duel.url}/${action}`), 409, 'DUELL_NICHT_OFFEN');
    await log.check(post(ben!, `${duel.url}/play`, play), 409, 'DUELL_NICHT_OFFEN');
  }
});

it('AK-F3-1b: falsche Züge und Einsätze werden je Feld erklärt', async () => {
  const duel = await challenge();
  const own = await task(ben!);
  const badMoves = [
    undefined,
    [],
    ['rock'],
    [...ROCKS, 'rock'],
    ['rock', 'rock', 'brunnen'],
    'rrr',
  ];
  for (const moves of badMoves) {
    for (const [who, url, body] of [
      [anna!, '/api/duels', { opponentId: ben!.id, stakeTaskId: duel.stakeTaskId, moves }],
      [ben!, `${duel.url}/play`, { stakeTaskId: own, moves }],
    ] as const) {
      const res = await log.check(post(who, url, body), 400, 'UNGUELTIGE_EINGABE');
      expect(Object.keys(res.body.error.fields)).toEqual(['moves']);
      expect(res.body.error.fields.moves).toContain('Schere, Stein oder Papier');
    }
  }
  const empty = await log.check(post(anna!, '/api/duels', {}), 400, 'UNGUELTIGE_EINGABE');
  expect(Object.keys(empty.body.error.fields)).toEqual(['opponentId', 'stakeTaskId', 'moves']);
  const self = {
    opponentId: anna!.id,
    stakeTaskId: duel.stakeTaskId,
    moves: ROCKS,
  };
  const res = await log.check(post(anna!, '/api/duels', self), 400, 'UNGUELTIGE_EINGABE');
  expect(res.body.error.fields).toHaveProperty('opponentId');
  expect(status(duel.id)).toBe('open');
});

it('AK-F3-1a, AK-F3-2a: fremder oder pausierter Einsatz wird abgelehnt', async () => {
  const duel = await challenge();
  const theirs = await task(cleo!);
  const paused = await task(anna!);
  await call(api, anna!, 'patch', `/api/tasks/${paused}`).send({
    paused: true,
  });
  const create = (stakeTaskId: number) =>
    post(anna!, '/api/duels', {
      opponentId: ben!.id,
      stakeTaskId,
      moves: ROCKS,
    });
  await log.check(create(theirs), 409, 'NICHT_DEINE_AUFGABE');
  await log.check(create(paused), 409, 'AUFGABE_PAUSIERT');
  const play = (stakeTaskId: number) =>
    post(ben!, `${duel.url}/play`, { stakeTaskId, moves: PAPERS });
  await log.check(play(theirs), 409, 'NICHT_DEINE_AUFGABE');
  const benPaused = await task(ben!);
  await call(api, ben!, 'patch', `/api/tasks/${benPaused}`).send({
    paused: true,
  });
  await log.check(play(benPaused), 409, 'AUFGABE_PAUSIERT');
  await log.check(play(999_999), 404, 'NICHT_GEFUNDEN');
  expect(status(duel.id)).toBe('open');
});

it('AK-F3-1c, AK-F3-2f: an oder von Abwesenden 409, das Duell bleibt offen', async () => {
  const duel = await challenge();
  const own = await task(ben!);
  away(ben!);
  const res = await log.check(
    post(ben!, `${duel.url}/play`, { stakeTaskId: own, moves: PAPERS }),
    409,
    'PERSON_ABWESEND',
  );
  expect(res.body.error.message).toContain('Ben');
  const stakeTaskId = await task(anna!);
  await log.check(
    post(anna!, '/api/duels', {
      opponentId: ben!.id,
      stakeTaskId,
      moves: ROCKS,
    }),
    409,
    'PERSON_ABWESEND',
  );
  expect(status(duel.id)).toBe('open');
  api.db.prepare('DELETE FROM absences').run();
});

it('Q-SE-3, AK-A-4g: Duelle, Aufgaben und Personen einer anderen WG sind 404', async () => {
  const duel = await challenge();
  const own = await task(fremd!);
  for (const action of ['decline', 'withdraw']) {
    await log.check(post(fremd!, `${duel.url}/${action}`), 404, 'NICHT_GEFUNDEN');
  }
  const play = { stakeTaskId: own, moves: PAPERS };
  await log.check(post(fremd!, `${duel.url}/play`, play), 404, 'NICHT_GEFUNDEN');
  const create = (opponentId: number, stakeTaskId: number) =>
    post(fremd!, '/api/duels', { opponentId, stakeTaskId, moves: ROCKS });
  await log.check(create(anna!.id, own), 404, 'NICHT_GEFUNDEN');
  await log.check(create(fremd!.id, own), 400, 'UNGUELTIGE_EINGABE');
  expect(status(duel.id)).toBe('open');
  const list = await log.check(call(api, fremd!, 'get', '/api/duels'), 200);
  expect(list.body).toEqual({ incoming: [], outgoing: [], history: [] });
});

it('AK-F3-3a: Übersicht und Liste zeigen offene Duelle nur den Beteiligten', async () => {
  const duel = await challenge();
  const overview = async (who: Person) => (await call(api, who, 'get', '/api/overview')).body;
  const mine = await overview(ben!);
  expect(mine.counts.incomingDuels).toBe(mine.incomingDuels.length);
  expect(mine.incomingDuels.map((d: { id: number }) => d.id)).toContain(duel.id);
  for (const who of [anna!, cleo!]) {
    expect((await overview(who)).incomingDuels).toEqual([]);
  }
  const list = await log.check(call(api, cleo!, 'get', '/api/duels'), 200);
  expect([list.body.incoming, list.body.outgoing]).toEqual([[], []]);
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
