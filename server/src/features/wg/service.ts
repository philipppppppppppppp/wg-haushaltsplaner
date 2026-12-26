/** WG gründen, beitreten, verwalten und verlassen (US-A-4 bis US-A-6). */
import type { Db } from '../../db/database.js';
import type { Actor, User } from '../../domain/actor.js';
import { loadAway } from '../../domain/absences.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { removeFromWg, type MovedTask } from '../../domain/departure.js';
import { adminOnly, notFound, undoImpossible } from '../../domain/errors.js';
import {
  findMembership,
  listMembers,
  personResolver,
  requireMember,
  type MemberRow,
  type PersonRef,
} from '../../domain/members.js';
import { setAssignee } from '../../domain/tasks.js';
import {
  assertStillUndoable,
  findUndo,
  markUndone,
  recordUndo,
  undoUntil,
} from '../../domain/undo.js';
import { AppError } from '../../lib/errors.js';
import { generateInviteCode, normalizeInviteCode, type RandomIndex } from './inviteCode.js';

export interface WgDeps extends Clock {
  /** Zufall für den Einladungscode; nur Tests ersetzen ihn. */
  randomInt?: RandomIndex;
}

export interface Wg {
  id: number;
  name: string;
  inviteCode: string;
  members: (MemberRow & { away: boolean })[];
}

interface RemovalSnapshot {
  role: Actor['role'];
  tasks: MovedTask[];
  absenceIds: number[];
}

/** Farben der Avatare, wie in users.color erlaubt. */
const COLORS = ['#2f7d6a', '#b35f0e', '#6d50bd', '#2468b3', '#b23a5e', '#4d6b1f'];

const alreadyInWg = () =>
  new AppError(409, 'BEREITS_IN_WG', 'Du bist schon in einer WG. Verlasse sie zuerst.');

const unknownCode = () =>
  new AppError(
    404,
    'CODE_UNBEKANNT',
    'Diesen Einladungscode kennen wir nicht. Frag in deiner WG nach dem aktuellen Code.',
  );

function requireAdmin(actor: Actor): void {
  if (actor.role !== 'admin') throw adminOnly();
}

/** Wer beitritt und dieselbe Farbe wie jemand in der WG hat, bekommt eine freie. */
function pickColor(db: Db, wgId: number, userId: number): void {
  const others = listMembers(db, wgId).filter((m) => m.id !== userId);
  const own = db.prepare('SELECT color FROM users WHERE id = ?').pluck().get(userId) as string;
  const taken = new Set(others.map((m) => m.color));
  const free = COLORS.find((color) => !taken.has(color));
  if (taken.has(own) && free) {
    db.prepare('UPDATE users SET color = ? WHERE id = ?').run(free, userId);
  }
}

