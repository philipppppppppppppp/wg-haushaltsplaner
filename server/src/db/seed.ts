/**
 * Demo-WG wie im Klickprototyp, alle Termine relativ zu „heute“. Alles erfunden.
 * Login: anna@wg.local / passwort123, Einladungscode KASTANIE-7K2QXM.
 *
 * Neue Bereiche ergänzen eine eigene seedX(db, context)-Funktion
 * und rufen sie am Ende der Transaktion in seedDemo auf.
 */
import { GAMES } from 'spiele';
import { loadBalances } from '../domain/balances.js';
import { addDays, addMonths, dayOf, type Clock } from '../domain/clock.js';
import { CATEGORY_NAMES, insertExpense, type Category } from '../domain/expenses.js';
import { suggestTransfers } from '../domain/money.js';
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

interface DemoDuel {
  from: Person;
  to: Person;
  stake: TaskKey;
  seed: number;
  log: string;
}

/** Ein Setzkasten-Protokoll samt den Punkten, die die Regeln daraus rechnen. */
function played({ seed, log }: { seed: number; log: string }): number {
  return GAMES.setzkasten.score(seed, log)!;
}

/** Wartet auf Jonas; Miras Punkte bleiben verdeckt. */
const OPEN_GAME: DemoDuel = {
  from: 'mira',
  to: 'jonas',
  stake: 'flur',
  seed: 20261228,
  log: '176056225015204155206056126267',
};

/** Gestern gespielt: Jonas hatte mehr Punkte, seine Aufgabe gehört seither Tim. */
const FINISHED_GAME = {
  ...({ from: 'jonas', to: 'tim', stake: 'altglas', seed: 20261227 } as const),
  log: '066146215145024252104013231205165061',
  replyStake: 'treppe',
  replyLog: '066146215145024252104013231',
} as const;

function seedGameDuels(db: Db, ctx: SeedContext): void {
  const insert = db.prepare(
    `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id, game, seed,
                        challenger_log, challenger_score, created_at)
     VALUES (?, ?, ?, ?, 'setzkasten', ?, ?, ?, ?) RETURNING id`,
  );
  const add = ({ from, to, stake, seed, log }: DemoDuel, instant: string) =>
    insert
      .pluck()
      .get(
        ctx.wgId,
        ctx.userIds[from],
        ctx.userIds[to],
        ctx.taskIds[stake],
        seed,
        log,
        played({ seed, log }),
        instant,
      ) as number;
  add(OPEN_GAME, ctx.now.toISOString());
  // Die Startlage des offenen Duells bleibt: Zieht Mira zurück, gilt ihr Ergebnis weiter.
  db.prepare(
    `INSERT INTO duel_runs (wg_id, user_id, game, seed, log, score, created_at)
     VALUES (?, ?, 'setzkasten', ?, ?, ?, ?)`,
  ).run(
    ctx.wgId,
    ctx.userIds[OPEN_GAME.from],
    OPEN_GAME.seed,
    OPEN_GAME.log,
    played(OPEN_GAME),
    ctx.now.toISOString(),
  );

  const yesterday = `${addDays(ctx.today, -1)}T12:00:00.000Z`;
  const { seed, replyStake, replyLog } = FINISHED_GAME;
  db.prepare(
    `UPDATE duels SET status = 'finished', opponent_task_id = ?, opponent_log = ?,
     opponent_score = ?, resolved_at = ? WHERE id = ?`,
  ).run(
    ctx.taskIds[replyStake],
    replyLog,
    played({ seed, log: replyLog }),
    yesterday,
    add(FINISHED_GAME, yesterday),
  );
}

/**
 * Zwei offene Duelle (Jonas fordert Mira mit Schere-Stein-Papier, Mira Jonas im Setzkasten) und
 * ein gespieltes. Anna bleibt außen vor, damit ihre Anfragen (ein Tausch von Jonas) so bleiben,
 * wie die Testliste sie beschreibt.
 */
