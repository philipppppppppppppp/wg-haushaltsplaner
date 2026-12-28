/**
 * Zwei WGs über alle Endpunkte (#23, AK-A-4g, Q-SE-3): In WG 1 liegt je Ressource ein Eintrag,
 * Mitglieder von WG 2 rufen jede Operation aus openapi.yaml mit diesen fremden IDs auf. Nichts
 * davon darf sichtbar oder änderbar sein. Eine neue Operation ohne Eintrag lässt den Test scheitern.
 *
 * Summen, Monate und Salden tragen keine Marke. Dafür hat WG 2 eigene Ausgaben mit anderen
 * Beträgen und Monaten, und ihre Antworten werden exakt geprüft. Wanda hat in WG 1 gezahlt und
 * wohnt jetzt in WG 2: Nur bei ihr fiele eine Abfrage der Salden ohne WG-Filter auf.
 */
import request from 'supertest';
import { apiApp, call, operations, type Person } from './apiApp.js';
import { contract, expectContract } from './contract.js';
import { TODAY } from './fixture.js';

const api = apiApp();
/** Steht in jedem Text aus WG 1; die Beträge sind unverwechselbar. */
const MARK = 'Nordlicht';
const AMOUNT = 987_654;
const CART_AMOUNT = 876_543;

const [a1, a2, a3] = api.household(`${MARK}-A1`, `${MARK}-A2`, `${MARK}-A3`) as [
  Person,
  Person,
  Person,
];
// household() nennt die WG fest; der Name soll aber auch erkennbar sein.
const wg1 = api.db.prepare('SELECT wg_id FROM memberships WHERE user_id = ?').pluck().get(a1.id);
api.db.prepare('UPDATE wgs SET name = ? WHERE id = ?').run(`WG ${MARK}`, wg1);
const [b1, b2, b3] = api.household('Berta', 'Bruno', 'Bea') as [Person, Person, Person];
const wanda = api.user('Wanda');

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

async function send(who: Person, method: Method, url: string, body?: object) {
  const test = call(api, who, method, url);
  const res = await (body === undefined ? test : test.send(body));
  expect(res.status, `${method} ${url} ${res.text}`).toBeLessThan(300);
  return res.body as Record<string, unknown>;
}

const column = (sql: string, ...args: unknown[]) =>
  api.db
    .prepare(sql)
    .pluck()
    .get(...args) as number;

const newTask = async (who: Person, assignee: Person, title: string) => {
  const body = { title, intervalDays: 7, dueDate: TODAY, assigneeId: assignee.id };
  return (await send(who, 'post', '/api/tasks', body)).id as number;
};

const newItem = async (name: string) =>
  (await send(a1, 'post', '/api/shopping/items', { name: `${MARK} ${name}` })).id as number;

const newExpense = async () => {
  const body = {
    amountCents: AMOUNT,
    category: 'household',
    date: TODAY,
    payerId: a1.id,
    participantIds: [a1.id, a2.id],
    title: `${MARK} Miete`,
  };
  return (await send(a1, 'post', '/api/expenses', body)).id as number;
};

const newAbsence = async () => {
  const body = { from: '2027-03-01', to: '2027-03-02', reason: `${MARK} Urlaub` };
  const made = await send(a1, 'post', '/api/absences', body);
  return (made.absence as { id: number }).id;
};

interface Spent {
  cents: number;
  date: string;
  by: Person;
  for: Person[];
  category?: string;
}

const spend = (who: Person, spent: Spent, title: string) =>
  send(who, 'post', '/api/expenses', {
    amountCents: spent.cents,
    category: spent.category ?? 'household',
    date: spent.date,
    payerId: spent.by.id,
    participantIds: spent.for.map((p) => p.id),
    title,
  });

const join = async (who: Person, member: Person) => {
  const { inviteCode } = await send(member, 'get', '/api/wg');
  api.clock.advance(1);
  await send(who, 'post', '/api/wg/join', { code: inviteCode });
};

