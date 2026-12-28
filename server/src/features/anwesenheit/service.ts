/** Abwesenheiten eintragen, löschen und dabei Aufgaben weitergeben (US-F7-1, US-F7-2). */
import type { Db } from '../../db/database.js';
import { selectAbsences, type AbsenceView } from '../../domain/absences.js';
import type { Actor } from '../../domain/actor.js';
import { addDays, dayOf, type Clock } from '../../domain/clock.js';
import { notFound, undoImpossible } from '../../domain/errors.js';
import { listMembers, requireMember } from '../../domain/members.js';
import { redistribute } from '../../domain/redistribute.js';
import { listTasks } from '../../domain/tasks.js';
import {
  assertMayUndo,
  assertStillUndoable,
  findUndo,
  markUndone,
  recordUndo,
  undoUntil,
} from '../../domain/undo.js';
import { AppError, type FieldErrors } from '../../lib/errors.js';
import { cleanText } from '../../lib/text.js';

export interface AbsenceInput {
  userId?: number;
  from: string;
  to: string;
  reason?: string;
}

const MAX_DAYS = 366;
const MAX_REASON = 40;
/** Länger wird gar nicht erst verarbeitet (Leerraum vor dem Trimmen eingerechnet). */
const MAX_RAW_REASON = 280;
const DEFAULT_REASON = 'Abwesend';
const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

interface Period {
  from: string;
  to: string;
}

interface AbsenceRow extends Period {
  userId: number;
  deletedAt: string | null;
}

const forbidden = () =>
  new AppError(
    403,
    'NICHT_BERECHTIGT',
    'Das dürfen nur die betroffenen Personen. Bitte sie darum.',
  );

const isDay = (value: string) =>
  DAY_SHAPE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  addDays(value, 0) === value;

/** AK-F7-1a: gültige Tage, bis ≥ von, höchstens 366 Tage (beide Grenzen zählen). */
function periodProblems({ from, to }: Period): FieldErrors {
  if (!isDay(from)) return { from: 'Bitte wähle ein gültiges Datum.' };
  if (!isDay(to)) return { to: 'Bitte wähle ein gültiges Datum.' };
  if (to < from) return { to: 'Das Ende darf nicht vor dem Beginn liegen.' };
  if (to > addDays(from, MAX_DAYS - 1)) return { to: `Wähle höchstens ${MAX_DAYS} Tage.` };
  return {};
}

/** Getrimmter Grund, leer wird „Abwesend“; null, wenn er zu lang ist. */
function cleanReason(raw = ''): string | null {
  if (raw.length > MAX_RAW_REASON) return null;
  const reason = cleanText(raw);
  return [...reason].length <= MAX_REASON ? reason || DEFAULT_REASON : null;
}

function checked(input: AbsenceInput): Period & { reason: string } {
  const reason = cleanReason(input.reason);
  const fields: FieldErrors = {
    ...periodProblems(input),
    ...(reason === null && { reason: `Gib höchstens ${MAX_REASON} Zeichen ein.` }),
  };
  if (reason === null || Object.keys(fields).length > 0) {
    throw new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', fields);
  }
  return { from: input.from, to: input.to, reason };
}

export function createAnwesenheitService(db: Db, deps: Clock) {
  function view(actor: Actor, absenceId: number): AbsenceView {
    const [absence] = selectAbsences(db, actor, 'AND id = ?', absenceId);
    if (!absence) throw notFound();
    return absence;
  }

  /** Gelöschte eingeschlossen; fremde WG gibt es nicht. */
  function findRow(wgId: number, absenceId: number): AbsenceRow | undefined {
    return db
      .prepare(
        `SELECT user_id AS userId, from_date AS "from", to_date AS "to", deleted_at AS deletedAt
         FROM absences WHERE id = ? AND wg_id = ?`,
      )
      .get(absenceId, wgId) as AbsenceRow | undefined;
  }

  /**
   * R3: Die offenen Aufgaben der Person mit Fälligkeit im Zeitraum gehen an die anderen.
   * Liefert, wie viele die Person gewechselt haben.
   */
  function handOver(wgId: number, userId: number, { from, to }: Period, now: Date): number {
    const affected = listTasks(db, wgId)
      .filter((t) => t.assigneeId === userId && !t.paused && t.dueDate >= from && t.dueDate <= to)
      .sort((a, b) => a.id - b.id);
    const others = listMembers(db, wgId)
      .map((m) => m.id)
      .filter((id) => id !== userId);
    return redistribute(db, wgId, affected, others, now).length;
  }

  return {
    /** AK-F7-1d: laufende und künftige, nach Beginn. */
    list(actor: Actor) {
      const today = dayOf(deps.now());
      return { today, absences: selectAbsences(db, actor, 'AND to_date >= ?', today) };
    },

    create(actor: Actor, input: AbsenceInput) {
      const { from, to, reason } = checked(input);
      return db
        .transaction(() => {
          const members = listMembers(db, actor.wgId);
          const target = requireMember(members, input.userId ?? actor.userId);
          if (target.id !== actor.userId && actor.role !== 'admin') throw forbidden();
          const now = deps.now();
          const id = db
            .prepare(
              `INSERT INTO absences (wg_id, user_id, from_date, to_date, reason, created_at)
               VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
            )
            .pluck()
            .get(actor.wgId, target.id, from, to, reason, now.toISOString()) as number;
          const reassignedCount = handOver(actor.wgId, target.id, { from, to }, now);
          return { absence: view(actor, id), reassignedCount };
        })
        .immediate();
    },

    /** AK-F7-1c: Aufgaben werden nicht zurückverteilt. */
    remove(actor: Actor, input: { absenceId: number }) {
      return db
        .transaction(() => {
          const absence = findRow(actor.wgId, input.absenceId);
          if (!absence || absence.deletedAt !== null) throw notFound();
          if (absence.userId !== actor.userId && actor.role !== 'admin') throw forbidden();
          const now = deps.now();
          db.prepare('UPDATE absences SET deleted_at = ? WHERE id = ?').run(
            now.toISOString(),
            input.absenceId,
          );
          recordUndo(db, {
            wgId: actor.wgId,
            kind: 'absence_delete',
            targetId: input.absenceId,
            actorId: actor.userId,
            snapshot: {},
            now,
          });
          return { undoUntil: undoUntil(now) };
        })
        .immediate();
    },

    /**
     * Verteilt erneut nach R3: Was der Person inzwischen zugefallen ist, darf sie während der
     * wieder gültigen Abwesenheit nicht behalten (AK-F7-2c).
     */
    restore(actor: Actor, input: { absenceId: number }): AbsenceView {
      return db
        .transaction(() => {
          const operation = findUndo(db, actor.wgId, 'absence_delete', input.absenceId);
          if (!operation) throw notFound();
          assertMayUndo(actor, operation.actorId);
          const now = deps.now();
          assertStillUndoable(operation, now);
          const absence = findRow(actor.wgId, input.absenceId);
          const members = listMembers(db, actor.wgId);
          if (!absence || !members.some((m) => m.id === absence.userId)) throw undoImpossible();
          db.prepare('UPDATE absences SET deleted_at = NULL WHERE id = ?').run(input.absenceId);
          handOver(actor.wgId, absence.userId, absence, now);
          markUndone(db, operation.id, now);
          return view(actor, input.absenceId);
        })
        .immediate();
    },
  };
}