function seedDuels(db: Db, ctx: SeedContext): void {
  db.prepare(
    `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id, challenger_moves,
                        created_at)
     VALUES (?, ?, ?, ?, 'rps', ?)`,
  ).run(ctx.wgId, ctx.userIds.jonas, ctx.userIds.mira, ctx.taskIds.pflanzen, ctx.now.toISOString());
  seedGameDuels(db, ctx);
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

/** [Zweck, Cent, Kategorie, Tag im Monat, Zahler, Beteiligte (leer: alle)] */
type DemoExpense = [string, number, Category, number, Person, Person[]?];

const WITHOUT_MIRA: Person[] = ['anna', 'jonas', 'tim'];

const FIXED: DemoExpense[] = [
  [CATEGORY_NAMES.rent, 240000, 'rent', 1, 'mira'],
  ['Strom-Abschlag', 9600, 'utilities', 3, 'mira'],
  ['Internet', 3999, 'utilities', 5, 'anna'],
];

/** Ein vergangener Monat, `ago` Monate zurück; Beträge und Zahler wechseln wie im Prototyp. */
function pastMonth(ago: number): DemoExpense[] {
  const turn = (people: Person[]) => people[ago % people.length]!;
  const list: DemoExpense[] = [
    ...FIXED,
    ['Wocheneinkauf', 5200 + ago * 370, 'groceries', 8, turn(['jonas', 'anna', 'tim', 'mira'])],
    ['Wocheneinkauf', 4380 + ago * 510, 'groceries', 19, turn(['anna', 'tim', 'mira', 'jonas'])],
    ['Drogerie', 1650 + ago * 120, 'household', 14, turn(['tim', 'anna', 'jonas', 'mira'])],
  ];
  if (ago % 2) list.push(['Pizza-Abend', 3600 + ago * 200, 'leisure', 24, 'tim', WITHOUT_MIRA]);
  if (ago === 3) list.push(['Neue Pfanne', 3499, 'household', 11, 'anna']);
  if (ago === 2) list.push(['Getränke WG-Party', 8740, 'leisure', 16, 'jonas']);
  return list;
}

const CURRENT_MONTH: DemoExpense[] = [
  ...FIXED,
  ['Wocheneinkauf Lidl', 3780, 'groceries', 10, 'anna'],
  ['Putzmittel', 1845, 'household', 13, 'anna'],
  ['Pizza-Abend', 4200, 'leisure', 15, 'tim', WITHOUT_MIRA],
  ['Wocheneinkauf Rewe', 6437, 'groceries', 16, 'jonas'],
  ['Weihnachtsdeko', 2390, 'leisure', 17, 'mira'],
];

function seedMonth(db: Db, ctx: SeedContext, month: string, expenses: DemoExpense[]): void {
  for (const [title, amountCents, category, day, payer, parts] of expenses) {
    const planned = `${month}-${String(day).padStart(2, '0')}`;
    // Im laufenden Monat liegt nichts in der Zukunft.
    const date = planned > ctx.today ? ctx.today : planned;
    const participantIds = (parts ?? PEOPLE.map((p) => p.key)).map((key) => ctx.userIds[key]);
    const payerId = ctx.userIds[payer];
    const data = { title, amountCents, category, date, payerId, participantIds };
    insertExpense(db, ctx.wgId, data, ctx.now);
  }
}

/** Gleicht alle Salden zum Stichtag aus, als hätte die WG am Monatsende abgerechnet. */
function seedPayments(db: Db, ctx: SeedContext, date: string): void {
  const insert = db.prepare(
    `INSERT INTO payments (wg_id, from_user_id, to_user_id, amount_cents, date, created_by,
                           created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const t of suggestTransfers(loadBalances(db, ctx.wgId))) {
    const instant = `${date}T12:00:00.000Z`;
    insert.run(ctx.wgId, t.fromUserId, t.toUserId, t.amountCents, date, t.fromUserId, instant);
  }
}

/** Fünf ausgeglichene Monate und der laufende, offene Monat. */
function seedExpenses(db: Db, ctx: SeedContext): void {
  const current = ctx.today.slice(0, 7);
  for (let ago = 5; ago >= 1; ago -= 1) {
    seedMonth(db, ctx, addMonths(current, -ago), pastMonth(ago));
    seedPayments(db, ctx, addDays(`${addMonths(current, -ago + 1)}-01`, -1));
  }
  seedMonth(db, ctx, current, CURRENT_MONTH);
}

/** [Artikel, Menge, im Korb, von] in der Reihenfolge, in der die Liste sie zeigt (neueste oben). */
const SHOPPING: [string, string, boolean, Person][] = [
  ['Hafermilch', '2 l', false, 'jonas'],
  ['Spülmittel', '', false, 'anna'],
  ['Tomaten', '500 g', false, 'mira'],
  ['Kaffeebohnen', '1 kg', false, 'tim'],
  ['Brot', '', true, 'anna'],
  ['Klopapier', '1 Pack', true, 'jonas'],
];

function seedShopping(db: Db, ctx: SeedContext): void {
  const insert = db.prepare(
    `INSERT INTO shopping_items (wg_id, name, quantity, in_cart, added_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const [name, quantity, inCart, person] of [...SHOPPING].reverse()) {
    const flag = inCart ? 1 : 0;
    insert.run(ctx.wgId, name, quantity, flag, ctx.userIds[person], ctx.now.toISOString());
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
    seedExpenses(db, context);
    seedShopping(db, context);
    return context;
  })();
}
