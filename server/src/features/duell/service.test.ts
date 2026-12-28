import { contracted, failure, setup, TODAY } from '../../test/fixture.js';
import type { Move } from '../../domain/duelRules.js';

const ROCK: Move[] = ['rock', 'rock', 'rock'];
const PAPER: Move[] = ['paper', 'paper', 'paper'];
const SCISSORS: Move[] = ['scissors', 'scissors', 'scissors'];
/** Unverwechselbar, damit ein Leck in einer Antwort auffällt. */
const SECRET: Move[] = ['scissors', 'paper', 'scissors'];
const MOVE_WORDS = /rock|paper|scissors|"rps"|sps/;

/** Anna (Admin) fordert Jonas heraus, Mira sieht zu. */
function match() {
  const t = setup();
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const mine = t.task(anna, anna, '2027-01-02');
  const theirs = t.task(anna, jonas, '2027-01-04');
  const challenge = (patch: object = {}) =>
    t.duel.challenge(t.actor(anna), {
      opponentId: jonas,
      stakeTaskId: mine.id,
      moves: ROCK,
      ...patch,
    });
  const play = (duelId: number, moves: Move[] = ROCK, patch: object = {}) =>
    t.duel.play(t.actor(jonas), { duelId, stakeTaskId: theirs.id, moves, ...patch });
  const owners = () => {
    const { tasks } = t.plan.list(t.actor(anna));
    return [mine.id, theirs.id].map((id) => tasks.find((x) => x.id === id)!.assignee.id);
  };
  const storedMoves = () =>
    t.db.prepare('SELECT challenger_moves, opponent_moves FROM duels').raw().all();
  return { ...t, anna, jonas, mira, mine, theirs, challenge, play, owners, storedMoves };
}