/** Die erste vorgeschlagene Überweisung (auf Wunsch die von `from`) als bezahlt festhalten. */
async function paySuggestion(who = a1, from?: Person) {
  const { suggestions, lastPaymentId } = (await send(who, 'get', '/api/settlement')) as unknown as {
    suggestions: { from: { id: number }; to: { id: number }; amountCents: number }[];
    lastPaymentId: number | null;
  };
  const chosen = suggestions.find((s) => !from || s.from.id === from.id)!;
  const { to, amountCents } = chosen;
  const body = { fromUserId: chosen.from.id, toUserId: to.id, amountCents, lastPaymentId };
  await send(who, 'post', '/api/settlement/payments', body);
}

/** Wanda wohnt erst in WG 1, hinterlässt dort Ausgaben und Zahlungen und zieht aus. */
async function wandaInFirstHousehold() {
  await join(wanda, a1);
  const owed = { cents: 400_000, date: '2026-08-03', by: a1, for: [wanda] };
  await spend(a1, owed, `${MARK} Kaution`);
  await paySuggestion(a1, wanda);
  const lent = { cents: 300_000, date: '2026-10-04', by: wanda, for: [a2] };
  await spend(wanda, lent, `${MARK} Sofa`);
  await send(wanda, 'post', '/api/wg/leave');
}

async function fillFirstHousehold() {
  await wandaInFirstHousehold();
  const task = await newTask(a1, a1, `${MARK} Bad`);
  const taskOfA2 = await newTask(a1, a2, `${MARK} Flur`);
  const deletedTask = await newTask(a1, a1, `${MARK} Keller`);
  await send(a1, 'delete', `/api/tasks/${deletedTask}`);
  const done = await newTask(a1, a1, `${MARK} Müll`);
  await send(a1, 'post', `/api/tasks/${done}/complete`, { dueDate: TODAY });
  const offer = { taskId: task, toUserId: a2.id };
  const swap = (await send(a1, 'post', '/api/swaps', offer)).id as number;
  const challenge = { opponentId: a1.id, stakeTaskId: taskOfA2, moves: ['rock', 'rock', 'rock'] };
  const duel = (await send(a2, 'post', '/api/duels', challenge)).id as number;
  const run = (await send(a1, 'post', '/api/duels/runs', { game: 'fallobst' })).runId as number;

  const expense = await newExpense();
  const deletedExpense = await newExpense();
  await send(a1, 'delete', `/api/expenses/${deletedExpense}`);
  const item = await newItem('Brot');
  const deletedItem = await newItem('Salz');
  await send(a1, 'delete', `/api/shopping/items/${deletedItem}`);
  const bought = await newItem('Reis');
  await send(a1, 'patch', `/api/shopping/items/${bought}`, { inCart: true });
  const cart = { amountCents: CART_AMOUNT, itemIds: [bought] };
  await send(a1, 'post', '/api/shopping/checkout', cart);
  await paySuggestion();

  const absence = await newAbsence();
  const deletedAbsence = await newAbsence();
  await send(a1, 'delete', `/api/absences/${deletedAbsence}`);
  await send(a1, 'delete', `/api/wg/members/${a3.id}`);

  return {
    task,
    taskOfA2,
    deletedTask,
    completion: column('SELECT id FROM completions WHERE wg_id = ?', wg1),
    swap,
    duel,
    run,
    expense,
    deletedExpense,
    payment: column('SELECT id FROM payments WHERE wg_id = ?', wg1),
    item,
    deletedItem,
    checkout: column('SELECT id FROM shopping_checkouts WHERE wg_id = ?', wg1),
    absence,
    deletedAbsence,
    code: api.db.prepare('SELECT invite_code FROM wgs WHERE id = ?').pluck().get(wg1) as string,
    emails: api.db
      .prepare('SELECT email FROM users WHERE id IN (?, ?, ?)')
      .pluck()
      .all(a1.id, a2.id, a3.id) as string[],
  };
}

