/** Konten und Anmeldung (US-A-1 bis US-A-3, US-A-7). Regeln: docs/sicherheit/login-konzept.md. */
import type { Db } from '../../db/database.js';
import type { User as UserRef } from '../../domain/actor.js';
import { findMembership } from '../../domain/members.js';
import { HIDDEN_IN_EMAIL, normalizeEmail } from '../../lib/email.js';
import { AppError, type FieldErrors } from '../../lib/errors.js';
import { hashPassword, needsRehash, newPasswordProblem, verifyPassword } from '../../lib/password.js';
import { cleanText } from '../../lib/text.js';
import { notLoggedIn, type SessionUser } from '../../middleware/auth.js';
import {
  endAllSessions,
  endOtherSessions,
  endSession,
  randomToken,
  sha256,
  startSession,
} from '../../middleware/sessions.js';
import type { SessionContext } from '../../middleware/transport.js';
import {
  createTokenVerifier,
  providerLabel,
  tokenInvalid,
  type Provider,
  type VerifierDeps,
} from './social.js';

export interface AuthDeps extends VerifierDeps {
  googleClientIds: string[];
  appleClientIds: string[];
}

export interface User {
  id: number;
  name: string;
  email: string;
  color: string;
  hasPassword: boolean;
  providers: Provider[];
}

/** Immer mit Token; `sendSession` entfernt es für den Browser. */
export interface Session {
  user: User;
  isNew: boolean;
  token: string;
  expiresAt: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}
export interface LoginInput {
  email: string;
  password: string;
}
export interface SocialInput {
  provider: Provider;
  idToken: string;
  nonce: string;
  name?: string;
}
export interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
}

const NONCE_MS = 10 * 60_000;
const NAME_MAX = 30;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const invalid = (fields: FieldErrors) =>
  new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', fields);

const loginFailed = () =>
  new AppError(401, 'ANMELDUNG_FEHLGESCHLAGEN', 'E-Mail oder Passwort stimmt nicht.');

const wrongPassword = () => {
  const message = 'Das Passwort stimmt nicht. Bitte gib es noch einmal ein.';
  return new AppError(403, 'PASSWORT_FALSCH', message, { currentPassword: message });
};

const nameProblem = (name: string) =>
  name && [...name].length <= NAME_MAX
    ? null
    : `Bitte gib einen Namen mit 1 bis ${NAME_MAX} Zeichen ein.`;

const emailProblem = (email: string) =>
  email.length <= 254 && EMAIL_SHAPE.test(email) && !HIDDEN_IN_EMAIL.test(email)
    ? null
    : 'Bitte gib eine gültige E-Mail-Adresse ein.';

/** Wirft 400 mit allen Feldern, bei denen es eine Meldung gibt. */
function check(problems: Record<string, string | null>): void {
  const found = Object.entries(problems).filter((entry): entry is [string, string] => !!entry[1]);
  if (found.length > 0) throw invalid(Object.fromEntries(found));
}

/** Name vom Anbieter: säubern, kürzen, notfalls „Neues Mitglied“. */
function providerName(value: unknown): string {
  const clean = typeof value === 'string' ? cleanText(value) : '';
  // Nach dem Kürzen kann nur Unsichtbares übrig sein, deshalb noch einmal säubern.
  return cleanText([...clean].slice(0, NAME_MAX).join('')) || 'Neues Mitglied';
}

/** Die vom Anbieter bestätigte E-Mail; ohne sie entsteht kein Konto. */
function verifiedEmail(claims: Record<string, unknown>): string {
  const verified = claims.email_verified === true || claims.email_verified === 'true';
  const email = typeof claims.email === 'string' ? normalizeEmail(claims.email) : '';
  if (!verified || emailProblem(email)) throw tokenInvalid();
  return email;
}