describe('Herausfordern (US-F3-1)', () => {
  it('AK-F3-2a: ein gespieltes Schere-Stein-Papier hat genau 3 Runden', () => {
    const t = match();
    const done = t.play(t.challenge().id, PAPER);
    expect(done.result.rounds).toHaveLength(3);
  });

  it('AK-F3-1a: das Duell ist offen, der Plan unverändert', () => {
    const t = match();
    const duel = contracted('UnresolvedDuel', t.challenge());
    expect(duel).toMatchObject({
      status: 'open',
      challenger: { id: t.anna },
      opponent: { id: t.jonas },
      challengerStake: { id: t.mine.id, dueDate: '2027-01-02' },
      opponentStake: null,
      result: null,
    });
    expect(t.owners()).toEqual([t.anna, t.jonas]);
  });

  it('AK-F3-1b: fremde oder pausierte Aufgabe, ich selbst, falsche Züge: kein Duell', () => {
    const t = match();
    const bad = [400, 'UNGUELTIGE_EINGABE'];
    expect(failure(() => t.challenge({ stakeTaskId: t.theirs.id }))).toEqual([
      409,
      'NICHT_DEINE_AUFGABE',
    ]);
    expect(failure(() => t.challenge({ opponentId: t.anna }))).toEqual(bad);
    expect(failure(() => t.challenge({ moves: ['rock', 'rock'] }))).toEqual(bad);
    expect(failure(() => t.challenge({ moves: [...ROCK, 'rock'] }))).toEqual(bad);
    expect(failure(() => t.challenge({ moves: ['rock', 'rock', 'well'] }))).toEqual(bad);
    expect(failure(() => t.challenge({ opponentId: 999 }))).toEqual([404, 'NICHT_GEFUNDEN']);
    expect(failure(() => t.challenge({ stakeTaskId: 999 }))).toEqual([404, 'NICHT_GEFUNDEN']);
    t.plan.update(t.actor(t.anna), { taskId: t.mine.id, paused: true });
    expect(failure(() => t.challenge())).toEqual([409, 'AUFGABE_PAUSIERT']);
    expect(t.storedMoves()).toEqual([]);
  });

  it('AK-F3-1c: nicht an Abwesende, weder heute noch am Fälligkeitstag (AK-F7-2c)', () => {
    const t = match();
    t.away(t.jonas, '2027-01-02', '2027-01-02');
    expect(() => t.challenge()).toThrow('Jonas ist gerade weg.');
    t.away(t.mira, TODAY, TODAY);
    expect(failure(() => t.challenge({ opponentId: t.mira }))).toEqual([409, 'PERSON_ABWESEND']);
    expect(t.storedMoves()).toEqual([]);
  });

  it('AK-F3-1d: solange offen, enthält keine Rückgabe und kein Fehler die Züge', () => {
    const t = match();
    const created = t.challenge({ moves: SECRET });
    const seen: unknown[] = [created];
    for (const person of [t.anna, t.jonas, t.mira]) {
      seen.push(t.duel.list(t.actor(person)), t.plan.list(t.actor(person)));
    }
    const attempts = [
      () => t.duel.play(t.actor(t.anna), { duelId: created.id, stakeTaskId: 1, moves: ROCK }),
      () => t.duel.decline(t.actor(t.mira), { duelId: created.id }),
      () => t.play(created.id, ROCK, { stakeTaskId: t.mine.id }),
      () => t.play(created.id, ROCK, { moves: ['rock'] }),
    ];
    for (const attempt of attempts) {
      try {
        attempt();
        expect.unreachable();
      } catch (error) {
        const { message, fields } = error as { message: string; fields?: object };
        seen.push({ message, fields });
      }
    }
    expect(JSON.stringify(seen)).not.toMatch(MOVE_WORDS);
    expect(t.storedMoves()).toEqual([['sps', null]]);
  });

  it('AK-F3-1d: ein Fehler beim Spielen hängt nicht davon ab, wer gewinnen würde', () => {
    const outcomes = [ROCK, PAPER, SCISSORS].map((hidden) => {
      const t = match();
      const { id } = t.challenge({ moves: hidden });
      t.away(t.anna, '2027-01-04', '2027-01-04');
      return failure(() => t.play(id));
    });
    expect(outcomes).toEqual(Array(3).fill([409, 'PERSON_ABWESEND']));
  });

  it('AK-F3-1e: nur die herausfordernde Person zieht zurück, die Züge werden gelöscht', () => {
    const t = match();
    const { id: duelId } = t.challenge();
    const forbidden = [403, 'NICHT_BERECHTIGT'];
    expect(failure(() => t.duel.withdraw(t.actor(t.jonas), { duelId }))).toEqual(forbidden);
    expect(failure(() => t.duel.withdraw(t.actor(t.mira), { duelId }))).toEqual(forbidden);
    const gone = contracted('UnresolvedDuel', t.duel.withdraw(t.actor(t.anna), { duelId }));
    expect(gone).toMatchObject({ status: 'withdrawn', result: null });
    expect(t.storedMoves()).toEqual([[null, null]]);
  });
});