/** Eigene, feste Zahlen von WG 2; Monate und Beträge kommen in WG 1 nicht vor. */
async function fillSecondHousehold() {
  await join(wanda, b1);
  const all = [b1, b2, b3, wanda];
  await spend(b1, { cents: 4_000, date: '2026-12-10', by: b1, for: all }, 'Putzzeug');
  const food = { cents: 1_200, date: '2026-11-05', by: wanda, for: [wanda, b1] };
  await spend(b1, { ...food, category: 'groceries' }, 'Einkauf');
  const rent = { cents: 90_000, date: '2026-09-01', by: b2, for: all };
  await spend(b1, { ...rent, category: 'rent' }, 'Miete');
  await paySuggestion(b1, b3);
  for (const name of ['Hafer', 'Seife', 'Senf']) {
    const item = await send(b1, 'post', '/api/shopping/items', { name });
    if (name === 'Senf') {
      await send(b1, 'patch', `/api/shopping/items/${item.id as number}`, { inCart: true });
    }
  }
}

type Ids = Awaited<ReturnType<typeof fillFirstHousehold>>;

interface Attempt {
  url?: string;
  body?: object;
  status: number;
  who?: Person | null;
}

const gone = (url: string, body?: object, who?: Person): Attempt => ({
  url,
  status: 404,
  ...(body && { body }),
  ...(who && { who }),
});

