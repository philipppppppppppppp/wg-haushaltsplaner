/**
 * AK-F3-1d: Solange ein Duell offen ist, hängt keine Antwort irgendeiner Route von den verdeckten
 * Zügen ab. Geprüft als Vergleich: Derselbe Ablauf mit anderen Zügen muss Zeichen für Zeichen
 * dieselben Antworten liefern.
 */
import { apiApp, call, operations, urlOf, type Person } from '../../test/apiApp.js';
import { contract } from '../../test/contract.js';
import { TODAY } from '../../test/fixture.js';

const tags = [
  ...new Set(Object.values(contract.paths).flatMap((m) => Object.values(m).map((o) => o.tags[0]!))),
];
/** Alle lesenden Operationen des Vertrags; noch nicht gebaute antworten mit 404. */
const READS = operations(tags).filter((entry) => entry.method === 'get');

async function transcript(moves: string[], finish = false) {
  const api = apiApp();
  const people = api.household('Anna', 'Ben', 'Cleo');
  const [anna, ben, cleo] = people as [Person, Person, Person];
  const [fremd] = api.household('Fremd');
  const answers: string[] = [];

  async function send(
    who: Person,
    method: 'get' | 'post' | 'patch' | 'delete',
    url: string,
    body?: object,
  ) {
    const res = await call(api, who, method, url).send(body);
    answers.push(`${who.id} ${method} ${url} ${res.status} ${res.text}`);
    return res.body as { id: number };
  }
  async function readAll() {
    for (const who of [...people, fremd!]) {
      for (const { template } of READS) await send(who, 'get', urlOf(template));
    }
  }
  async function task(who: Person) {
    const input = {
      title: 'Bad putzen',
      intervalDays: 7,
      dueDate: TODAY,
      assigneeId: who.id,
    };
    return (await send(who, 'post', '/api/tasks', input)).id;
  }

  const stakes = [await task(anna), await task(anna), await task(ben), await task(cleo)];
  const [first, second, benTask, cleoTask] = stakes as [number, number, number, number];
  const challenge = (stakeTaskId: number) =>
    send(anna, 'post', '/api/duels', {
      opponentId: ben.id,
      stakeTaskId,
      moves,
    });
  const duel = await challenge(first);
  const url = `/api/duels/${duel.id}`;
  const play = { stakeTaskId: benTask, moves: ['paper', 'paper', 'paper'] };
  await readAll();

  if (finish) {
    await send(ben, 'post', `${url}/play`, play);
    await readAll();
    return { answers, api };
  }

  // Fehlertexte: falsche Person, falsche Eingaben, falscher Einsatz, abwesend.
  await send(anna, 'post', `${url}/play`, play);
  await send(cleo, 'post', `${url}/play`, play);
  await send(ben, 'post', `${url}/withdraw`);
  await send(fremd!, 'post', `${url}/decline`);
  await send(ben, 'post', `${url}/play`, {
    stakeTaskId: benTask,
    moves: ['rock'],
  });
  await send(ben, 'post', `${url}/play`, { ...play, stakeTaskId: cleoTask });
  await send(ben, 'post', '/api/swaps', { taskId: benTask, toUserId: anna.id });
  api.db
    .prepare(
      `INSERT INTO absences (wg_id, user_id, from_date, to_date, created_at)
       SELECT wg_id, user_id, ?, ?, ? FROM memberships WHERE user_id = ?`,
    )
    .run(TODAY, TODAY, api.clock.now().toISOString(), anna.id);
  await send(ben, 'post', `${url}/play`, play);
  api.db.prepare('DELETE FROM absences').run();
  await readAll();

  // Ende ohne Spiel: zurückgezogen, verfallen durch Abhaken, verfallen durch Entfernen.
  await send(anna, 'post', `${url}/withdraw`);
  const expiring = await challenge(second);
  await send(anna, 'post', `/api/tasks/${second}/complete`, { dueDate: TODAY });
  await send(ben, 'post', `/api/duels/${expiring.id}/play`, play);
  await challenge(first);
  await send(anna, 'delete', `/api/wg/members/${ben.id}`);
  await readAll();
  return { answers, api };
}

/** Einladungscodes sind zufällig und in jedem Lauf anders. */
const normalized = (answers: string[]) =>
  answers.map((answer) => answer.replaceAll(/[A-Z]+-[A-Z0-9]{6}\b/g, 'CODE'));

it('AK-F3-1d: keine Antwort hängt von den Zügen offener oder ungespielter Duelle ab', async () => {
  const rocks = await transcript(['rock', 'rock', 'rock']);
  const mixed = await transcript(['scissors', 'paper', 'scissors']);
  expect(normalized(mixed.answers)).toEqual(normalized(rocks.answers));
  expect(rocks.answers.join('\n')).not.toMatch(/rock|paper|scissors|challengerMove|_moves/);
  expect(rocks.answers.join('\n')).toContain('"status":"expired"');
  expect(rocks.api.logs.join('\n')).not.toMatch(/rock|paper|scissors/);
});

it('Gegenprobe: nach dem Spiel unterscheiden sich die Antworten', async () => {
  const rocks = await transcript(['rock', 'rock', 'rock'], true);
  const mixed = await transcript(['scissors', 'paper', 'scissors'], true);
  expect(normalized(mixed.answers)).not.toEqual(normalized(rocks.answers));
});
