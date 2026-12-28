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
  const send = (input: { runId: number; log?: string; stakeTaskId?: number }, who = anna) =>
    t.duel.challenge(t.actor(who), { opponentId: jonas, stakeTaskId: mine.id, ...input });
  /** Startlage holen und abschicken; eine schon gespielte ohne Protokoll. */
  const challenge = (pieces = 3) => {
    const run = start();
    const log = run.score === null ? logFor(run.seed, pieces) : undefined;
    return send({ runId: run.runId, ...(log !== undefined && { log }) });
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
  const runs = () => t.db.prepare('SELECT seed, log, score FROM duel_runs').all();
  const hidden = () =>
    t.db
      .prepare('SELECT challenger_log, challenger_score, opponent_score FROM duels')
      .raw()
      .all() as unknown[][];
  return { ...t, anna, jonas, mira, mine, theirs, start, send, challenge, play, owners, runs, hidden };
}

const NOT_FOUND = [404, 'NICHT_GEFUNDEN'];
const INVALID = [400, 'UNGUELTIGE_EINGABE'];
const RUNNING = [409, 'DUELL_LAEUFT'];
type Match = ReturnType<typeof match>;

describe('Startlage (AK-F3-4b, AK-F3-5a)', () => {
  it('dieselbe Zahl, bis dagegen gespielt wird; je Person eine eigene', () => {
    const t = match();
    const first = contracted('DuelRun', t.start());
    expect(first.score).toBeNull();
    t.clock.advance(60);
    expect(t.start()).toEqual(first);
    const other = t.start(t.jonas);
    expect(other.runId).not.toBe(first.runId);
    expect(other.seed).not.toBe(first.seed);
    expect(t.runs()).toHaveLength(2);
  });

  it('gehört nur der eigenen Person und der eigenen WG', () => {
    const t = match();
    const theirs = t.start(t.jonas);
    expect(failure(() => t.send({ runId: theirs.runId, log: '' }))).toEqual(NOT_FOUND);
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
    expect(failure(() => t.send({ runId: run.runId, log }))).toEqual(INVALID);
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
    t.duel.withdraw(t.actor(t.anna), { duelId: duel.id });
    expect(failure(() => t.challenge())).toEqual([409, 'PERSON_ABWESEND']);
  });
});

const END: [string, (t: Match, duelId: number) => unknown][] = [
  ['zurückgezogen', (t, duelId) => t.duel.withdraw(t.actor(t.anna), { duelId })],
  [
    'verfallen durch Abhaken',
    (t) => t.plan.complete(t.actor(t.anna), { taskId: t.mine.id, dueDate: '2027-01-02' }),
  ],
  [
    'verfallen durch Pausieren',
    (t) => t.plan.update(t.actor(t.anna), { taskId: t.mine.id, paused: true }),
  ],
  ['verfallen durch Austritt der anderen Person', (t) => t.wg.leave(t.actor(t.jonas))],
];