/** Je Operation die Versuche aus WG 2. Ohne `url` gilt der Pfad aus dem Vertrag. */
function attempts(x: Ids, own: { task: number; taskOfB2: number }): Record<string, Attempt[]> {
  const expense = {
    amountCents: 500,
    category: 'household',
    date: TODAY,
    payerId: b1.id,
    participantIds: [b1.id],
  };
  const task = { title: 'Fenster', intervalDays: 7, dueDate: TODAY };
  const rocks = ['rock', 'rock', 'rock'];
  const account = { email: x.emails[0]!, password: 'ganz-langes-passwort' };
  const ok = (body?: object, who?: Person | null): Attempt => ({
    status: 200,
    ...(body && { body }),
    ...(who !== undefined && { who }),
  });

  return {
    'GET /api/health': [ok()],
    'GET /api/auth/providers': [ok()],
    'POST /api/auth/register': [{ status: 409, body: { name: 'Neu', ...account }, who: null }],
    'POST /api/auth/login': [{ status: 401, body: account, who: null }],
    'POST /api/auth/nonce': [ok(undefined, null)],
    'POST /api/auth/social': [
      {
        status: 404,
        body: { provider: 'google', idToken: 'x', nonce: 'x'.repeat(43) },
        who: null,
      },
    ],
    'GET /api/auth/me': [ok()],
    'PATCH /api/auth/me': [ok({ name: 'Berta' })],
    'PUT /api/auth/password': [
      {
        status: 409,
        body: { currentPassword: 'x'.repeat(8), newPassword: 'ganz-neues-passwort' },
      },
    ],
    'GET /api/wg': [ok()],
    'POST /api/wg': [{ status: 409, body: { name: 'Zweite' } }],
    'POST /api/wg/join': [{ status: 409, body: { code: x.code } }],
    'POST /api/wg/code': [ok()],
    'POST /api/wg/members/{userId}/admin': [gone(`/api/wg/members/${a2.id}/admin`)],
    'DELETE /api/wg/members/{userId}': [gone(`/api/wg/members/${a2.id}`)],
    'POST /api/wg/members/{userId}/restore': [gone(`/api/wg/members/${a3.id}/restore`)],
    'GET /api/overview': [ok()],
    'GET /api/tasks': [ok()],
    'POST /api/tasks': [{ status: 404, body: { ...task, assigneeId: a1.id } }],
    'PATCH /api/tasks/{taskId}': [gone(`/api/tasks/${x.task}`, { title: 'Meins' })],
    'DELETE /api/tasks/{taskId}': [gone(`/api/tasks/${x.task}`)],
    'POST /api/tasks/{taskId}/restore': [gone(`/api/tasks/${x.deletedTask}/restore`)],
    'POST /api/tasks/{taskId}/complete': [
      gone(`/api/tasks/${x.task}/complete`, { dueDate: TODAY }),
    ],
    'GET /api/completions': [{ url: '/api/completions?limit=50', status: 200 }],
    'POST /api/completions/{completionId}/undo': [gone(`/api/completions/${x.completion}/undo`)],
    'GET /api/swaps': [ok()],
    'POST /api/swaps': [
      { status: 404, body: { taskId: x.task, toUserId: b2.id } },
      { status: 404, body: { taskId: own.task, toUserId: a2.id } },
      { status: 404, body: { taskId: own.task, toUserId: b2.id, counterTaskId: x.taskOfA2 } },
    ],
    'POST /api/swaps/{swapId}/accept': [gone(`/api/swaps/${x.swap}/accept`)],
    'POST /api/swaps/{swapId}/decline': [gone(`/api/swaps/${x.swap}/decline`)],
    'POST /api/swaps/{swapId}/withdraw': [gone(`/api/swaps/${x.swap}/withdraw`)],
    'GET /api/duels': [ok()],
    'POST /api/duels': [
      { status: 404, body: { opponentId: a1.id, stakeTaskId: own.task, moves: rocks } },
      { status: 404, body: { opponentId: b2.id, stakeTaskId: x.task, moves: rocks } },
      { status: 404, body: { opponentId: b2.id, stakeTaskId: own.task, runId: x.run, log: 'a' } },
    ],
    'POST /api/duels/runs': [ok({ game: 'fallobst' })],
    'POST /api/duels/{duelId}/play': [
      gone(`/api/duels/${x.duel}/play`, { stakeTaskId: own.task, moves: rocks }),
    ],
    'POST /api/duels/{duelId}/decline': [gone(`/api/duels/${x.duel}/decline`)],
    'POST /api/duels/{duelId}/withdraw': [gone(`/api/duels/${x.duel}/withdraw`)],
    'GET /api/expenses': [{ url: '/api/expenses?months=24', status: 200 }],
    'POST /api/expenses': [
      { status: 400, body: { ...expense, payerId: a1.id } },
      { status: 400, body: { ...expense, participantIds: [b1.id, a1.id] } },
    ],
    'PUT /api/expenses/{expenseId}': [gone(`/api/expenses/${x.expense}`, expense)],
    'DELETE /api/expenses/{expenseId}': [gone(`/api/expenses/${x.expense}`)],
    'POST /api/expenses/{expenseId}/restore': [gone(`/api/expenses/${x.deletedExpense}/restore`)],
    'GET /api/expense-stats': [ok()],
    'GET /api/settlement': [ok()],
    'POST /api/settlement/payments': [
      {
        status: 404,
        body: { fromUserId: a2.id, toUserId: a1.id, amountCents: 100, lastPaymentId: x.payment },
      },
    ],
    'POST /api/settlement/payments/{paymentId}/undo': [
      gone(`/api/settlement/payments/${x.payment}/undo`),
    ],
    'GET /api/shopping': [ok()],
    'POST /api/shopping/items': [{ status: 201, body: { name: 'Butter' } }],
    'PATCH /api/shopping/items/{itemId}': [
      gone(`/api/shopping/items/${x.item}`, { inCart: true }),
    ],
    'DELETE /api/shopping/items/{itemId}': [gone(`/api/shopping/items/${x.item}`)],
    'POST /api/shopping/items/{itemId}/restore': [
      gone(`/api/shopping/items/${x.deletedItem}/restore`),
    ],
    'POST /api/shopping/checkout': [{ status: 409, body: { amountCents: 100, itemIds: [x.item] } }],
    'POST /api/shopping/checkouts/{checkoutId}/undo': [
      gone(`/api/shopping/checkouts/${x.checkout}/undo`),
    ],
    'GET /api/absences': [ok()],
    'POST /api/absences': [
      { status: 404, body: { userId: a1.id, from: TODAY, to: TODAY } },
      { status: 404, body: { userId: a1.id, from: TODAY, to: TODAY }, who: b2 },
    ],
    'DELETE /api/absences/{absenceId}': [gone(`/api/absences/${x.absence}`)],
    'POST /api/absences/{absenceId}/restore': [
      gone(`/api/absences/${x.deletedAbsence}/restore`),
    ],
    'GET /api/account/export': [ok()],
    // Zuletzt, weil danach die Sitzung oder das Konto von Bea weg ist.
    'POST /api/auth/logout': [{ status: 204, who: b2 }],
    'POST /api/wg/leave': [{ status: 200, who: b3 }],
    'POST /api/auth/logout-all': [{ status: 204, who: b1 }],
    'DELETE /api/account': [{ status: 204, body: { confirm: 'LÖSCHEN' }, who: b3 }],
  };
}

