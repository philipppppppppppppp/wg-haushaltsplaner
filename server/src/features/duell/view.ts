/**
 * Aufbereitung der Duelle in die Form des API-Vertrags. Die Abfrage liest Züge nur bei gespielten
 * Duellen: Züge offener Duelle gelangen so in keine Antwort (AK-F3-1d).
 */
import type { Db } from '../../db/database.js';
import { listMembers, personResolver, type PersonRef } from '../../domain/members.js';
import { evaluate, type Round } from './evaluate.js';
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
  createdAt: string;
}

export interface UnresolvedDuelView extends DuelBase {
  opponentStake: null;
  status: UnresolvedStatus;
  resolvedAt: string | null;
  result: null;
}

export interface DuelResultView {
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
  challengerMoves: string | null;
  opponentMoves: string | null;
}

const SELECT = `
  SELECT d.id, d.challenger_id AS challengerId, d.opponent_id AS opponentId,
         d.challenger_task_id AS challengerTaskId, d.opponent_task_id AS opponentTaskId,
         d.status, d.created_at AS createdAt, d.resolved_at AS resolvedAt,
         c.title, c.due_date AS dueDate, o.title AS opponentTitle, o.due_date AS opponentDueDate,
         CASE WHEN d.status = 'finished' THEN d.challenger_moves END AS challengerMoves,
         CASE WHEN d.status = 'finished' THEN d.opponent_moves END AS opponentMoves
  FROM duels d
  JOIN tasks c ON c.id = d.challenger_task_id
  LEFT JOIN tasks o ON o.id = d.opponent_task_id`;

export function selectDuels(db: Db, tail: string, ...params: unknown[]): DuelRow[] {
  return db.prepare(`${SELECT} ${tail}`).all(...params) as DuelRow[];
}

/** R6: Der Einsatz der Person, die gewinnt, geht an die andere. */
function resultOf(row: DuelRow, person: (id: number) => PersonRef, stakes: [TaskBrief, TaskBrief]) {
  const { winner, ...score } = evaluate(
    unpackMoves(row.challengerMoves!),
    unpackMoves(row.opponentMoves!),
  );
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
