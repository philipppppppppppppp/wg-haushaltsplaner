/** Punkte-Duelle: Startlage, Nachspielen durch den Server, R4 bis R6 (US-F3-4, US-F3-5). */
import { canPlace, createState, encode, place, score, type Move, type State } from 'spiele/setzkasten';
import { apiApp, call, contractLog, type Person } from '../../test/apiApp.js';
import { contracted, failure, setup, TODAY } from '../../test/fixture.js';

/** Protokoll mit so vielen Zügen, jeweils der erste mögliche. */
function logFor(seed: number, pieces: number): string {
  let state: State = createState(seed);
  const moves: Move[] = [];
  const all = ([0, 1, 2] as const).flatMap((piece) =>
    Array.from({ length: 64 }, (_, i) => ({ piece, column: i % 8, row: Math.floor(i / 8) })),
  );
  while (moves.length < pieces) {
    const move = all.find((c) => canPlace(state, c))!;
    state = place(state, move)!.state;
    moves.push(move);
  }
  return encode(moves);
}

function match() {
  const t = setup();
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const mine = t.task(anna, anna, '2027-01-02');
  const theirs = t.task(anna, jonas, '2027-01-04');
  const start = (who = anna) => t.duel.startRun(t.actor(who), { game: 'setzkasten' });
  const challenge = (pieces = 3, patch: { runId?: number; log?: string } = {}) => {
    const run = start();
    const input = { runId: run.runId, log: logFor(run.seed, pieces), ...patch };
    return t.duel.challenge(t.actor(anna), { opponentId: jonas, stakeTaskId: mine.id, ...input });
  };
  const play = (duel: { id: number; seed: number | null }, pieces: number) =>
    t.duel.play(t.actor(jonas), {
      duelId: duel.id,
      stakeTaskId: theirs.id,
      log: logFor(duel.seed!, pieces),
    });
  const owners = () => {
    const { tasks } = t.plan.list(t.actor(anna));
    return [mine, theirs].map((task) => tasks.find((x) => x.id === task.id)!.assignee.id);
  };
  const runs = () => t.db.prepare('SELECT COUNT(*) FROM duel_runs').pluck().get() as number;
  const hidden = () =>
    t.db
      .prepare('SELECT challenger_log, challenger_score, opponent_score FROM duels')
      .raw()
      .all() as unknown[][];
  return { ...t, anna, jonas, mira, mine, theirs, start, challenge, play, owners, runs, hidden };
}

const NOT_FOUND = [404, 'NICHT_GEFUNDEN'];
const INVALID = [400, 'UNGUELTIGE_EINGABE'];

describe('Startlage (AK-F3-4b, AK-F3-5a)', () => {
  it('dieselbe Zahl, bis abgeschickt ist; je Person eine eigene', () => {
    const t = match();
    const first = contracted('DuelRun', t.start());
    t.clock.advance(60);
    expect(t.start()).toEqual(first);
    const other = t.start(t.jonas);
    expect(other.runId).not.toBe(first.runId);
    expect(other.seed).not.toBe(first.seed);
    expect(t.runs()).toBe(2);
  });

  it('gilt nur einmal, danach gibt es eine neue', () => {
    const t = match();
    const run = t.start();
    const duel = t.challenge();
    expect(duel).toMatchObject({ game: 'setzkasten', seed: run.seed });
    expect(t.runs()).toBe(0);
    const again = { runId: run.runId, log: logFor(run.seed, 3) };
    expect(failure(() => t.challenge(3, again))).toEqual(NOT_FOUND);
    expect(t.start().runId).not.toBe(run.runId);
  });

  it('gehört nur der eigenen Person und der eigenen WG', () => {
    const t = match();
    const theirs = t.start(t.jonas);
    expect(failure(() => t.challenge(1, { runId: theirs.runId }))).toEqual(NOT_FOUND);
    const run = t.start();
    // Anna wechselt die WG: Ihre alte Startlage gilt dort nicht.
    t.wg.leave(t.actor(t.anna));
    t.wg.create({ userId: t.anna }, { name: 'WG Zwei' });
    const [eve] = [t.addUser('Eve')];
    const code = t.db.prepare('SELECT invite_code FROM wgs ORDER BY id DESC').pluck().get();
    t.wg.join({ userId: eve! }, { code: code as string });
    const task = t.task(t.anna, t.anna);
    const input = { opponentId: eve!, stakeTaskId: task.id, runId: run.runId, log: '' };
    expect(failure(() => t.duel.challenge(t.actor(t.anna), input))).toEqual(NOT_FOUND);
    expect(t.start().runId).not.toBe(run.runId);
  });
});