describe('Ein abgeschicktes Ergebnis gilt endgültig (AK-F3-5e)', () => {
  it.each(END)('%s: Duell ohne Protokoll, Startlage und Ergebnis bleiben', (_name, end) => {
    const t = match();
    const run = t.start();
    const duel = t.challenge(4);
    const [stored] = t.runs();
    end(t, duel.id);
    expect(t.hidden()).toEqual([[null, null, null]]);
    expect(t.runs()).toEqual([stored]);
    const again = contracted('DuelRun', t.start());
    expect(again).toEqual({ ...run, score: score(run.seed, logFor(run.seed, 4)) });
  });

  it('die nächste Herausforderung nutzt genau dieses Ergebnis, ohne neues Protokoll', () => {
    const t = match();
    const run = t.start();
    const log = logFor(run.seed, 2);
    t.duel.withdraw(t.actor(t.anna), { duelId: t.challenge(2).id });
    const better = { runId: run.runId, log: logFor(run.seed, 6) };
    expect(failure(() => t.send(better))).toEqual(INVALID);
    // Auch dasselbe oder ein leeres Protokoll wird nicht angenommen.
    expect(failure(() => t.send({ runId: run.runId, log }))).toEqual(INVALID);
    expect(failure(() => t.send({ runId: run.runId, log: '' }))).toEqual(INVALID);
    const duel = contracted('UnresolvedDuel', t.send({ runId: run.runId }));
    expect(duel.seed).toBe(run.seed);
    expect(t.hidden().at(-1)).toEqual([log, score(run.seed, log), null]);
    expect(t.play(duel, 5).result.scores!.challenger).toBe(score(run.seed, log));
  });

  it('auch nach Austritt und Wiedereintritt der herausfordernden Person', () => {
    const t = match();
    t.challenge(3);
    const before = t.runs();
    const code = t.db.prepare('SELECT invite_code FROM wgs').pluck().get() as string;
    t.wg.leave(t.actor(t.anna));
    t.wg.join({ userId: t.anna }, { code });
    expect(t.runs()).toEqual(before);
    expect(t.start().score).not.toBeNull();
  });

  it('ohne Protokoll vor dem Spielen: 400 am Feld log, nichts gespeichert', () => {
    const t = match();
    const run = t.start();
    expect(() => t.send({ runId: run.runId })).toThrow(
      expect.objectContaining({ status: 400, fields: { log: expect.any(String) } }),
    );
    expect(t.hidden()).toEqual([]);
    expect(t.start()).toEqual(run);
  });

  it('ein Fehler beim Herausfordern speichert nichts, auch nicht das Ergebnis', () => {
    const t = match();
    const run = t.start();
    const log = logFor(run.seed, 3);
    const wrongStake = { runId: run.runId, log, stakeTaskId: t.theirs.id };
    expect(failure(() => t.send(wrongStake))).toEqual([409, 'NICHT_DEINE_AUFGABE']);
    t.away(t.jonas, TODAY, TODAY);
    expect(failure(() => t.send({ runId: run.runId, log }))).toEqual([409, 'PERSON_ABWESEND']);
    expect(t.start()).toEqual(run);
    t.db.prepare('DELETE FROM absences').run();
    expect(t.send({ runId: run.runId, log }).seed).toBe(run.seed);
  });

  it('scheitert das Duell beim Speichern, bleibt die Startlage ungespielt', () => {
    const t = match();
    const run = t.start();
    t.db.exec(`CREATE TRIGGER kaputt BEFORE INSERT ON duels
      BEGIN SELECT RAISE(ABORT, 'kaputt'); END`);
    expect(() => t.challenge()).toThrow('kaputt');
    expect(t.start()).toEqual(run);
  });
});

describe('Freigeben: erst nach Spielen oder Ablehnen (AK-F3-5f)', () => {
  it.each([
    ['gespielt', (t: Match, duel: { id: number; seed: number | null }) => void t.play(duel, 2)],
    [
      'abgelehnt',
      (t: Match, duel: { id: number }) =>
        void t.duel.decline(t.actor(t.jonas), { duelId: duel.id }),
    ],
  ])('%s: neue Startlage, die alte runId ist 404', (_name, end) => {
    const t = match();
    const run = t.start();
    const theirs = t.start(t.jonas);
    end(t, t.challenge());
    expect(t.runs()).toEqual([{ seed: theirs.seed, log: null, score: null }]);
    const stakeTaskId = t.task(t.anna, t.anna).id;
    expect(failure(() => t.send({ runId: run.runId, stakeTaskId }))).toEqual(NOT_FOUND);
    const next = t.start();
    expect(next.runId).not.toBe(run.runId);
    expect(next.seed).not.toBe(run.seed);
    expect(next.score).toBeNull();
  });

  it('scheitert das Annehmen, bleibt die Startlage', () => {
    const t = match();
    const duel = t.challenge();
    const before = t.runs();
    t.away(t.jonas, TODAY, TODAY);
    expect(failure(() => t.play(duel, 2))).toEqual([409, 'PERSON_ABWESEND']);
    expect(t.runs()).toEqual(before);
  });

  it('wer nicht darf, gibt nichts frei', () => {
    const t = match();
    const duel = t.challenge();
    const before = t.runs();
    expect(failure(() => t.duel.decline(t.actor(t.anna), { duelId: duel.id }))).toEqual([
      403,
      'NICHT_BERECHTIGT',
    ]);
    expect(t.runs()).toEqual(before);
  });
});

