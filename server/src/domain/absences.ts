import type { Db } from '../db/database.js';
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