describe('Annehmen, spielen, ablehnen (US-F3-2)', () => {
  it('AK-F3-2a: sofort ausgewertet, Runde für Runde beide Züge', () => {
    const t = match();
    const { id } = t.challenge({ moves: ['paper', 'rock', 'rock'] });
    const duel = contracted('FinishedDuel', t.play(id, ['scissors', 'rock', 'rock']));
    expect(duel).toMatchObject({ status: 'finished', opponentStake: { id: t.theirs.id } });
    expect(duel.result).toMatchObject({
      rounds: [
        { challengerMove: 'paper', opponentMove: 'scissors', winner: 'opponent' },
        { challengerMove: 'rock', opponentMove: 'rock', winner: null },
        { challengerMove: 'rock', opponentMove: 'rock', winner: null },
      ],
      challengerWins: 0,
      opponentWins: 1,
      winner: { id: t.jonas },
      transferredTask: { id: t.theirs.id },
    });
  });

  it.each([
    ['ich gewinne: mein Einsatz geht an Anna', PAPER, 'both anna'],
    ['Anna gewinnt: ihr Einsatz geht an mich', SCISSORS, 'both jonas'],
    ['Unentschieden: nichts ändert sich', ROCK, 'unchanged'],
  ])('AK-F3-2b: %s', (_name, moves, outcome) => {
    const t = match();
    // Anna spielt Stein: Papier von Jonas gewinnt, Schere verliert.
    const { id } = t.challenge({ moves: ROCK });
    const duel = contracted('FinishedDuel', t.play(id, moves));
    const expected = {
      'both anna': [t.anna, t.anna],
      'both jonas': [t.jonas, t.jonas],
      unchanged: [t.anna, t.jonas],
    }[outcome];
    expect(t.owners()).toEqual(expected);
    expect(duel.result.transferredTask === null).toBe(outcome === 'unchanged');
    expect(t.plan.list(t.actor(t.anna)).tasks.map((x) => x.dueDate)).toEqual([
      '2027-01-02',
      '2027-01-04',
    ]);
  });

  it('AK-F3-2d: ablehnen ändert nichts; spielen und ablehnen nur die herausgeforderte Person', () => {
    const t = match();
    const { id: duelId } = t.challenge();
    const forbidden = [403, 'NICHT_BERECHTIGT'];
    for (const other of [t.anna, t.mira]) {
      const input = { duelId, stakeTaskId: t.theirs.id, moves: ROCK };
      expect(failure(() => t.duel.play(t.actor(other), input))).toEqual(forbidden);
      expect(failure(() => t.duel.decline(t.actor(other), { duelId }))).toEqual(forbidden);
    }
    const declined = contracted('UnresolvedDuel', t.duel.decline(t.actor(t.jonas), { duelId }));
    expect(declined.status).toBe('declined');
    expect(t.owners()).toEqual([t.anna, t.jonas]);
  });

  it('AK-F3-2e: ohne eigene offene Aufgabe bleibt nur ablehnen oder warten', () => {
    const t = match();
    const { id } = t.challenge({ opponentId: t.mira });
    const input = { duelId: id, moves: ROCK };
    const playAs = (stakeTaskId: number) => () =>
      t.duel.play(t.actor(t.mira), { ...input, stakeTaskId });
    expect(failure(playAs(t.theirs.id))).toEqual([409, 'NICHT_DEINE_AUFGABE']);
    expect(failure(playAs(t.mine.id))).toEqual([409, 'NICHT_DEINE_AUFGABE']);
    const paused = t.task(t.anna, t.mira);
    t.plan.update(t.actor(t.anna), { taskId: paused.id, paused: true });
    expect(failure(playAs(paused.id))).toEqual([409, 'AUFGABE_PAUSIERT']);
    expect(t.duel.decline(t.actor(t.mira), { duelId: id }).status).toBe('declined');
  });

  it.each([
    ['die herausgeforderte Person am Fälligkeitstag des fremden Einsatzes', 'jonas', '2027-01-02'],
    ['die herausfordernde Person am Fälligkeitstag des Gegeneinsatzes', 'anna', '2027-01-04'],
    ['die herausfordernde Person heute', 'anna', TODAY],
  ] as const)('AK-F3-2f: weg ist %s: 409, offen, nichts gespeichert', (_name, who, day) => {
    const t = match();
    const { id } = t.challenge();
    t.away(t[who], day, day);
    expect(failure(() => t.play(id, PAPER))).toEqual([409, 'PERSON_ABWESEND']);
    expect(t.duel.list(t.actor(t.jonas)).incoming.map((d) => d.id)).toEqual([id]);
    expect(t.storedMoves()).toEqual([['rrr', null]]);
    expect(t.owners()).toEqual([t.anna, t.jonas]);
  });

  it('AK-F3-2g: nicht mehr offen ergibt 409, ausgewertet wird nur einmal', () => {
    const t = match();
    const { id: duelId } = t.challenge();
    t.play(duelId, PAPER);
    const closed = [409, 'DUELL_NICHT_OFFEN'];
    expect(failure(() => t.play(duelId, SCISSORS))).toEqual(closed);
    expect(failure(() => t.duel.decline(t.actor(t.jonas), { duelId }))).toEqual(closed);
    expect(failure(() => t.duel.withdraw(t.actor(t.anna), { duelId }))).toEqual(closed);
    expect(t.owners()).toEqual([t.anna, t.anna]);
    expect(t.storedMoves()).toEqual([['rrr', 'ppp']]);
  });

  it('fremde WG: 404, auch für Admins dort', () => {
    const t = match();
    const { id: duelId } = t.challenge();
    const [eve] = t.household('Eve') as [number];
    expect(failure(() => t.duel.withdraw(t.actor(eve), { duelId }))).toEqual([
      404,
      'NICHT_GEFUNDEN',
    ]);
    expect(t.duel.list(t.actor(eve))).toEqual({ incoming: [], outgoing: [], history: [] });
  });

  it('Sicherheitsnetz: passt der Einsatz wider Erwarten nicht mehr, wird nicht gespielt', () => {
    const t = match();
    const { id } = t.challenge();
    t.db.prepare('UPDATE tasks SET assignee_id = ? WHERE id = ?').run(t.mira, t.mine.id);
    expect(failure(() => t.play(id))).toEqual([409, 'DUELL_NICHT_OFFEN']);
  });
});