describe('Punkte rechnet der Server (AK-F3-5a)', () => {
  it('aus Startlage und Protokoll', () => {
    const t = match();
    const run = t.start();
    t.challenge(5);
    const log = logFor(run.seed, 5);
    expect(t.hidden()).toEqual([[log, score(run.seed, log), null]]);
    expect(score(run.seed, log)).toBeGreaterThan(0);
  });

  it.each([
    ['unmöglicher Zug', '077077'],
    ['falsche Form', 'abc'],
    ['Leerzeichen', '0 0'],
    ['zu lang', '0'.repeat(20_001)],
  ])('%s: 400, kein Duell, die Startlage bleibt', (_name, log) => {
    const t = match();
    const run = t.start();
    expect(failure(() => t.challenge(0, { log }))).toEqual(INVALID);
    expect(t.hidden()).toEqual([]);
    expect(t.start()).toEqual(run);
  });

  it('Züge statt Protokoll und umgekehrt: 400, nichts ändert sich', () => {
    const t = match();
    const duel = t.challenge();
    const play = { duelId: duel.id, stakeTaskId: t.theirs.id };
    const moves = ['rock', 'rock', 'rock'] as const;
    expect(failure(() => t.duel.play(t.actor(t.jonas), { ...play, moves: [...moves] }))).toEqual(
      INVALID,
    );
    const ssp = t.duel.challenge(t.actor(t.anna), {
      opponentId: t.jonas,
      stakeTaskId: t.mine.id,
      moves: [...moves],
    });
    expect(failure(() => t.duel.play(t.actor(t.jonas), { ...play, duelId: ssp.id, log: '' }))).toEqual(
      INVALID,
    );
    expect(t.duel.list(t.actor(t.jonas)).incoming.map((d) => d.id)).toEqual([ssp.id, duel.id]);
  });
});

describe('Auswertung (R6, AK-F3-5c)', () => {
  it.each([
    ['mehr Punkte für Anna: ihr Einsatz geht an Jonas', 6, 2, 'challenger'],
    ['mehr Punkte für Jonas: sein Einsatz geht an Anna', 2, 6, 'opponent'],
    ['Gleichstand: alles bleibt', 4, 4, null],
  ] as const)('%s', (_name, annaPieces, jonasPieces, side) => {
    const t = match();
    const duel = t.challenge(annaPieces);
    const done = contracted('FinishedDuel', t.play(duel, jonasPieces));
    const scores = {
      challenger: score(duel.seed!, logFor(duel.seed!, annaPieces)),
      opponent: score(duel.seed!, logFor(duel.seed!, jonasPieces)),
    };
    const winner = side && { id: side === 'challenger' ? t.anna : t.jonas };
    expect(done.result).toMatchObject({ scores, rounds: [], challengerWins: 0, opponentWins: 0 });
    expect(done.result.winner).toEqual(winner && expect.objectContaining(winner));
    const expected = {
      challenger: [t.jonas, t.jonas],
      opponent: [t.anna, t.anna],
      none: [t.anna, t.jonas],
    }[side ?? 'none'];
    expect(t.owners()).toEqual(expected);
    const [entry] = t.duel.list(t.actor(t.mira)).history;
    expect(entry).toEqual(done);
  });
});