const tables = () =>
  api.db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .pluck()
    .all() as string[];

const rows = (sql: string, ...args: unknown[]) => api.db.prepare(sql).all(...args);

const everything = () => tables().map((name) => [name, rows(`SELECT * FROM ${name}`)]);

/** Alles, was zu WG 1 gehört: ihre Zeilen, ihre Personen und deren Sitzungen. */
function firstHousehold() {
  const people = [a1.id, a2.id, a3.id].join(', ');
  const scoped = tables().filter((name) =>
    (api.db.pragma(`table_info(${name})`) as { name: string }[]).some((c) => c.name === 'wg_id'),
  );
  return [
    ...scoped.map((name) => rows(`SELECT * FROM ${name} WHERE wg_id = ?`, wg1)),
    rows('SELECT * FROM wgs WHERE id = ?', wg1),
    rows(`SELECT * FROM users WHERE id IN (${people})`),
    rows(`SELECT * FROM sessions WHERE user_id IN (${people})`),
    rows(
      'SELECT s.* FROM expense_shares s JOIN expenses e ON e.id = s.expense_id WHERE e.wg_id = ?',
      wg1,
    ),
  ];
}

const contractKeys = operations([
  ...new Set(Object.values(contract.paths).flatMap((m) => Object.values(m).map((o) => o.tags[0]!))),
]).map((e) => `${e.method.toUpperCase()} ${e.template}`);

let ids: Ids;
let table: Record<string, Attempt[]>;

beforeAll(async () => {
  ids = await fillFirstHousehold();
  await fillSecondHousehold();
  const own = {
    task: await newTask(b1, b1, 'Balkon'),
    taskOfB2: await newTask(b1, b2, 'Herd'),
  };
  table = attempts(ids, own);
});

const leaks = (text: string) =>
  [MARK.slice(0, 8), String(AMOUNT), String(CART_AMOUNT), ...ids.emails].filter((secret) =>
    text.toLowerCase().includes(secret.toLowerCase()),
  );

async function attempt(key: string, { url, body, status, who = b1 }: Attempt) {
  const [verb, template] = key.split(' ') as [string, string];
  const method = verb.toLowerCase() as Method;
  const path = url ?? template;
  const before = { all: everything(), first: firstHousehold() };
  const test = who
    ? call(api, who, method, path)
    : request(api.app)[method](path).set('X-WG-Client', 'native');
  const res = await (body === undefined ? test : test.send(body));
  expect(res.status, `${key} ${res.text}`).toBe(status);
  expectContract(res);
  expect(leaks(res.text), `${key} zeigt Daten aus WG 1`).toEqual([]);
  expect(firstHousehold(), `${key} hat WG 1 geändert`).toEqual(before.first);
  if (status >= 400) expect(everything(), `${key} hat etwas geändert`).toEqual(before.all);
}

it('AK-A-4g: die Probe erkennt Daten aus WG 1 in einer Antwort an WG 1', async () => {
  for (const url of ['/api/wg', '/api/tasks', '/api/expenses?months=24', '/api/shopping']) {
    const res = await call(api, a1, 'get', url);
    expect(leaks(res.text), url).not.toEqual([]);
  }
});

