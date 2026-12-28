/** Mitgliedschaften und Personen, für alle Features. */
import type { Db } from '../db/database.js';
import type { Actor } from './actor.js';
import { notFound } from './errors.js';

export const FORMER_NAME = 'Ehemaliges Mitglied';
export const FORMER_COLOR = '#7d8783';

export interface PersonRef {
  id: number;
  name: string;
  color: string;
  former: boolean;
}

export interface MemberRow {
  id: number;
  name: string;
  color: string;
  role: Actor['role'];
  joinedAt: string;
}

export interface Membership {
  wgId: number;
  role: Actor['role'];
}

/** Die aktive Mitgliedschaft einer Person (für die Middleware und /me) oder null. */
export function findMembership(db: Db, userId: number): Membership | null {
  const row = db
    .prepare('SELECT wg_id AS wgId, role FROM memberships WHERE user_id = ? AND left_at IS NULL')
    .get(userId) as Membership | undefined;
  return row ?? null;
}

/** Aktive Mitglieder in Mitgliederreihenfolge. */
export function listMembers(db: Db, wgId: number): MemberRow[] {
  return db
    .prepare(
      `SELECT u.id, u.display_name AS name, u.color, m.role, m.joined_at AS joinedAt
       FROM memberships m JOIN users u ON u.id = m.user_id
       WHERE m.wg_id = ? AND m.left_at IS NULL
       ORDER BY m.joined_at, m.id`,
    )
    .all(wgId) as MemberRow[];
}

/** Alle, die je Mitglied waren, in Mitgliederreihenfolge (R7: Ehemalige behalten ihren Platz). */
export function memberOrder(db: Db, wgId: number): number[] {
  return db
    .prepare('SELECT user_id FROM memberships WHERE wg_id = ? ORDER BY joined_at, id')
    .pluck()
    .all(wgId) as number[];
}

/** 404 für alle, die nicht (mehr) zu dieser WG gehören (Q-SE-3). */
export function requireMember(members: readonly MemberRow[], userId: number): MemberRow {
  const member = members.find((m) => m.id === userId);
  if (!member) throw notFound();
  return member;
}

/** Baut PersonRefs; wer kein Mitglied ist, erscheint ohne Namen als „Ehemaliges Mitglied“. */
export function personResolver(members: readonly MemberRow[]): (userId: number) => PersonRef {
  const byId = new Map(members.map((m) => [m.id, m]));
  return (userId) => {
    const member = byId.get(userId);
    return member
      ? { id: userId, name: member.name, color: member.color, former: false }
      : { id: userId, name: FORMER_NAME, color: FORMER_COLOR, former: true };
  };
}
