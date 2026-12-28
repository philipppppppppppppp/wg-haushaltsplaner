/**
 * Duell um Aufgaben: Schere-Stein-Papier oder ein Minispiel aus dem Paket spiele/
 * (US-F3-1 bis US-F3-5). Ändernde Aufrufe laufen als
 * „immediate“-Transaktion: Bei zwei gleichzeitigen Annahmen wertet genau eine aus (AK-F3-2g).
 * Keine Fehlermeldung hängt von verdeckten Zügen, Protokollen oder Punkten ab (AK-F3-1d).
 */
import type { GameId } from 'spiele';
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import {
  duelViewer,
  selectDuels,
  type DuelRow,
  type DuelView,
  type FinishedDuelView,
  type UnresolvedDuelView,
} from '../../domain/duelViews.js';
import { notFound } from '../../domain/errors.js';
import { assertMayReceive, assertOwnActiveTask } from '../../domain/handover.js';
import { listMembers, requireMember } from '../../domain/members.js';
import { expireOffersForTask } from '../../domain/offers.js';
import { requireTask, setAssignee, type TaskRecord } from '../../domain/tasks.js';
import { AppError } from '../../lib/errors.js';
import { invalid, logEntry, movesEntry, type Entry, type Stored } from './entry.js';
import { evaluate, higherScore, type Move, type Side } from '../../domain/duelRules.js';
import { unpackMoves } from '../../domain/duelMoves.js';
import { releaseRun, startRun, submitRun, type DuelRun } from './runs.js';

/** Schere-Stein-Papier mit Zügen, oder ein Minispiel mit Startlage und Protokoll. */
export type DuelInput = { opponentId: number; stakeTaskId: number } & (
  { game?: 'ssp'; moves: Move[] } | { runId: number; log?: string }
);

export type DuelPlayInput = { duelId: number; stakeTaskId: number } & Entry;

/** AK-F3-1e, AK-F3-2d: welche Seite darf was (auch Admins dürfen nicht für andere). */
const ACTING_SIDE = {
  play: 'opponentId',
  decline: 'opponentId',
  withdraw: 'challengerId',
} as const;

const notOpen = () => new AppError(409, 'DUELL_NICHT_OFFEN', 'Dieses Duell gilt nicht mehr.');

interface NewDuel {
  game: GameId | 'ssp';
  seed: number | null;
  entry: Stored;
}

/** Was die herausfordernde Person einsetzt. Bei Minispielen hält die Startlage das Ergebnis fest. */
function newDuel(db: Db, actor: Actor, input: DuelInput): NewDuel {
  if (!('runId' in input)) return { game: 'ssp', seed: null, entry: movesEntry(input) };
  return submitRun(db, actor, input);
}

/** Prüft die Eingabe der herausgeforderten Person und wertet gegen die verdeckte Seite aus. */
function judge(db: Db, duel: DuelRow, input: Entry): { entry: Stored; winner: Side | null } {
  const entry =
    duel.game === 'ssp' ? movesEntry(input) : logEntry(input, duel.game, duel.seed!);
  const hidden = db
    .prepare('SELECT challenger_moves AS moves, challenger_score AS score FROM duels WHERE id = ?')
    .get(duel.id) as { moves: string | null; score: number | null };
  const winner =
    duel.game === 'ssp'
      ? evaluate(unpackMoves(hidden.moves!), unpackMoves(entry.moves!)).winner
      : higherScore(hidden.score!, entry.score!);
  return { entry, winner };
}

