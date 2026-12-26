/** Sitzungen (Login-Konzept Abschnitt 2). In der Datenbank steht nur der SHA-256 des Tokens. */
import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../db/database.js';

export type ClientKind = 'web' | 'native';

const DAY_MS = 86_400_000;
export const IDLE_MS = 30 * DAY_MS;
const MAX_MS = 180 * DAY_MS;

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** 32 Zufallsbytes als base64url, 43 Zeichen. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

export function endSession(db: Db, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

export function endAllSessions(db: Db, userId: number): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function endOtherSessions(db: Db, userId: number, keepSessionId: number): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?').run(userId, keepSessionId);
}

interface NewSession {
  userId: number;
  client: ClientKind;
  /** Mitgeschickte alte Sitzung; sie wird gelöscht. */
  oldToken?: string | undefined;
}

export function startSession(db: Db, input: NewSession, now: Date) {
  if (input.oldToken) endSession(db, input.oldToken);
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  const token = randomToken();
  const instant = now.toISOString();
  const expiresAt = new Date(now.getTime() + IDLE_MS).toISOString();
  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, client, created_at, last_used_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(input.userId, sha256(token), input.client, instant, instant, expiresAt);
  return { token, expiresAt };
}

interface Row {
  sessionId: number;
  userId: number;
  createdAt: string;
  lastUsedAt: string;
}

/**
 * Gültige Sitzung zum Token oder null. Nach 24 Stunden ohne Verlängerung wird sie verlängert
 * (`extended`), aber nie über 180 Tage ab Anmeldung hinaus.
 */
export function useSession(db: Db, token: string, now: Date) {
  const row = db
    .prepare(
      `SELECT s.id AS sessionId, s.user_id AS userId, s.created_at AS createdAt,
              s.last_used_at AS lastUsedAt
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.deleted_at IS NULL`,
    )
    .get(sha256(token), now.toISOString()) as Row | undefined;
  if (!row) return null;
  const extended = now.getTime() - Date.parse(row.lastUsedAt) > DAY_MS;
  if (extended) {
    const end = Math.min(now.getTime() + IDLE_MS, Date.parse(row.createdAt) + MAX_MS);
    db.prepare('UPDATE sessions SET last_used_at = ?, expires_at = ? WHERE id = ?').run(
      now.toISOString(),
      new Date(end).toISOString(),
      row.sessionId,
    );
  }
  return { sessionId: row.sessionId, userId: row.userId, extended };
}