/** Nutzer-Datensätze: lesen und anlegen. */
function userStore(db: Db, now: () => Date) {
  function byEmail(email: string) {
    return db
      .prepare(
        'SELECT id, password_hash AS hash FROM users WHERE email = ? AND deleted_at IS NULL',
      )
      .get(email) as { id: number; hash: string | null } | undefined;
  }

  function providersOf(userId: number): Provider[] {
    return db
      .prepare('SELECT provider FROM identities WHERE user_id = ? ORDER BY provider')
      .pluck()
      .all(userId) as Provider[];
  }

  function load(userId: number): User {
    const row = db
      .prepare(
        `SELECT id, display_name AS name, email, color, password_hash IS NOT NULL AS hasPassword
         FROM users WHERE id = ? AND deleted_at IS NULL`,
      )
      .get(userId) as (Omit<User, 'hasPassword' | 'providers'> & { hasPassword: 0 | 1 }) | undefined;
    if (!row) throw notLoggedIn();
    return { ...row, hasPassword: row.hasPassword === 1, providers: providersOf(userId) };
  }

  function insert(email: string, name: string, hash: string | null): number {
    return db
      .prepare(
        `INSERT INTO users (email, display_name, password_hash, created_at)
         VALUES (?, ?, ?, ?) RETURNING id`,
      )
      .pluck()
      .get(email, name, hash, now().toISOString()) as number;
  }

  return { byEmail, providersOf, load, insert };
}

type Users = ReturnType<typeof userStore>;

/** Antwort auf eine gelungene Anmeldung: neue Sitzung plus Profil. */
function sessionStarter(db: Db, users: Users, now: () => Date) {
  return (userId: number, ctx: SessionContext, isNew: boolean): Session => ({
    user: users.load(userId),
    isNew,
    ...startSession(db, { userId, ...ctx }, now()),
  });
}

/** Registrieren, Anmelden und Passwort ändern. */
function passwordAccounts(db: Db, users: Users, start: ReturnType<typeof sessionStarter>) {
  async function register(input: RegisterInput, ctx: SessionContext): Promise<Session> {
    const name = cleanText(input.name);
    const email = normalizeEmail(input.email);
    check({
      name: nameProblem(name),
      email: emailProblem(email),
      password: newPasswordProblem(input.password),
    });
    // Erst hashen, dann nachsehen: So dauert „vergeben“ so lange wie „frei“.
    const hash = await hashPassword(input.password);
    return db.transaction(() => {
      if (users.byEmail(email)) {
        const message = 'Für diese E-Mail gibt es schon ein Konto.';
        throw new AppError(409, 'EMAIL_VERGEBEN', message);
      }
      return start(users.insert(email, name, hash), ctx, true);
    })();
  }

  /** Ersetzt den Hash nur, wenn er sich seit dem Prüfen nicht geändert hat. */
  function replaceHash(userId: number, oldHash: string, newHash: string): boolean {
    const result = db
      .prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?')
      .run(newHash, userId, oldHash);
    return result.changes === 1;
  }

  async function login(input: LoginInput, ctx: SessionContext): Promise<Session> {
    const account = users.byEmail(normalizeEmail(input.email));
    const stored = account?.hash ?? null;
    const ok = await verifyPassword(input.password, stored);
    if (!ok || !account || !stored) throw loginFailed();
    const hash = needsRehash(stored) ? await hashPassword(input.password) : stored;
    return db.transaction(() => {
      // Wurde das Passwort während der Prüfung geändert, gilt das alte nicht mehr (AK-A-7d).
      if (!replaceHash(account.id, stored, hash)) throw loginFailed();
      return start(account.id, ctx, false);
    })();
  }

  async function changePassword(user: SessionUser, input: PasswordChangeInput): Promise<void> {
    if (!users.load(user.userId).hasPassword) {
      throw new AppError(
        409,
        'KEIN_PASSWORT',
        'Dein Konto nutzt Apple oder Google und hat kein Passwort. Melde dich weiter darüber an.',
      );
    }
    const stored = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .pluck()
      .get(user.userId) as string;
    if (!(await verifyPassword(input.currentPassword, stored))) throw wrongPassword();
    check({ newPassword: newPasswordProblem(input.newPassword) });
    const hash = await hashPassword(input.newPassword);
    db.transaction(() => {
      if (!replaceHash(user.userId, stored, hash)) throw wrongPassword();
      endOtherSessions(db, user.userId, user.sessionId);
    })();
  }

  return { register, login, changePassword };
}