export function createDuellService(db: Db, deps: Clock) {
  function view(wgId: number, duelId: number): DuelView {
    const [row] = selectDuels(db, 'WHERE d.id = ? AND d.wg_id = ?', duelId, wgId);
    return duelViewer(db, wgId)(row!);
  }

  /** Lädt das Duell und prüft in dieser Reihenfolge: WG (404), Recht (403), Zustand (409). */
  function openDuel(actor: Actor, duelId: number, action: keyof typeof ACTING_SIDE): DuelRow {
    const [row] = selectDuels(db, 'WHERE d.id = ? AND d.wg_id = ?', duelId, actor.wgId);
    if (!row) throw notFound();
    if (row[ACTING_SIDE[action]] !== actor.userId) {
      throw new AppError(
        403,
        'NICHT_BERECHTIGT',
        'Das dürfen nur die betroffenen Personen. Bitte sie darum.',
      );
    }
    if (row.status !== 'open') throw notOpen();
    return row;
  }

  /**
   * Beendet ohne Spiel. Verdeckte Züge, Protokoll und Punkte verschwinden aus dem Duell. Nach
   * Ablehnen ist die Startlage frei, nach Zurückziehen bleibt sie samt Ergebnis.
   */
  function close(actor: Actor, duelId: number, action: 'decline' | 'withdraw'): UnresolvedDuelView {
    return db
      .transaction(() => {
        const duel = openDuel(actor, duelId, action);
        if (action === 'decline' && duel.game !== 'ssp') {
          releaseRun(db, actor.wgId, duel.challengerId, duel.game);
        }
        db.prepare(
          `UPDATE duels SET status = ?, challenger_moves = NULL, challenger_log = NULL,
           challenger_score = NULL, resolved_at = ? WHERE id = ?`,
        ).run(action === 'decline' ? 'declined' : 'withdrawn', deps.now().toISOString(), duelId);
        return view(actor.wgId, duelId) as UnresolvedDuelView;
      })
      .immediate();
  }

  /** Der Einsatz der herausfordernden Person. R5 sorgt dafür, dass er noch passt. */
  function challengerStake(wgId: number, duel: DuelRow): TaskRecord {
    const stake = requireTask(db, wgId, duel.challengerTaskId);
    if (stake.assigneeId !== duel.challengerId || stake.paused) throw notOpen();
    return stake;
  }

  /** R6: Der Einsatz der Person, die gewinnt, geht an die andere. Fälligkeiten bleiben. */
  function transfer(
    winner: Side | null,
    duel: DuelRow,
    stakes: { challenger: TaskRecord; opponent: TaskRecord },
  ): void {
    if (winner === 'challenger') setAssignee(db, stakes.challenger.id, duel.opponentId);
    if (winner === 'opponent') setAssignee(db, stakes.opponent.id, duel.challengerId);
  }

  return {
    /** AK-F3-3a: offene nur für die Beteiligten, dazu die letzten 10 beendeten der WG. */
    list(actor: Actor) {
      const toView = duelViewer(db, actor.wgId);
      const open = (column: 'opponent_id' | 'challenger_id') =>
        selectDuels(
          db,
          `WHERE d.wg_id = ? AND d.status = 'open' AND d.${column} = ? ORDER BY d.id DESC`,
          actor.wgId,
          actor.userId,
        ).map(toView) as UnresolvedDuelView[];
      const history = selectDuels(
        db,
        `WHERE d.wg_id = ? AND d.status <> 'open' ORDER BY d.resolved_at DESC, d.id DESC LIMIT 10`,
        actor.wgId,
      ).map(toView);
      return { incoming: open('opponent_id'), outgoing: open('challenger_id'), history };
    },

    /** AK-F3-4b: die bestehende Startlage, sonst eine neue. */
    startRun(actor: Actor, input: { game: GameId }): DuelRun {
      return db.transaction(() => startRun(db, actor, input.game, deps.now())).immediate();
    },

    challenge(actor: Actor, input: DuelInput): UnresolvedDuelView {
      return db
        .transaction(() => {
          if (input.opponentId === actor.userId) {
            throw invalid('opponentId', 'Wähle eine andere Person als dich selbst.');
          }
          requireMember(listMembers(db, actor.wgId), input.opponentId);
          const stake = requireTask(db, actor.wgId, input.stakeTaskId);
          assertOwnActiveTask(stake, actor.userId);
          const now = deps.now();
          assertMayReceive(db, actor.wgId, [[input.opponentId, stake]], dayOf(now));
          const { game, seed, entry } = newDuel(db, actor, input);
          const id = db
            .prepare(
              `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id, game, seed,
                                  challenger_moves, challenger_log, challenger_score, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
            )
            .pluck()
            .get(
              actor.wgId,
              actor.userId,
              input.opponentId,
              stake.id,
              game,
              seed,
              entry.moves,
              entry.log,
              entry.score,
              now.toISOString(),
            ) as number;
          return view(actor.wgId, id) as UnresolvedDuelView;
        })
        .immediate();
    },

    /** Annehmen und spielen: wertet sofort aus. Bei einem Fehler wird nichts gespeichert. */
    play(actor: Actor, input: DuelPlayInput): FinishedDuelView {
      return db
        .transaction(() => {
          const duel = openDuel(actor, input.duelId, 'play');
          const stakes = {
            challenger: challengerStake(actor.wgId, duel),
            opponent: requireTask(db, actor.wgId, input.stakeTaskId),
          };
          assertOwnActiveTask(stakes.opponent, actor.userId);
          const now = deps.now();
          // AK-F3-2f: beide Richtungen prüfen, bevor etwas Verdecktes gelesen wird.
          assertMayReceive(
            db,
            actor.wgId,
            [
              [duel.opponentId, stakes.challenger],
              [duel.challengerId, stakes.opponent],
            ],
            dayOf(now),
          );
          const { entry, winner } = judge(db, duel, input);
          db.prepare(
            `UPDATE duels SET status = 'finished', opponent_task_id = ?, opponent_moves = ?,
             opponent_log = ?, opponent_score = ?, resolved_at = ? WHERE id = ?`,
          ).run(
            stakes.opponent.id,
            entry.moves,
            entry.log,
            entry.score,
            now.toISOString(),
            duel.id,
          );
          // Gegen die Startlage ist gespielt: Die nächste Herausforderung bekommt eine neue.
          if (duel.game !== 'ssp') releaseRun(db, actor.wgId, duel.challengerId, duel.game);
          transfer(winner, duel, stakes);
          // R6: auch bei Unentschieden verfällt alles andere zu beiden Einsätzen.
          expireOffersForTask(db, stakes.challenger.id, now);
          expireOffersForTask(db, stakes.opponent.id, now);
          return view(actor.wgId, duel.id) as FinishedDuelView;
        })
        .immediate();
    },

    decline(actor: Actor, input: { duelId: number }): UnresolvedDuelView {
      return close(actor, input.duelId, 'decline');
    },

    withdraw(actor: Actor, input: { duelId: number }): UnresolvedDuelView {
      return close(actor, input.duelId, 'withdraw');
    },
  };
}
