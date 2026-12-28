/** Abwesenheiten lesen: für die Zuteilungsregeln und in der Form des API-Vertrags. */
import type { Db } from '../db/database.js';
import type { Actor } from './actor.js';
import { listMembers, personResolver, type PersonRef } from './members.js';
import { awayChecker, type AbsenceRange, type IsAway } from './presence.js';

/** Prüffunktion für die nicht gelöschten Abwesenheiten der WG ab dem Tag `since`. */
export function loadAway(db: Db, wgId: number, since: string): IsAway {
  const rows = db
    .prepare(
      `SELECT user_id AS userId, from_date AS "from", to_date AS "to" FROM absences
       WHERE wg_id = ? AND deleted_at IS NULL AND to_date >= ?`,
    )
    .all(wgId, since) as AbsenceRange[];
  return awayChecker(rows);
}

export interface AbsenceView {
  id: number;
  person: PersonRef;
  from: string;
  to: string;
  reason: string;
  canDelete: boolean;
}

/**
 * Nicht gelöschte Abwesenheiten der WG aus Sicht der handelnden Person, nach Beginn;
 * `filter` ergänzt Bedingungen.
 */
export function selectAbsences(
  db: Db,
  actor: Actor,
  filter: string,
  ...params: unknown[]
): AbsenceView[] {
  const person = personResolver(listMembers(db, actor.wgId));
  const rows = db
    .prepare(
      `SELECT id, user_id AS userId, from_date AS "from", to_date AS "to", reason FROM absences
       WHERE wg_id = ? AND deleted_at IS NULL ${filter} ORDER BY from_date, id`,
    )
    .all(actor.wgId, ...params) as (AbsenceRange & {
    id: number;
    reason: string;
  })[];
  return rows.map(({ userId, ...row }) => ({
    ...row,
    person: person(userId),
    canDelete: actor.role === 'admin' || actor.userId === userId,
  }));
}
