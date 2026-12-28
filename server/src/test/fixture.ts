/** Testaufbau für die Service-Tests: echte SQLite-Datenbank im Speicher, stellbare Uhr. */
import { migrate, openDatabase } from '../db/database.js';
import type { Actor } from '../domain/actor.js';
import { findMembership } from '../domain/members.js';
import { createAnwesenheitService } from '../features/anwesenheit/service.js';
import { createAufteilungService } from '../features/aufteilung/service.js';
import { createDatenschutzService } from '../features/datenschutz/service.js';
import { createDuellService } from '../features/duell/service.js';
import { createEinkaufService } from '../features/einkauf/service.js';
import { createHaushaltsplanService } from '../features/haushaltsplan/service.js';
import { createKostenService } from '../features/kosten/service.js';
import { createTauschService } from '../features/tausch/service.js';
import { createWgService } from '../features/wg/service.js';
import { AppError } from '../lib/errors.js';
import { validateAt } from './contract.js';

/** Samstag, 26.12.2026, 13 Uhr in Berlin. */
export const START = '2026-12-26T12:00:00.000Z';
export const TODAY = '2026-12-26';

export function setup(file = ':memory:') {
  const db = openDatabase(file);
  migrate(db);
  const clock = {
    time: new Date(START),
    now: () => new Date(clock.time),
    set: (instant: string) => (clock.time = new Date(instant)),
    advance: (minutes: number) => (clock.time = new Date(clock.time.getTime() + minutes * 60_000)),
  };
  const wg = createWgService(db, clock);
  const plan = createHaushaltsplanService(db, clock);
  const swap = createTauschService(db, clock);
  const duel = createDuellService(db, clock);
  const cost = createKostenService(db, clock);
  const settlement = createAufteilungService(db, clock);
  const shopping = createEinkaufService(db, clock);
  const absence = createAnwesenheitService(db, clock);
  const privacy = createDatenschutzService(db, clock);

  let users = 0;
  function addUser(name: string): number {
    users += 1;
    return db
      .prepare('INSERT INTO users (email, display_name) VALUES (?, ?) RETURNING id')
      .pluck()
      .get(`person${users}@wg.local`, name) as number;
  }

  function actor(userId: number): Actor {
    const membership = findMembership(db, userId);
    if (!membership) throw new Error(`Person ${userId} ist in keiner WG`);
    return { userId, wgId: membership.wgId, role: membership.role };
  }

  /** Gründet eine WG; die erste Person ist Admin, alle weiteren treten nacheinander bei. */
  function household(...names: string[]): number[] {
    const ids = names.map(addUser);
    const [founder, ...others] = ids;
    const created = wg.create({ userId: founder! }, { name: 'WG Testallee 1' });
    for (const id of others) {
      clock.advance(1);
      wg.join({ userId: id }, { code: created.inviteCode });
    }
    return ids;
  }

  function task(by: number, assigneeId?: number, dueDate = TODAY, intervalDays = 7) {
    const input = { title: 'Bad putzen', intervalDays, dueDate, ...(assigneeId && { assigneeId }) };
    return plan.create(actor(by), input);
  }

  function away(userId: number, from: string, to: string): void {
    db.prepare(
      `INSERT INTO absences (wg_id, user_id, from_date, to_date, created_at) VALUES (?, ?, ?, ?, ?)`,
    ).run(actor(userId).wgId, userId, from, to, START);
  }

  return {
    db,
    clock,
    wg,
    plan,
    swap,
    duel,
    cost,
    settlement,
    shopping,
    absence,
    privacy,
    addUser,
    actor,
    household,
    task,
    away,
  };
}

/** Status und Code des Fachfehlers, den der Aufruf wirft. */
export function failure(call: () => unknown): [number, string] {
  try {
    call();
  } catch (error) {
    if (error instanceof AppError) return [error.status, error.code];
    throw error;
  }
  throw new Error('Es wurde kein Fehler geworfen');
}

/** Prüft eine Service-Rückgabe gegen das Schema aus openapi.yaml und gibt sie zurück. */
export function contracted<T>(schema: string, value: T): T {
  const json: unknown = JSON.parse(JSON.stringify(value));
  expect(validateAt(['components', 'schemas', schema], json)).toEqual([]);
  return value;
}
