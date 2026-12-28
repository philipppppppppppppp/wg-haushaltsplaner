/**
 * Zwei WGs über alle Endpunkte (#23, AK-A-4g, Q-SE-3): In WG 1 liegt je Ressource ein Eintrag,
 * Mitglieder von WG 2 rufen jede Operation aus openapi.yaml mit diesen fremden IDs auf. Nichts
 * davon darf sichtbar oder änderbar sein. Eine neue Operation ohne Eintrag lässt den Test scheitern.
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

/** Eine vorgeschlagene Überweisung als bezahlt festhalten. */
async function paySuggestion() {
  const { suggestions, lastPaymentId } = (await send(a1, 'get', '/api/settlement')) as unknown as {
    suggestions: { from: { id: number }; to: { id: number }; amountCents: number }[];
    lastPaymentId: number | null;
  };
  const { from, to, amountCents } = suggestions[0]!;
  const body = { fromUserId: from.id, toUserId: to.id, amountCents, lastPaymentId };
  await send(a1, 'post', '/api/settlement/payments', body);
}

async function fillFirstHousehold() {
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

it('AK-A-4g: WG 2 liest und ändert über keinen Endpunkt etwas aus WG 1', async () => {
  for (const [key, list] of Object.entries(table)) {
    for (const one of list) await attempt(key, one);
  }
});