/** Apple und Google: Nonce und Anmeldung mit ID-Token. */
function socialAccounts(
  db: Db,
  deps: AuthDeps,
  users: Users,
  start: ReturnType<typeof sessionStarter>,
) {
  const verify = createTokenVerifier(deps);
  const audiences = (provider: Provider) =>
    provider === 'google' ? deps.googleClientIds : deps.appleClientIds;

  function createNonce() {
    const now = deps.now();
    const nonce = randomToken();
    const expiresAt = new Date(now.getTime() + NONCE_MS).toISOString();
    db.prepare('DELETE FROM auth_nonces WHERE expires_at <= ?').run(now.toISOString());
    db.prepare('INSERT INTO auth_nonces (nonce_hash, expires_at) VALUES (?, ?)').run(
      sha256(nonce),
      expiresAt,
    );
    return { nonce, expiresAt };
  }

  /** Jede Nonce gilt genau einmal. */
  function consumeNonce(nonce: string): void {
    const result = db
      .prepare('DELETE FROM auth_nonces WHERE nonce_hash = ? AND expires_at > ?')
      .run(sha256(nonce), deps.now().toISOString());
    if (result.changes !== 1) throw tokenInvalid();
  }

  /** Nie automatisch verknüpfen (AK-A-2d): Die Meldung nennt den vorhandenen Weg. */
  function accountExists(userId: number): AppError {
    const { hasPassword, providers } = users.load(userId);
    const way = hasPassword || !providers[0] ? 'E-Mail und Passwort' : providerLabel(providers[0]);
    return new AppError(409, 'KONTO_VORHANDEN', `Melde dich mit ${way} an.`);
  }

  function findIdentity(provider: Provider, subject: string): number | undefined {
    return db
      .prepare(
        `SELECT i.user_id FROM identities i JOIN users u ON u.id = i.user_id
         WHERE i.provider = ? AND i.subject = ? AND u.deleted_at IS NULL`,
      )
      .pluck()
      .get(provider, subject) as number | undefined;
  }

  function createAccount(provider: Provider, subject: string, email: string, name: string): number {
    const existing = users.byEmail(email);
    if (existing) throw accountExists(existing.id);
    const userId = users.insert(email, name, null);
    db.prepare(
      'INSERT INTO identities (user_id, provider, subject, created_at) VALUES (?, ?, ?, ?)',
    ).run(userId, provider, subject, deps.now().toISOString());
    return userId;
  }

  async function loginSocial(input: SocialInput, ctx: SessionContext): Promise<Session> {
    const { provider } = input;
    const audience = audiences(provider);
    if (audience.length === 0) {
      throw new AppError(
        404,
        'ANBIETER_NICHT_AKTIV',
        'Diese Anmeldung ist nicht eingerichtet. Melde dich mit E-Mail und Passwort an.',
      );
    }
    const claims = await verify(input, audience);
    consumeNonce(input.nonce);
    return db.transaction(() => {
      const known = findIdentity(provider, claims.sub);
      if (known !== undefined) return start(known, ctx, false);
      // Apple schreibt den Namen nicht ins Token, die App schickt ihn mit.
      const name = providerName(provider === 'google' ? claims.name : input.name);
      const userId = createAccount(provider, claims.sub, verifiedEmail(claims), name);
      return start(userId, ctx, true);
    })();
  }

  return { createNonce, loginSocial };
}

export function createAuthService(db: Db, deps: AuthDeps) {
  const users = userStore(db, deps.now);
  const start = sessionStarter(db, users, deps.now);
  const clientId = (ids: string[]) => (ids[0] ? { clientId: ids[0] } : null);

  return {
    ...passwordAccounts(db, users, start),
    ...socialAccounts(db, deps, users, start),

    providers() {
      return { google: clientId(deps.googleClientIds), apple: clientId(deps.appleClientIds) };
    },

    logout(token?: string): void {
      if (token) endSession(db, token);
    },

    logoutAll(user: UserRef): void {
      endAllSessions(db, user.userId);
    },

    getMe(user: UserRef) {
      const membership = findMembership(db, user.userId);
      return {
        user: users.load(user.userId),
        wg: membership && { id: membership.wgId, role: membership.role },
      };
    },

    updateMe(user: UserRef, input: { name: string }): { user: User } {
      const name = cleanText(input.name);
      check({ name: nameProblem(name) });
      db.prepare('UPDATE users SET display_name = ? WHERE id = ? AND deleted_at IS NULL').run(
        name,
        user.userId,
      );
      return { user: users.load(user.userId) };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
