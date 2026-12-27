/**
 * Demo-WG wie im Klickprototyp, alle Termine relativ zu „heute“. Alles erfunden.
 * Login: anna@wg.local / passwort123, Einladungscode KASTANIE-7K2QXM.
 *
 * Neue Bereiche (Kosten, Einkauf) ergänzen eine eigene seedX(db, context)-Funktion
 * und rufen sie am Ende der Transaktion in seedDemo auf.
 */
import { addDays, dayOf, type Clock } from '../domain/clock.js';
import type { Db } from './database.js';

export const DEMO_PASSWORD = 'passwort123';
export const DEMO_CODE = 'KASTANIE-7K2QXM';
export const DEMO_WG_NAME = 'WG Kastanienallee 12';

export interface SeedDeps extends Clock {
  /** Kommt aus server/src/lib/password.ts (SEC). */
  hashPassword(password: string): string | Promise<string>;
}

const PEOPLE = [
  { key: 'anna', name: 'Anna', color: '#2f7d6a', role: 'admin' },
  { key: 'jonas', name: 'Jonas', color: '#b35f0e', role: 'member' },
  { key: 'mira', name: 'Mira', color: '#6d50bd', role: 'admin' },
  { key: 'tim', name: 'Tim', color: '#2468b3', role: 'member' },
] as const;

type Person = (typeof PEOPLE)[number]['key'];

/** [Schlüssel, Titel, Intervall, Person, Fälligkeit in Tagen ab heute, pausiert] */
const TASKS = [
  ['bad', 'Bad putzen', 7, 'anna', 0, false],
  ['kueche', 'Küche wischen', 7, 'jonas', -2, false],
  ['muell', 'Müll rausbringen', 3, 'anna', 1, false],
  ['flur', 'Staubsaugen Flur', 7, 'mira', 2, false],
  ['altglas', 'Altglas wegbringen', 14, 'tim', 5, false],
  ['kuehlschrank', 'Kühlschrank ausmisten', 30, 'anna', 9, false],
  ['pflanzen', 'Pflanzen gießen', 3, 'jonas', 1, false],
  ['treppe', 'Treppenhaus fegen', 7, 'tim', 3, true],
  ['handtuecher', 'Handtücher waschen', 7, 'mira', 4, false],
] as const;

type TaskKey = (typeof TASKS)[number][0];

/** [Aufgabe, Person, Tage ab heute] */
const COMPLETIONS: [TaskKey, Person, number][] = [
  ['altglas', 'jonas', -9],
  ['bad', 'mira', -7],
  ['flur', 'jonas', -5],
  ['muell', 'tim', -2],
  ['pflanzen', 'anna', -1],
];

export interface SeedContext {
  wgId: number;
  today: string;
  now: Date;
  userIds: Record<Person, number>;
  taskIds: Record<TaskKey, number>;
}

function seedPeople(
  db: Db,
  now: Date,
  passwordHash: string,
): Pick<SeedContext, 'wgId' | 'userIds'> {
  const instant = now.toISOString();
  const wgId = db
    .prepare('INSERT INTO wgs (name, invite_code, created_at) VALUES (?, ?, ?) RETURNING id')
    .pluck()
    .get(DEMO_WG_NAME, DEMO_CODE, instant) as number;
  const addUser = db.prepare(
    `INSERT INTO users (email, display_name, color, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?) RETURNING id`,
  );
  const addMember = db.prepare(
    'INSERT INTO memberships (wg_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)',
  );
  const entries = PEOPLE.map(({ key, name, color, role }) => {
    const id = addUser.pluck().get(`${key}@wg.local`, name, color, passwordHash, instant) as number;
    addMember.run(wgId, id, role, instant);
    return [key, id] as const;
  });
  return { wgId, userIds: Object.fromEntries(entries) as SeedContext['userIds'] };
}