describe('Duelle ansehen (US-F3-3)', () => {
  it('AK-F3-3a: offene nur für die Beteiligten, die letzten 10 beendeten für alle', () => {
    const t = match();
    const closed = Array.from({ length: 11 }, () => {
      const { id } = t.challenge();
      t.clock.advance(1);
      return t.duel.decline(t.actor(t.jonas), { duelId: id }).id;
    });
    const played = t.challenge().id;
    t.clock.advance(1);
    t.play(played);
    const open = t.challenge().id;
    const mira = contracted('DuelList', t.duel.list(t.actor(t.mira)));
    expect([mira.incoming, mira.outgoing]).toEqual([[], []]);
    expect(mira.history.map((d) => d.id)).toEqual([played, ...closed.slice(2).reverse()]);
    expect(mira.history[0]!.result!.rounds).toHaveLength(3);
    expect(mira.history[1]!.result).toBeNull();
    expect(t.duel.list(t.actor(t.anna)).outgoing.map((d) => d.id)).toEqual([open]);
    expect(t.duel.list(t.actor(t.jonas)).incoming.map((d) => d.id)).toEqual([open]);
  });
});

describe('Datenbank-Einschränkungen (Migration 003)', () => {
  it.each([
    ["challenger_moves = 'rrx'", /CHECK/],
    ["challenger_moves = 'rr'", /CHECK/],
    ['challenger_moves = NULL', /CHECK/],
    ["opponent_moves = 'rrr'", /CHECK/],
    ['opponent_id = challenger_id', /CHECK/],
    ["status = 'finished', resolved_at = 'x'", /CHECK/],
    ["status = 'declined', resolved_at = 'x'", /CHECK/],
    ["status = 'weg', resolved_at = 'x'", /CHECK/],
  ])('lehnt ab: %s', (change, error) => {
    const t = match();
    t.challenge();
    expect(() => t.db.exec(`UPDATE duels SET ${change}`)).toThrow(error);
  });

  it('ein beendetes Duell lässt sich nicht wieder öffnen', () => {
    const t = match();
    t.duel.withdraw(t.actor(t.anna), { duelId: t.challenge().id });
    const reopen = "UPDATE duels SET status = 'open', resolved_at = NULL, challenger_moves = 'rrr'";
    expect(() => t.db.exec(reopen)).toThrow('beendetes Duell');
  });
});