describe('R4 und R5 gelten unverändert (AK-F3-5d)', () => {
  it('wer weg ist, wird nicht herausgefordert und kann nicht annehmen', () => {
    const t = match();
    const duel = t.challenge();
    t.away(t.jonas, TODAY, TODAY);
    expect(failure(() => t.play(duel, 2))).toEqual([409, 'PERSON_ABWESEND']);
    const run = t.start();
    expect(failure(() => t.challenge())).toEqual([409, 'PERSON_ABWESEND']);
    expect(t.start()).toEqual(run);
  });

  it.each([
    ['verfällt durch Abhaken', (t: ReturnType<typeof match>) => {
      t.plan.complete(t.actor(t.anna), { taskId: t.mine.id, dueDate: '2027-01-02' });
    }],
    ['verfällt durch Austritt', (t: ReturnType<typeof match>) => void t.wg.leave(t.actor(t.jonas))],
    ['zurückgezogen', (t: ReturnType<typeof match>) => {
      t.duel.withdraw(t.actor(t.anna), { duelId: 1 });
    }],
    ['abgelehnt', (t: ReturnType<typeof match>) => {
      t.duel.decline(t.actor(t.jonas), { duelId: 1 });
    }],
  ])('%s: Protokoll und Punkte werden gelöscht', (_name, end) => {
    const t = match();
    t.challenge();
    end(t);
    expect(t.hidden()).toEqual([[null, null, null]]);
  });
});

describe('HTTP: Minispiele', () => {
  const log = contractLog(['duell']);
  const api = apiApp();
  const [anna, ben] = api.household('Anna', 'Ben') as [Person, Person];
  const post = (who: Person, url: string, body: object) =>
    call(api, who, 'post', url).send(body);
  const task = async (who: Person) => {
    const input = { title: 'Bad putzen', intervalDays: 7, dueDate: TODAY, assigneeId: who.id };
    return (await post(who, '/api/tasks', input)).body.id as number;
  };

  it('Startlage holen, herausfordern, annehmen; falsche Formen 400 auf Deutsch', async () => {
    const start = () => post(anna, '/api/duels/runs', { game: 'setzkasten' });
    const run = (await log.check(start(), 200)).body as { runId: number; seed: number };
    expect((await start()).body).toEqual(run);
    for (const game of ['ssp', 'schach', undefined]) {
      const res = await log.check(
        post(anna, '/api/duels/runs', { game }),
        400,
        'UNGUELTIGE_EINGABE',
      );
      expect(res.body.error.fields.game).toBe('Dieses Spiel kennen wir nicht.');
    }

    const stakeTaskId = await task(anna);
    const base = { opponentId: ben.id, stakeTaskId };
    const entry = { runId: run.runId, log: logFor(run.seed, 2) };
    const moves = ['rock', 'rock', 'rock'];
    const wrong: [object, string, RegExp][] = [
      [{ ...base, ...entry, moves }, 'moves', /Spielprotokoll, keine Züge/],
      [{ ...base, game: 'setzkasten', moves }, 'game', /Spielprotokoll, keine Züge/],
      [{ ...base, game: 'ssp', log: '000' }, 'log', /Züge, kein Spielprotokoll/],
      [{ ...base, ...entry, log: '999' }, 'log', /passt nicht zum Spiel/],
      [{ ...base, ...entry, log: 'x'.repeat(20_001) }, 'log', /passt nicht zum Spiel/],
      [{ ...base, runId: run.runId }, 'log', /passt nicht zum Spiel/],
    ];
    for (const [body, field, message] of wrong) {
      const res = await log.check(post(anna, '/api/duels', body), 400, 'UNGUELTIGE_EINGABE');
      expect(res.body.error.fields[field]).toMatch(message);
    }

    const created = await log.check(post(anna, '/api/duels', { ...base, ...entry }), 201);
    expect(created.body).toMatchObject({ game: 'setzkasten', seed: run.seed, result: null });
    await log.check(post(anna, '/api/duels', { ...base, ...entry }), 404, 'NICHT_GEFUNDEN');

    const url = `/api/duels/${created.body.id as number}/play`;
    const own = await task(ben);
    const res = await log.check(
      post(ben, url, { stakeTaskId: own, moves }),
      400,
      'UNGUELTIGE_EINGABE',
    );
    expect(res.body.error.fields.moves).toMatch(/Spielprotokoll, keine Züge/);
    const done = await log.check(
      post(ben, url, { stakeTaskId: own, log: logFor(run.seed, 5) }),
      200,
    );
    expect(done.body.result.winner.id).toBe(ben.id);
  });
});
