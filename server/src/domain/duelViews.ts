/**
 * Aufbereitung der Duelle in die Form des API-Vertrags. Die Abfrage liest Züge und Punkte nur bei
 * gespielten Duellen, Protokolle nie: Verdecktes gelangt so in keine Antwort (AK-F3-1d).
 */
import type { GameId } from 'spiele';
import type { Db } from '../../db/database.js';
import { listMembers, personResolver, type PersonRef } from '../../domain/members.js';
import { evaluate, higherScore, type Round, type Side } from './evaluate.js';
import { unpackMoves } from './moves.js';

export type UnresolvedStatus = 'open' | 'declined' | 'withdrawn' | 'expired';

interface TaskBrief {
  id: number;
  title: string;
  dueDate: string;
}

interface DuelBase {
  id: number;
  challenger: PersonRef;
  opponent: PersonRef;
  challengerStake: TaskBrief;
  game: GameId | 'ssp';
  seed: number | null;
  createdAt: string;
}

export interface UnresolvedDuelView extends DuelBase {
  opponentStake: null;
  status: UnresolvedStatus;
  resolvedAt: string | null;
  result: null;
}

export interface DuelResultView {
  /** Punkte eines Minispiels; bei Schere-Stein-Papier null. */
  scores: { challenger: number; opponent: number } | null;
  rounds: Round[];
  challengerWins: number;
  opponentWins: number;
  winner: PersonRef | null;
  transferredTask: TaskBrief | null;
}

export interface FinishedDuelView extends DuelBase {
  opponentStake: TaskBrief;
  status: 'finished';
  resolvedAt: string;
  result: DuelResultView;
}

export type DuelView = UnresolvedDuelView | FinishedDuelView;

export interface DuelRow {
  id: number;
  challengerId: number;
  opponentId: number;
  challengerTaskId: number;
  opponentTaskId: number | null;
  status: UnresolvedStatus | 'finished';
  createdAt: string;
  resolvedAt: string | null;
  title: string;
  dueDate: string;
  opponentTitle: string | null;
  opponentDueDate: string | null;
  game: GameId | 'ssp';
  seed: number | null;
  challengerScore: number | null;
  opponentScore: number | null;
  challengerMoves: string | null;
  opponentMoves: string | null;
}

const SELECT = `
  SELECT d.id, d.challenger_id AS challengerId, d.opponent_id AS opponentId,
         d.challenger_task_id AS challengerTaskId, d.opponent_task_id AS opponentTaskId,
         d.status, d.game, d.seed, d.created_at AS createdAt, d.resolved_at AS resolvedAt,
         c.title, c.due_date AS dueDate, o.title AS opponentTitle, o.due_date AS opponentDueDate,
         CASE WHEN d.status = 'finished' THEN d.challenger_moves END AS challengerMoves,
         CASE WHEN d.status = 'finished' THEN d.opponent_moves END AS opponentMoves,
         CASE WHEN d.status = 'finished' THEN d.challenger_score END AS challengerScore,
         CASE WHEN d.status = 'finished' THEN d.opponent_score END AS opponentScore
  FROM duels d
  JOIN tasks c ON c.id = d.challenger_task_id
  LEFT JOIN tasks o ON o.id = d.opponent_task_id`;

export function selectDuels(db: Db, tail: string, ...params: unknown[]): DuelRow[] {
  return db.prepare(`${SELECT} ${tail}`).all(...params) as DuelRow[];
}

type Outcome = Omit<DuelResultView, 'winner' | 'transferredTask'> & { winner: Side | null };

/** Bei Minispielen zählen nur die Punkte: keine Runden, keine gewonnenen Runden. */
function outcomeOf(row: DuelRow): Outcome {
  if (row.game === 'ssp') {
    const moves = [unpackMoves(row.challengerMoves!), unpackMoves(row.opponentMoves!)] as const;
    return { scores: null, ...evaluate(...moves) };
  }
  const scores = { challenger: row.challengerScore!, opponent: row.opponentScore! };
  const winner = higherScore(scores.challenger, scores.opponent);
  return { scores, rounds: [], challengerWins: 0, opponentWins: 0, winner };
}

/** R6: Der Einsatz der Person, die gewinnt, geht an die andere. */
function resultOf(row: DuelRow, person: (id: number) => PersonRef, stakes: [TaskBrief, TaskBrief]) {
  const { winner, ...score } = outcomeOf(row);
  const [challengerStake, opponentStake] = stakes;
  if (winner === null) return { ...score, winner: null, transferredTask: null };
  return winner === 'challenger'
    ? { ...score, winner: person(row.challengerId), transferredTask: challengerStake }
    : { ...score, winner: person(row.opponentId), transferredTask: opponentStake };
}

export function duelViewer(db: Db, wgId: number): (row: DuelRow) => DuelView {
  const person = personResolver(listMembers(db, wgId));
  return (row) => {
    const challengerStake = { id: row.challengerTaskId, title: row.title, dueDate: row.dueDate };
    const base = {
      id: row.id,
      challenger: person(row.challengerId),
      opponent: person(row.opponentId),
      challengerStake,
      game: row.game,
      seed: row.seed,
      createdAt: row.createdAt,
    };
    if (row.status !== 'finished') {
      const { status, resolvedAt } = row;
      return { ...base, opponentStake: null, status, resolvedAt, result: null };
    }
    const opponentStake = {
      id: row.opponentTaskId!,
      title: row.opponentTitle!,
      dueDate: row.opponentDueDate!,
    };
    return {
      ...base,
      opponentStake,
      status: row.status,
      resolvedAt: row.resolvedAt!,
      result: resultOf(row, person, [challengerStake, opponentStake]),
    };
  };
}
