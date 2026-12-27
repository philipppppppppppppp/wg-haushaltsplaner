/**
 * Duell: Schere-Stein-Papier um Aufgaben (US-F3-1 bis US-F3-3). Ändernde Aufrufe laufen als
 * „immediate“-Transaktion: Bei zwei gleichzeitigen Annahmen wertet genau eine aus (AK-F3-2g).
 * Keine Fehlermeldung hängt von den verdeckten Zügen ab (AK-F3-1d).
 */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { notFound } from '../../domain/errors.js';
import { assertMayReceive, assertOwnActiveTask } from '../../domain/handover.js';
import { listMembers, requireMember } from '../../domain/members.js';
import { expireOffersForTask } from '../../domain/offers.js';
import { requireTask, setAssignee, type TaskRecord } from '../../domain/tasks.js';
import { AppError } from '../../lib/errors.js';
import { evaluate, isMoves, type Move, type Side } from './evaluate.js';
import { packMoves, unpackMoves } from './moves.js';
import {
  duelViewer,
  selectDuels,
  type DuelRow,
  type DuelView,
  type FinishedDuelView,
  type UnresolvedDuelView,
} from './view.js';

export interface DuelInput {
  opponentId: number;
  stakeTaskId: number;
  moves: Move[];
}

export interface DuelPlayInput {
  duelId: number;
  stakeTaskId: number;
  moves: Move[];
}

/** AK-F3-1e, AK-F3-2d: welche Seite darf was (auch Admins dürfen nicht für andere). */
const ACTING_SIDE = {
  play: 'opponentId',
  decline: 'opponentId',
  withdraw: 'challengerId',
} as const;

const invalid = (field: string, message: string) =>
  new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', { [field]: message });

const notOpen = () => new AppError(409, 'DUELL_NICHT_OFFEN', 'Dieses Duell gilt nicht mehr.');

/** AK-F3-1b: genau drei gültige Züge. Die Meldung wiederholt die Eingabe nicht. */
function assertMoves(moves: readonly Move[]): void {
  if (!isMoves(moves)) throw invalid('moves', 'Wähle für alle 3 Runden Schere, Stein oder Papier.');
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

  /** Beendet ohne Spiel. Die verdeckten Züge werden dabei gelöscht. */
  function close(actor: Actor, duelId: number, action: 'decline' | 'withdraw'): UnresolvedDuelView {
    return db
      .transaction(() => {
        openDuel(actor, duelId, action);
        db.prepare(
          'UPDATE duels SET status = ?, challenger_moves = NULL, resolved_at = ? WHERE id = ?',
        ).run(
          action === 'decline' ? 'declined' : 'withdrawn',
          deps.now().toISOString(),
          duelId,
        );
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

    challenge(actor: Actor, input: DuelInput): UnresolvedDuelView {
      return db
        .transaction(() => {
          if (input.opponentId === actor.userId) {
            throw invalid('opponentId', 'Wähle eine andere Person als dich selbst.');
          }
          assertMoves(input.moves);
          requireMember(listMembers(db, actor.wgId), input.opponentId);
          const stake = requireTask(db, actor.wgId, input.stakeTaskId);
          assertOwnActiveTask(stake, actor.userId);
          const now = deps.now();
          assertMayReceive(db, actor.wgId, [[input.opponentId, stake]], dayOf(now));
          const id = db
            .prepare(
              `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id,
                                  challenger_moves, created_at)
               VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
            )
            .pluck()
            .get(
              actor.wgId,
              actor.userId,
              input.opponentId,
              stake.id,
              packMoves(input.moves),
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
          assertMoves(input.moves);
          const stakes = {
            challenger: challengerStake(actor.wgId, duel),
            opponent: requireTask(db, actor.wgId, input.stakeTaskId),
          };
          assertOwnActiveTask(stakes.opponent, actor.userId);
          const now = deps.now();
          // AK-F3-2f: beide Richtungen prüfen, bevor die Züge gelesen werden.
          assertMayReceive(
            db,
            actor.wgId,
            [
              [duel.opponentId, stakes.challenger],
              [duel.challengerId, stakes.opponent],
            ],
            dayOf(now),
          );
          const hidden = db
            .prepare('SELECT challenger_moves FROM duels WHERE id = ?')
            .pluck()
            .get(duel.id) as string;
          db.prepare(
            `UPDATE duels SET status = 'finished', opponent_task_id = ?, opponent_moves = ?,
             resolved_at = ? WHERE id = ?`,
          ).run(stakes.opponent.id, packMoves(input.moves), now.toISOString(), duel.id);
          transfer(evaluate(unpackMoves(hidden), input.moves).winner, duel, stakes);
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