export function createWgService(db: Db, deps: WgDeps) {
  function load(wgId: number): Wg {
    const wg = db
      .prepare('SELECT id, name, invite_code AS inviteCode FROM wgs WHERE id = ?')
      .get(wgId) as Omit<Wg, 'members'> | undefined;
    if (!wg) throw notFound();
    const todayDay = dayOf(deps.now());
    const away = loadAway(db, wgId, todayDay);
    const members = listMembers(db, wgId).map((m) => ({ ...m, away: away(m.id, todayDay) }));
    return { ...wg, members };
  }

  function freshCode(name: string): string {
    const exists = db.prepare('SELECT 1 FROM wgs WHERE invite_code = ?');
    let code = generateInviteCode(name, deps.randomInt);
    while (exists.get(code)) code = generateInviteCode(name, deps.randomInt);
    return code;
  }

  /** Legt die Mitgliedschaft an oder belebt die frühere (alter Platz in der Reihenfolge). */
  function addMember(wgId: number, userId: number, role: Actor['role']): void {
    db.prepare(
      `INSERT INTO memberships (wg_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (wg_id, user_id) DO UPDATE SET role = excluded.role, left_at = NULL`,
    ).run(wgId, userId, role, deps.now().toISOString());
    pickColor(db, wgId, userId);
  }

  /** Ein offenes „Entfernen rückgängig“ verfällt, sobald die Person selbst wieder beitritt. */
  function closeRemovals(wgId: number, userId: number): void {
    db.prepare(
      `UPDATE undo_operations SET undone_at = ?
       WHERE wg_id = ? AND kind = 'member_remove' AND target_id = ? AND undone_at IS NULL`,
    ).run(deps.now().toISOString(), wgId, userId);
  }

  /** Abwesenheiten gehen mit; beim Entfernen als „gelöscht“ für das Rückgängig. */
  function hideAbsences(wgId: number, userId: number): number[] {
    return db
      .prepare(
        `UPDATE absences SET deleted_at = ? WHERE wg_id = ? AND user_id = ? AND deleted_at IS NULL
         RETURNING id`,
      )
      .pluck()
      .all(deps.now().toISOString(), wgId, userId) as number[];
  }

  /** AK-A-6b: Ohne verbliebenen Admin rückt das am längsten beigetretene Mitglied nach. */
  function promoteSuccessor(wgId: number): PersonRef | null {
    const members = listMembers(db, wgId);
    const [oldest] = members;
    if (!oldest || members.some((m) => m.role === 'admin')) return null;
    db.prepare("UPDATE memberships SET role = 'admin' WHERE wg_id = ? AND user_id = ?").run(
      wgId,
      oldest.id,
    );
    return personResolver(members)(oldest.id);
  }

  function restoreTasks(wgId: number, userId: number, tasks: readonly MovedTask[]): void {
    const unchanged = db.prepare(
      'SELECT 1 FROM tasks WHERE id = ? AND wg_id = ? AND revision = ? AND deleted_at IS NULL',
    );
    for (const task of tasks) {
      if (unchanged.get(task.taskId, wgId, task.revision)) setAssignee(db, task.taskId, userId);
    }
  }

  return {
    get(actor: Actor): Wg {
      return load(actor.wgId);
    },

    create(user: User, input: { name: string }): Wg {
      return db.transaction(() => {
        if (findMembership(db, user.userId)) throw alreadyInWg();
        const wgId = db
          .prepare('INSERT INTO wgs (name, invite_code, created_at) VALUES (?, ?, ?) RETURNING id')
          .pluck()
          .get(input.name, freshCode(input.name), deps.now().toISOString()) as number;
        addMember(wgId, user.userId, 'admin');
        return load(wgId);
      })();
    },

    join(user: User, input: { code: string }): Wg {
      return db.transaction(() => {
        if (findMembership(db, user.userId)) throw alreadyInWg();
        const wgId = db
          .prepare('SELECT id FROM wgs WHERE invite_code = ?')
          .pluck()
          .get(normalizeInviteCode(input.code)) as number | undefined;
        if (wgId === undefined) throw unknownCode();
        addMember(wgId, user.userId, 'member');
        closeRemovals(wgId, user.userId);
        return load(wgId);
      })();
    },

    renewCode(actor: Actor): { inviteCode: string } {
      requireAdmin(actor);
      return db.transaction(() => {
        const inviteCode = freshCode(load(actor.wgId).name);
        db.prepare('UPDATE wgs SET invite_code = ? WHERE id = ?').run(inviteCode, actor.wgId);
        return { inviteCode };
      })();
    },

    makeAdmin(actor: Actor, input: { userId: number }): Wg {
      return db.transaction(() => {
        requireMember(listMembers(db, actor.wgId), input.userId);
        requireAdmin(actor);
        db.prepare("UPDATE memberships SET role = 'admin' WHERE wg_id = ? AND user_id = ?").run(
          actor.wgId,
          input.userId,
        );
        return load(actor.wgId);
      })();
    },

    removeMember(actor: Actor, input: { userId: number }) {
      return db.transaction(() => {
        const target = requireMember(listMembers(db, actor.wgId), input.userId);
        requireAdmin(actor);
        if (target.id === actor.userId) {
          throw new AppError(
            409,
            'SELBST_ENTFERNEN',
            'Dich selbst kannst du nicht entfernen. Nutze „WG verlassen“.',
          );
        }
        const now = deps.now();
        const snapshot: RemovalSnapshot = {
          role: target.role,
          tasks: removeFromWg(db, actor.wgId, target.id, now),
          absenceIds: hideAbsences(actor.wgId, target.id),
        };
        recordUndo(db, {
          wgId: actor.wgId,
          kind: 'member_remove',
          targetId: target.id,
          actorId: actor.userId,
          snapshot,
          now,
        });
        return { reassignedCount: snapshot.tasks.length, undoUntil: undoUntil(now) };
      })();
    },

    restoreMember(actor: Actor, input: { userId: number }): Wg {
      return db.transaction(() => {
        const operation = findUndo<RemovalSnapshot>(db, actor.wgId, 'member_remove', input.userId);
        if (!operation) throw notFound();
        requireAdmin(actor);
        assertStillUndoable(operation, deps.now());
        // Wer inzwischen anderswo Mitglied ist, wird nicht zurückgeholt.
        if (findMembership(db, input.userId)) throw undoImpossible();
        const { role, tasks, absenceIds } = operation.snapshot;
        addMember(actor.wgId, input.userId, role);
        restoreTasks(actor.wgId, input.userId, tasks);
        const show = db.prepare('UPDATE absences SET deleted_at = NULL WHERE id = ?');
        for (const id of absenceIds) show.run(id);
        markUndone(db, operation.id, deps.now());
        return load(actor.wgId);
      })();
    },

    leave(actor: Actor) {
      return db.transaction(() => {
        if (listMembers(db, actor.wgId).length <= 1) {
          // AK-A-6c: Mit der WG verschwinden alle ihre Daten (ON DELETE CASCADE).
          db.prepare('DELETE FROM wgs WHERE id = ?').run(actor.wgId);
          return { wgDeleted: true, reassignedCount: 0, newAdmin: null };
        }
        const moved = removeFromWg(db, actor.wgId, actor.userId, deps.now());
        db.prepare('DELETE FROM absences WHERE wg_id = ? AND user_id = ?').run(
          actor.wgId,
          actor.userId,
        );
        const newAdmin = promoteSuccessor(actor.wgId);
        return { wgDeleted: false, reassignedCount: moved.length, newAdmin };
      })();
    },
  };
}