it('AK-A-4g: jede Operation des Vertrags hat einen Versuch aus WG 2', () => {
  expect(Object.keys(table).sort()).toEqual([...contractKeys].sort());
});

interface Month {
  month: string;
  totalCents: number;
  expenses: { title: string; amountCents: number }[];
}
interface Share {
  person: { id: number };
  totalCents: number;
}

it('AK-A-4g: Monatsliste und Statistik von WG 2 zählen nur eigene Ausgaben', async () => {
  const list = await send(wanda, 'get', '/api/expenses?months=24');
  const months = (list.months as Month[]).map((m) => ({
    month: m.month,
    totalCents: m.totalCents,
    expenses: m.expenses.map((e) => `${e.title} ${e.amountCents}`),
  }));
  expect(months).toEqual([
    { month: '2026-12', totalCents: 4_000, expenses: ['Putzzeug 4000'] },
    { month: '2026-11', totalCents: 1_200, expenses: ['Einkauf 1200'] },
    { month: '2026-09', totalCents: 90_000, expenses: ['Miete 90000'] },
  ]);
  expect([list.olderMonths, list.nextBefore]).toEqual([0, null]);
  const newest = await send(wanda, 'get', '/api/expenses?months=1');
  expect([newest.olderMonths, newest.nextBefore]).toEqual([2, '2026-12']);

  const stats = await send(wanda, 'get', '/api/expense-stats');
  expect({
    ...stats,
    byPayer: (stats.byPayer as Share[]).map((p) => [p.person.id, p.totalCents]),
  }).toEqual({
    month: '2026-12',
    totalCents: 4_000,
    myShareCents: 1_000,
    totalWithoutRentCents: 4_000,
    byCategory: [{ category: 'household', totalCents: 4_000 }],
    byPayer: [
      [b1.id, 4_000],
      [b2.id, 0],
      [b3.id, 0],
      [wanda.id, 0],
    ],
    history: [
      ['2026-07', 0],
      ['2026-08', 0],
      ['2026-09', 0],
      ['2026-10', 0],
      ['2026-11', 1_200],
      ['2026-12', 4_000],
    ].map(([month, totalWithoutRentCents]) => ({ month, totalWithoutRentCents })),
  });
});

it('AK-A-4g: Ausgleich und Übersicht von WG 2 rechnen nur mit eigenen Daten', async () => {
  const settlement = (await send(wanda, 'get', '/api/settlement')) as unknown as {
    balances: { person: { id: number }; balanceCents: number }[];
    suggestions: { from: { id: number }; to: { id: number }; amountCents: number }[];
    payments: { amountCents: number }[];
    lastPaymentId: number;
  };
  expect(settlement.balances.map((b) => [b.person.id, b.balanceCents])).toEqual([
    [b1.id, -20_100],
    [b2.id, 43_000],
    [b3.id, 0],
    [wanda.id, -22_900],
  ]);
  expect(settlement.suggestions.map((s) => [s.from.id, s.to.id, s.amountCents])).toEqual([
    [wanda.id, b2.id, 22_900],
    [b1.id, b2.id, 20_100],
  ]);
  expect(settlement.payments.map((p) => p.amountCents)).toEqual([23_500]);
  const newest = 'SELECT MAX(id) FROM payments WHERE from_user_id = ?';
  expect(settlement.lastPaymentId).toBe(column(newest, b3.id));

  const overview = await send(wanda, 'get', '/api/overview');
  const items = overview.shoppingItems as { name: string }[];
  expect(overview.balanceCents).toBe(-22_900);
  expect(overview.shoppingOpenCount).toBe(2);
  expect(items.map((i) => i.name).sort()).toEqual(['Hafer', 'Seife']);
});

it('AK-A-4g: WG 2 liest und ändert über keinen Endpunkt etwas aus WG 1', async () => {
  for (const [key, list] of Object.entries(table)) {
    for (const one of list) await attempt(key, one);
  }
});
