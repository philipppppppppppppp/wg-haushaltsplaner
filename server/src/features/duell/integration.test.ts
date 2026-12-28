/** Duell zusammen mit Plan, Tausch und WG auf einer echten SQLite-Datei (R5, R6, R10). */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { migrate, openDatabase } from '../../db/database.js';
import { contracted, failure, setup, TODAY } from '../../test/fixture.js';
import type { Move } from '../../domain/duelRules.js';
import { createDuellService } from './service.js';

const ROCK: Move[] = ['rock', 'rock', 'rock'];
const PAPER: Move[] = ['paper', 'paper', 'paper'];
const CLOSED = [409, 'DUELL_NICHT_OFFEN'];

let directory: string;
let file: string;
beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'wg-duell-'));
  file = path.join(directory, 'test.db');
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

function match() {
  const t = setup(file);
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const mine = t.task(anna, anna);
  const theirs = t.task(anna, jonas);
  const challenge = (by = anna, opponentId = jonas, stakeTaskId = mine.id) =>
    t.duel.challenge(t.actor(by), { opponentId, stakeTaskId, moves: ROCK }).id;
  const input = (duelId: number) => ({ duelId, stakeTaskId: theirs.id, moves: PAPER });
  const play = (duelId: number) => t.duel.play(t.actor(jonas), input(duelId));
  const status = (duelId: number) =>
    t.db.prepare('SELECT status FROM duels WHERE id = ?').pluck().get(duelId);
  const owner = (taskId: number) =>
    t.plan.list(t.actor(anna)).tasks.find((x) => x.id === taskId)!.assignee.id;
  return { ...t, anna, jonas, mira, mine, theirs, challenge, input, play, status, owner };
}

type Match = ReturnType<typeof match>;

const CHANGES: [string, (t: Match) => unknown][] = [
  ['abgehakt', (t) => t.plan.complete(t.actor(t.anna), { taskId: t.mine.id, dueDate: TODAY })],
  ['gelöscht', (t) => t.plan.remove(t.actor(t.anna), { taskId: t.mine.id })],
  ['pausiert', (t) => t.plan.update(t.actor(t.anna), { taskId: t.mine.id, paused: true })],
  ['neu zugewiesen', (t) => t.plan.update(t.actor(t.anna), { taskId: t.mine.id, assigneeId: 3 })],
  [
    'per Tausch abgegeben',
    (t) => {
      const swap = t.swap.offer(t.actor(t.anna), { taskId: t.mine.id, toUserId: t.mira });
      t.swap.accept(t.actor(t.mira), { swapId: swap.id });
    },
  ],
];

describe('Duell und Haushaltsplan (R5)', () => {
  it.each(CHANGES)('AK-F3-2g: Einsatz %s, das Duell verfällt', (_name, change) => {
    const t = match();
    const id = t.challenge();
    change(t);
    expect(t.status(id)).toBe('expired');
    expect(failure(() => t.play(id))).toEqual(CLOSED);
    const [entry] = contracted('DuelList', t.duel.list(t.actor(t.jonas))).history;
    expect(entry).toMatchObject({ id, status: 'expired', result: null });
  });

  it('nur die Fälligkeit geändert: bleibt offen, R4 gilt für den neuen Tag', () => {
    const t = match();
    const id = t.challenge();
    t.plan.update(t.actor(t.anna), { taskId: t.mine.id, dueDate: '2027-01-09' });
    expect(t.status(id)).toBe('open');
    t.away(t.jonas, '2027-01-09', '2027-01-09');
    expect(failure(() => t.play(id))).toEqual([409, 'PERSON_ABWESEND']);
  });

  it('Abhaken rückgängig öffnet das alte Duell nicht wieder', () => {
    const t = match();
    const id = t.challenge();
    const done = t.plan.complete(t.actor(t.anna), { taskId: t.mine.id, dueDate: TODAY });
    t.plan.undoCompletion(t.actor(t.anna), { completionId: done.completion.id });
    expect(t.owner(t.mine.id)).toBe(t.anna);
    expect(t.status(id)).toBe('expired');
    expect(failure(() => t.play(id))).toEqual(CLOSED);
  });

  it('Abhaken rückgängig: ein inzwischen mit der Aufgabe gestartetes Duell verfällt', () => {
    const t = match();
    const done = t.plan.complete(t.actor(t.anna), { taskId: t.mine.id, dueDate: TODAY });
    const newOwner = t.owner(t.mine.id);
    expect(newOwner).toBe(t.jonas);
    const id = t.challenge(t.jonas, t.mira);
    t.plan.undoCompletion(t.actor(t.anna), { completionId: done.completion.id });
    expect(t.status(id)).toBe('expired');
  });

  it('Löschen rückgängig öffnet das alte Duell nicht wieder', () => {
    const t = match();
    const id = t.challenge();
    t.plan.remove(t.actor(t.anna), { taskId: t.mine.id });
    t.plan.restore(t.actor(t.anna), { taskId: t.mine.id });
    expect(t.status(id)).toBe('expired');
  });
});