function seedTasks(db: Db, ctx: Omit<SeedContext, 'taskIds'>): SeedContext['taskIds'] {
  const insert = db
    .prepare(
      `INSERT INTO tasks (wg_id, title, interval_days, due_date, assignee_id, paused, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .pluck();
  const entries = TASKS.map(([key, title, interval, person, offset, paused]) => {
    const id = insert.get(
      ctx.wgId,
      title,
      interval,
      addDays(ctx.today, offset),
      ctx.userIds[person],
      paused ? 1 : 0,
      ctx.now.toISOString(),
    ) as number;
    return [key, id] as const;
  });
  return Object.fromEntries(entries) as SeedContext['taskIds'];
}

function seedCompletions(db: Db, ctx: SeedContext): void {
  const insert = db.prepare(
    `INSERT INTO completions (wg_id, task_id, title, user_id, done_on, created_at)
     SELECT ?, id, title, ?, ?, ? FROM tasks WHERE id = ?`,
  );
  for (const [task, person, offset] of COMPLETIONS) {
    const day = addDays(ctx.today, offset);
    insert.run(ctx.wgId, ctx.userIds[person], day, `${day}T12:00:00.000Z`, ctx.taskIds[task]);
  }
}

/** [von, an, Aufgabe, Gegenaufgabe, Status, Tage ab heute] */
const SWAPS: [Person, Person, TaskKey, TaskKey | null, string, number][] = [
  ['jonas', 'anna', 'kueche', 'muell', 'open', 0],
  ['anna', 'mira', 'kuehlschrank', null, 'open', -1],
  ['tim', 'jonas', 'pflanzen', null, 'accepted', -4],
  ['mira', 'tim', 'handtuecher', 'altglas', 'declined', -6],
];

function seedSwaps(db: Db, ctx: SeedContext): void {
  const insert = db.prepare(
    `INSERT INTO swaps (wg_id, from_user_id, to_user_id, task_id, counter_task_id, status,
                        created_at, resolved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const [from, to, task, counter, status, offset] of SWAPS) {
    const instant = `${addDays(ctx.today, offset)}T12:00:00.000Z`;
    insert.run(
      ctx.wgId,
      ctx.userIds[from],
      ctx.userIds[to],
      ctx.taskIds[task],
      counter && ctx.taskIds[counter],
      status,
      instant,
      status === 'open' ? null : instant,
    );
  }
}

/**
 * Ein offenes Duell: Jonas fordert Mira heraus, Einsatz „Pflanzen gießen“. Anna bleibt außen vor,
 * damit ihre Anfragen (ein Tausch von Jonas) so bleiben, wie die Testliste sie beschreibt.
 */
function seedDuels(db: Db, ctx: SeedContext): void {
  db.prepare(
    `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id, challenger_moves,
                        created_at)
     VALUES (?, ?, ?, ?, 'rps', ?)`,
  ).run(
    ctx.wgId,
    ctx.userIds.jonas,
    ctx.userIds.mira,
    ctx.taskIds.pflanzen,
    ctx.now.toISOString(),
  );
}

/** [Person, von, bis (Tage ab heute), Grund] */
const ABSENCES: [Person, number, number, string][] = [
  ['tim', -1, 1, 'Konferenz'],
  ['jonas', 3, 6, 'Heimfahrt'],
  ['mira', 12, 24, 'Urlaub'],
];

function seedAbsences(db: Db, ctx: SeedContext): void {
  const insert = db.prepare(
    `INSERT INTO absences (wg_id, user_id, from_date, to_date, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const [person, from, to, reason] of ABSENCES) {
    insert.run(
      ctx.wgId,
      ctx.userIds[person],
      addDays(ctx.today, from),
      addDays(ctx.today, to),
      reason,
      ctx.now.toISOString(),
    );
  }
}

/**
 * Legt die Demo-WG an. Gibt es anna@wg.local schon, passiert nichts (null).
 * In der Produktion verboten (Bedrohungsmodell T19).
 */
export async function seedDemo(db: Db, deps: SeedDeps): Promise<SeedContext | null> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo-Daten dürfen nicht in die Produktion (NODE_ENV=production).');
  }
  if (db.prepare("SELECT 1 FROM users WHERE email = 'anna@wg.local'").get()) return null;
  const passwordHash = await deps.hashPassword(DEMO_PASSWORD);
  const now = deps.now();
  return db.transaction(() => {
    const base = { ...seedPeople(db, now, passwordHash), today: dayOf(now), now };
    const context: SeedContext = { ...base, taskIds: seedTasks(db, base) };
    seedCompletions(db, context);
    seedSwaps(db, context);
    seedDuels(db, context);
    seedAbsences(db, context);
    return context;
  })();
}
