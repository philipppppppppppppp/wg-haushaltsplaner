/**
 * Tägliches Aufräumen (docs/sicherheit/datenschutz.md): Was sich nicht mehr wiederherstellen
 * lässt, verschwindet endgültig.
 */
import type { Db } from '../db/database.js';
import type { Logger } from '../lib/logger.js';
import { UNDO_WINDOW_MS } from './undo.js';

const DAY_MS = 86_400_000;

/**
 * Rückgängig-Vorgänge (keine Namen) bleiben länger als die 10 Minuten: Ohne sie ergäbe ein zu
 * spätes „Rückgängig“ nach dem Aufräumen 404 statt 409 (R10).
 */
const UNDO_KEPT_MS = 30 * DAY_MS;

/** Weich Gelöschtes, dessen 10 Minuten um sind (R10). */
const SOFT_DELETED = [
  // Abgerechnete Artikel zählen dazu: „Abrechnen rückgängig“ ist dann ebenfalls vorbei.
  'DELETE FROM shopping_items WHERE deleted_at < ?',
  'DELETE FROM absences WHERE deleted_at < ?',
  // Anteile und Abrechnung gehen per Fremdschlüssel mit; in Salden zählte die Ausgabe nicht mehr.
  'DELETE FROM expenses WHERE deleted_at < ?',
  // Tausch und Duelle hängen per ON DELETE CASCADE an der Aufgabe: Gibt es welche, bleibt sie als
  // Teil des Verlaufs. Erledigtes behält seinen Titel auch ohne die Aufgabe.
  `DELETE FROM tasks WHERE deleted_at < ?
     AND id NOT IN (SELECT task_id FROM swaps)
     AND id NOT IN (SELECT counter_task_id FROM swaps WHERE counter_task_id IS NOT NULL)
     AND id NOT IN (SELECT challenger_task_id FROM duels)
     AND id NOT IN (SELECT opponent_task_id FROM duels WHERE opponent_task_id IS NOT NULL)`,
];

const EXPIRED = [
  'DELETE FROM sessions WHERE expires_at <= ?',
  'DELETE FROM auth_nonces WHERE expires_at <= ?',
];

export function purgeExpired(db: Db, now: Date): void {
  const before = (ms: number) => new Date(now.getTime() - ms).toISOString();
  db.transaction(() => {
    for (const sql of SOFT_DELETED) db.prepare(sql).run(before(UNDO_WINDOW_MS));
    db.prepare('DELETE FROM undo_operations WHERE created_at < ?').run(before(UNDO_KEPT_MS));
    for (const sql of EXPIRED) db.prepare(sql).run(now.toISOString());
  }).immediate();
}

/**
 * Räumt sofort und danach alle 24 Stunden auf. Ein Fehler wird geloggt und beendet nichts.
 * Liefert die Funktion zum Anhalten.
 */
export function startCleanup(db: Db, logger: Logger, now: () => Date): () => void {
  const run = () => {
    try {
      purgeExpired(db, now());
    } catch (error) {
      logger.error('Aufräumen fehlgeschlagen', { stack: (error as Error).stack });
    }
  };
  run();
  const timer = setInterval(run, DAY_MS);
  timer.unref();
  return () => clearInterval(timer);
}