describe('Duell und Mitgliedschaft (R5, AK-A-5d, AK-A-6a)', () => {
  it.each([
    ['herausfordernde', 'leave', 'anna'],
    ['herausgeforderte', 'leave', 'jonas'],
    ['herausgeforderte', 'remove', 'jonas'],
  ] as const)('die %s Person geht (%s): sofort verfallen', (_side, how, who) => {
    const t = match();
    const id = t.challenge();
    if (how === 'leave') t.wg.leave(t.actor(t[who]));
    else t.wg.removeMember(t.actor(t.anna), { userId: t[who] });
    expect(t.status(id)).toBe('expired');
  });

  it('auch ohne eigene Aufgabe: die herausgeforderte Person geht', () => {
    const t = match();
    const id = t.challenge(t.anna, t.mira);
    t.wg.removeMember(t.actor(t.anna), { userId: t.mira });
    expect(t.status(id)).toBe('expired');
  });

  it('Entfernen rückgängig öffnet nichts und räumt neu entstandene Duelle ab', () => {
    const t = match();
    const old = t.challenge();
    t.wg.removeMember(t.actor(t.anna), { userId: t.jonas });
    const successor = t.owner(t.theirs.id);
    const other = successor === t.anna ? t.mira : t.anna;
    const fresh = t.challenge(successor, other, t.theirs.id);
    t.wg.restoreMember(t.actor(t.anna), { userId: t.jonas });
    expect(t.owner(t.theirs.id)).toBe(t.jonas);
    expect([t.status(old), t.status(fresh)]).toEqual(['expired', 'expired']);
  });
});

describe('Duell und Tausch (R5, R6)', () => {
  it.each([
    ['mit Sieg', PAPER],
    ['unentschieden', ROCK],
  ])('%s verfallen andere Angebote und Duelle zu beiden Einsätzen', (_name, moves) => {
    const t = match();
    const free = t.task(t.anna, t.mira);
    const offer = t.swap.offer(t.actor(t.anna), { taskId: t.mine.id, toUserId: t.mira });
    const counter = t.swap.offer(t.actor(t.mira), {
      taskId: free.id,
      toUserId: t.jonas,
      counterTaskId: t.theirs.id,
    });
    const otherMine = t.challenge(t.anna, t.mira);
    const otherTheirs = t.challenge(t.jonas, t.mira, t.theirs.id);
    const unrelated = t.challenge(t.mira, t.anna, free.id);
    const played = t.challenge();
    t.duel.play(t.actor(t.jonas), { duelId: played, stakeTaskId: t.theirs.id, moves });
    expect([played, otherMine, otherTheirs, unrelated].map(t.status)).toEqual([
      'finished',
      'expired',
      'expired',
      'open',
    ]);
    const { history } = t.swap.list(t.actor(t.anna));
    expect(history.map((s) => [s.id, s.status]).sort()).toEqual([
      [offer.id, 'expired'],
      [counter.id, 'expired'],
    ]);
  });

  it('ein abgelehntes Angebot oder Duell lässt den Plan und offene Duelle in Ruhe', () => {
    const t = match();
    const id = t.challenge();
    const offer = t.swap.offer(t.actor(t.anna), { taskId: t.mine.id, toUserId: t.mira });
    t.swap.decline(t.actor(t.mira), { swapId: offer.id });
    expect(t.status(id)).toBe('open');
  });
});

describe('Zwei gleichzeitige Annahmen (AK-F3-2g)', () => {
  it('über zwei Verbindungen wertet genau eine aus', () => {
    const t = match();
    const id = t.challenge();
    const secondDb = openDatabase(file);
    migrate(secondDb);
    secondDb.pragma('busy_timeout = 0');
    const second = createDuellService(secondDb, t.clock);
    const attempt = () => second.play(t.actor(t.jonas), t.input(id));

    // Die zweite Annahme kommt, während die erste schon geprüft hat, aber noch nicht schrieb.
    let during: unknown;
    const first = createDuellService(t.db, {
      now: () => {
        try {
          attempt();
        } catch (error) {
          during = error;
        }
        return t.clock.now();
      },
    });
    expect(first.play(t.actor(t.jonas), t.input(id)).status).toBe('finished');
    expect(during).toMatchObject({ code: 'SQLITE_BUSY' });
    // Nach dem Warten auf die Sperre sieht sie das fertige Duell.
    expect(failure(attempt)).toEqual(CLOSED);
    expect([t.owner(t.mine.id), t.owner(t.theirs.id)]).toEqual([t.anna, t.anna]);
    const revision = t.db.prepare('SELECT revision FROM tasks WHERE id = ?').pluck();
    expect(revision.get(t.theirs.id)).toBe(2);
    secondDb.close();
  });
});
