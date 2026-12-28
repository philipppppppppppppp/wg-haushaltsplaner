/**
 * AK-F3-1d: Solange ein Duell offen ist, hängt keine Antwort irgendeiner Route von den verdeckten
 * Zügen, Protokollen oder Punkten ab. Geprüft als Vergleich: Derselbe Ablauf mit anderer Eingabe
 * muss Zeichen für Zeichen dieselben Antworten liefern.
 */
import { canPlace, createState, encode, place, type Move, type State } from 'spiele/setzkasten';
import { apiApp, call, operations, urlOf, type Person } from '../../test/apiApp.js';
import { contract } from '../../test/contract.js';
import { TODAY } from '../../test/fixture.js';

const tags = [
  ...new Set(Object.values(contract.paths).flatMap((m) => Object.values(m).map((o) => o.tags[0]!))),
];
const SEED = 4711;

/** Alle lesenden Operationen des Vertrags; noch nicht gebaute antworten mit 404. */
const READS = operations(tags).filter((entry) => entry.method === 'get');

/** Schere-Stein-Papier mit diesen Zügen, oder Setzkasten mit so vielen gelegten Teilen. */
type Hidden = string[] | { pieces: number };

const logFor = (seed: number, pieces: number) => {
  let state = createState(seed);
  const moves: Move[] = [];
  while (moves.length < pieces) {
    const move = firstMove(state);
    state = place(state, move)!.state;
    moves.push(move);
  }
  return encode(moves);
};

function firstMove(state: State): Move {
  for (const piece of [0, 1, 2] as const) {
    for (let i = 0; i < 64; i += 1) {
      const move = { piece, column: i % 8, row: Math.floor(i / 8) };
      if (canPlace(state, move)) return move;
    }
  }
  throw new Error('Kein Zug möglich');
}

async function transcript(hidden: Hidden, finish = false) {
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
  const mini = !Array.isArray(hidden);
  const startRun = async (who: Person) => {
    const run = await send(who, 'post', '/api/duels/runs', { game: 'setzkasten' });
    return run as unknown as { runId: number; score: number | null };
  };
  /**
   * Die eigene Startlage (seed ist Zufall) wird vorab fest gesetzt, damit zwei Läufe gleich sind.
   * Eine schon gespielte wird ohne Protokoll erneut eingesetzt.
   */
  async function entry(who: Person, pieces: number) {
    const { runId, score } = await startRun(who);
    if (score !== null) return { runId };
    api.db.prepare('UPDATE duel_runs SET seed = ? WHERE id = ?').run(SEED, runId);
    return { runId, log: logFor(SEED, pieces) };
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
  const challenge = async (stakeTaskId: number) => {
    const input = mini ? await entry(anna, hidden.pieces) : { moves: hidden };
    return send(anna, 'post', '/api/duels', { opponentId: ben.id, stakeTaskId, ...input });
  };
  const duel = await challenge(first);
  const url = `/api/duels/${duel.id}`;
  const reply = mini ? { log: logFor(SEED, 2) } : { moves: ['paper', 'paper', 'paper'] };
  const play = { stakeTaskId: benTask, ...reply };
  await readAll();

  if (finish) {
    await send(ben, 'post', `${url}/play`, play);
    await readAll();
    return { answers, api, owner: anna.id };
  }

  // Startlagen, solange offen: Anna wird abgewiesen, die anderen bekommen nur ihre eigene.
  if (mini) for (const who of [anna, ben, cleo, fremd!]) await startRun(who);

  // Fehlertexte: falsche Person, falsche Eingaben, falscher Einsatz, abwesend.
  await send(anna, 'post', `${url}/play`, play);
  await send(cleo, 'post', `${url}/play`, play);
  await send(ben, 'post', `${url}/withdraw`);
  await send(fremd!, 'post', `${url}/decline`);
  await send(ben, 'post', `${url}/play`, {
    stakeTaskId: benTask,
    ...(mini ? { log: '999' } : { moves: ['rock'] }),
  });
  await send(ben, 'post', `${url}/play`, {
    stakeTaskId: benTask,
    ...(mini ? { moves: ['rock', 'rock', 'rock'] } : { log: '000' }),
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
  if (mini) for (const who of [anna, cleo, fremd!]) await startRun(who);
  return { answers, api, owner: anna.id };
}

/** Die Antworten auf die eigene Startlage: Nur sie dürfen das eigene Ergebnis enthalten. */
const isOwnRun = (answer: string, owner: number) =>
  answer.startsWith(`${owner} post /api/duels/runs `);

/**
 * Einladungscodes und frische Startlagen sind zufällig und in jedem Lauf anders. Das eigene
 * Ergebnis unterscheidet sich gewollt, aber nur in der Antwort an die eigene Person.
 */
const normalized = ({ answers, owner }: { answers: string[]; owner: number }) =>
  answers.map((answer) => {
    const same = answer
      .replaceAll(/[A-Z]+-[A-Z0-9]{6}\b/g, 'CODE')
      .replaceAll(/("runId":\d+,"game":"setzkasten","seed":)\d+/g, '$1SEED');
    return isOwnRun(answer, owner) ? same.replace(/"score":\d+/, '"score":OWN') : same;
  });

it('AK-F3-1d: keine Antwort hängt von den Zügen offener oder ungespielter Duelle ab', async () => {
  const rocks = await transcript(['rock', 'rock', 'rock']);
  const mixed = await transcript(['scissors', 'paper', 'scissors']);
  expect(normalized(mixed)).toEqual(normalized(rocks));
  expect(rocks.answers.join('\n')).not.toMatch(/rock|paper|scissors|challengerMove|_moves/);
  expect(rocks.answers.join('\n')).toContain('"status":"expired"');
  expect(rocks.api.logs.join('\n')).not.toMatch(/rock|paper|scissors/);
});

it('Gegenprobe: nach dem Spiel unterscheiden sich die Antworten', async () => {
  const rocks = await transcript(['rock', 'rock', 'rock'], true);
  const mixed = await transcript(['scissors', 'paper', 'scissors'], true);
  expect(normalized(mixed)).not.toEqual(normalized(rocks));
});

it('AK-F3-5b: ebenso hängt keine Antwort von Protokoll oder Punkten eines Minispiels ab', async () => {
  const few = await transcript({ pieces: 1 });
  const many = await transcript({ pieces: 7 });
  expect(normalized(many)).toEqual(normalized(few));
  const all = few.answers.join('\n');
  expect(all).toContain('"game":"setzkasten"');
  expect(all).toContain('"status":"expired"');
  expect(all).not.toMatch(/"scores":\{|_log|_score|challengerScore|"log":"\d/);
  expect(few.api.logs.join('\n')).not.toContain(logFor(SEED, 1));
  // Das feste Ergebnis sieht nur die eigene Person.
  const own = few.answers.filter((answer) => isOwnRun(answer, few.owner));
  expect(own.join('\n')).toMatch(/"score":\d/);
  expect(own.join('\n')).toContain('DUELL_LAEUFT');
  const others = few.answers.filter((answer) => !isOwnRun(answer, few.owner));
  expect(others.join('\n')).not.toMatch(/"score":\d/);
});

it('Gegenprobe Minispiel: nach dem Spiel unterscheiden sich die Antworten', async () => {
  const few = await transcript({ pieces: 1 }, true);
  const many = await transcript({ pieces: 7 }, true);
  expect(normalized(many)).not.toEqual(normalized(few));
  expect(many.answers.join('\n')).toContain('"scores":{');
});