describe('Je Person und Spiel höchstens ein offenes Duell (AK-F3-4d)', () => {
  it('weder neu starten noch ein zweites Mal herausfordern', () => {
    const t = match();
    const run = t.start();
    t.challenge();
    expect(failure(() => t.start())).toEqual(RUNNING);
    expect(failure(() => t.send({ runId: run.runId }))).toEqual(RUNNING);
    expect(failure(() => t.send({ runId: run.runId, log: logFor(run.seed, 1) }))).toEqual(RUNNING);
    const other = { opponentId: t.mira, stakeTaskId: t.task(t.anna, t.anna).id, runId: run.runId };
    expect(failure(() => t.duel.challenge(t.actor(t.anna), other))).toEqual(RUNNING);
    expect(t.hidden()).toHaveLength(1);
    // Andere Personen und Schere, Stein, Papier bleiben frei.
    expect(t.start(t.jonas).score).toBeNull();
    const moves = ['rock', 'rock', 'rock'] as const;
    for (let i = 0; i < 2; i += 1) {
      const input = { opponentId: t.jonas, stakeTaskId: t.mine.id, moves: [...moves] };
      expect(t.duel.challenge(t.actor(t.anna), input).status).toBe('open');
    }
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
    expect(run).toMatchObject({ score: null });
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
      [{ ...base, runId: run.runId }, 'log', /noch nicht gespielt/],
      [{ ...base, runId: run.runId, log: null }, 'log', /passt nicht zum Spiel/],
    ];
    for (const [body, field, message] of wrong) {
      const res = await log.check(post(anna, '/api/duels', body), 400, 'UNGUELTIGE_EINGABE');
      expect(res.body.error.fields[field]).toMatch(message);
    }

    const created = await log.check(post(anna, '/api/duels', { ...base, ...entry }), 201);
    expect(created.body).toMatchObject({ game: 'setzkasten', seed: run.seed, result: null });
    await log.check(post(anna, '/api/duels', { ...base, ...entry }), 409, 'DUELL_LAEUFT');
    await log.check(start(), 409, 'DUELL_LAEUFT');

    // Zurückgezogen: dieselbe Startlage mit festem Ergebnis, ein neues Protokoll zählt nicht.
    await log.check(post(anna, `/api/duels/${created.body.id as number}/withdraw`, {}), 200);
    const played = (await log.check(start(), 200)).body as { score: number };
    expect(played).toEqual({ ...run, score: score(run.seed, entry.log) });
    const redo = await log.check(
      post(anna, '/api/duels', { ...base, ...entry }),
      400,
      'UNGUELTIGE_EINGABE',
    );
    expect(redo.body.error.fields.log).toMatch(/schon gespielt/);
    const reused = { ...base, runId: run.runId };
    const second = await log.check(post(anna, '/api/duels', reused), 201);

    const url = `/api/duels/${second.body.id as number}/play`;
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
    await log.check(post(anna, '/api/duels', reused), 404, 'NICHT_GEFUNDEN');
  });

  it('gleichzeitige Aufrufe: eine Startlage, genau ein offenes Duell', async () => {
    const [cleo, dora] = api.household('Cleo', 'Dora') as [Person, Person];
    const starts = await Promise.all(
      [1, 2].map(() => post(cleo, '/api/duels/runs', { game: 'setzkasten' })),
    );
    expect(starts[1]!.body).toEqual(starts[0]!.body);
    const run = starts[0]!.body as { runId: number; seed: number };
    const input = {
      opponentId: dora.id,
      stakeTaskId: await task(cleo),
      runId: run.runId,
    };
    const sent = await Promise.all(
      [1, 4].map((n) => post(cleo, '/api/duels', { ...input, log: logFor(run.seed, n) })),
    );
    expect(sent.map((res) => res.status).sort()).toEqual([201, 409]);
    expect((await call(api, cleo, 'get', '/api/duels')).body.outgoing).toHaveLength(1);
  });
});
