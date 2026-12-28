/**
 * Integrationstest #10: der gestartete Server (eigener Prozess, src/index.ts) mit echter
 * SQLite-Datei, angesprochen mit echten HTTP-Anfragen, einmal wie der Browser (Cookie) und
 * einmal wie die native App (Bearer). Dazu die Demo-Daten aus `db:seed`.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays, dayOf } from '../domain/clock.js';
import { expectContract } from './contract.js';

const serverDir = fileURLToPath(new URL('../..', import.meta.url));
let dir: string;
let base: string;
let server: ChildProcess;
let env: NodeJS.ProcessEnv;

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

const node = ['--import', 'tsx'];

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'wg-routen-'));
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  env = {
    ...process.env,
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: String(port),
    DB_PATH: path.join(dir, 'wg.db'),
    CLIENT_DIST: path.join(dir, 'kein-client'),
    LOG_LEVEL: 'error',
  };
  const seeded = spawnSync(process.execPath, [...node, 'src/db/seed-cli.ts'], {
    cwd: serverDir,
    env,
  });
  expect(seeded.status, String(seeded.stderr)).toBe(0);
  server = spawn(process.execPath, [...node, 'src/index.ts'], {
    cwd: serverDir,
    env,
    stdio: 'ignore',
  });
  await vi.waitFor(() => fetch(`${base}/api/health`), {
    timeout: 20_000,
    interval: 100,
  });
}, 60_000);

afterAll(() => {
  server.kill('SIGTERM');
  rmSync(dir, { recursive: true, force: true });
});

interface Answer {
  status: number;
  // Antworten sind gegen den Vertrag geprüft; für den Ablauf reicht ein loser Typ.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

/** Ein Gerät: merkt sich Cookie oder Token und prüft jede Antwort gegen den Vertrag. */
function device(kind: 'web' | 'native') {
  let credentials: Record<string, string> = {};

  async function send(method: string, url: string, body?: object): Promise<Answer> {
    const res = await fetch(base + url, {
      method,
      headers: {
        'X-WG-Client': kind,
        ...(body && { 'Content-Type': 'application/json' }),
        ...credentials,
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    const json: unknown = text ? JSON.parse(text) : {};
    const headers = Object.fromEntries(res.headers);
    expectContract({ status: res.status, body: json, text, headers }, { method, path: url });
    const cookie = res.headers.getSetCookie()[0]?.split(';')[0];
    if (cookie && kind === 'web') credentials = { Cookie: cookie };
    const { token } = json as { token?: string };
    if (token) credentials = { Authorization: `Bearer ${token}` };
    return { status: res.status, body: json };
  }

  /** Erwartet den Status und gibt den Body zurück. */
  async function ok(method: string, url: string, body?: object, status = 200) {
    const answer = await send(method, url, body);
    expect(answer.status, `${method} ${url} ${JSON.stringify(answer.body)}`).toBe(status);
    return answer.body;
  }

  return { send, ok, hasCredentials: () => Object.keys(credentials) };
}

type Device = ReturnType<typeof device>;

async function register(kind: 'web' | 'native', name: string) {
  const phone = device(kind);
  const input = {
    name,
    email: `${name}.${kind}@example.org`,
    password: 'ein-gutes-langes-passwort',
  };
  const session = await phone.ok('POST', '/api/auth/register', input, 201);
  return { ...phone, id: session.user.id as number };
}

type Member = Awaited<ReturnType<typeof register>>;

async function household(kind: 'web' | 'native') {
  const lea = await register(kind, 'Lea');
  const mo = await register(kind, 'Mo');
  const wg = await lea.ok('POST', '/api/wg', { name: 'WG Ulmenweg' }, 201);
  expect((await mo.send('GET', '/api/tasks')).status).toBe(409);
  await mo.ok('POST', '/api/wg/join', { code: wg.inviteCode });
  return { lea, mo };
}

const today = dayOf(new Date());

const createTask = (who: Device, title: string, assigneeId: number) =>
  who.ok('POST', '/api/tasks', { title, intervalDays: 7, dueDate: today, assigneeId }, 201);

async function completeAndUndo(lea: Member, mo: Member) {
  const task = await createTask(lea, 'Bad putzen', lea.id);
  const done = await lea.ok('POST', `/api/tasks/${task.id}/complete`, {
    dueDate: today,
  });
  expect([done.task.assignee.id, done.task.dueDate]).toEqual([mo.id, addDays(today, 7)]);
  expect((await lea.ok('GET', '/api/overview')).stats.doneLast7Days).toBe(1);
  const back = await lea.ok('POST', `/api/completions/${done.completion.id}/undo`);
  expect([back.assignee.id, back.dueDate]).toEqual([lea.id, today]);
  expect((await lea.ok('GET', '/api/completions')).completions).toEqual([]);
  return task.id as number;
}

async function swaps(lea: Member, mo: Member, taskId: number) {
  const first = await lea.ok('POST', '/api/swaps', { taskId, toUserId: mo.id }, 201);
  expect((await mo.ok('GET', '/api/overview')).counts.incomingSwaps).toBe(1);
  await mo.ok('POST', `/api/swaps/${first.id}/accept`);
  const counter = await createTask(lea, 'Müll', lea.id);
  const second = await mo.ok(
    'POST',
    '/api/swaps',
    { taskId, toUserId: lea.id, counterTaskId: counter.id },
    201,
  );
  await lea.ok('POST', `/api/swaps/${second.id}/accept`);
  const plan = await lea.ok('GET', '/api/tasks');
  const owners = new Map(
    plan.tasks.map((t: { id: number; assignee: { id: number } }) => [t.id, t.assignee.id]),
  );
  expect([owners.get(taskId), owners.get(counter.id)]).toEqual([lea.id, mo.id]);
}

async function removeAndSignOut(lea: Member, mo: Member) {
  const removed = await lea.ok('DELETE', `/api/wg/members/${mo.id}`);
  expect(removed.reassignedCount).toBe(1);
  expect((await mo.send('GET', '/api/overview')).status).toBe(409);
  expect((await lea.ok('GET', '/api/overview')).stats.open).toBe(2);
  await mo.ok('POST', '/api/auth/logout', undefined, 204);
  expect((await mo.send('GET', '/api/auth/me')).status).toBe(401);
}

it.each(['web', 'native'] as const)(
  'US-A, US-F1, US-F2: der ganze Ablauf als %s',
  { timeout: 60_000 },
  async (kind) => {
    const { lea, mo } = await household(kind);
    expect(lea.hasCredentials()).toEqual([kind === 'web' ? 'Cookie' : 'Authorization']);
    const taskId = await completeAndUndo(lea, mo);
    await swaps(lea, mo, taskId);
    await removeAndSignOut(lea, mo);
  },
);

it('Demo-Daten: Anna meldet sich an, „Mein Plan“ antwortet unter 300 ms', async () => {
  const anna = device('web');
  await anna.ok('POST', '/api/auth/login', {
    email: 'anna@wg.local',
    password: 'passwort123',
  });
  const started = performance.now();
  const overview = await anna.ok('GET', '/api/overview');
  expect(performance.now() - started).toBeLessThan(300);
  expect(overview.wgName).toBe('WG Kastanienallee 12');
  expect(overview.stats).toMatchObject({ open: 3 });
  expect(overview.counts.incomingSwaps).toBe(1);
  expect(overview.wgTaskCount).toBe(9);
  await anna.ok('GET', '/api/wg');
  await anna.ok('GET', '/api/tasks');
  await anna.ok('GET', '/api/swaps');
});

const ROCKS = ['rock', 'rock', 'rock'];

async function owners(who: Device) {
  const { tasks } = await who.ok('GET', '/api/tasks');
  return new Map<number, number>(
    tasks.map((t: { id: number; assignee: { id: number } }) => [t.id, t.assignee.id]),
  );
}

it('US-F3: herausfordern, spielen, ablehnen, zurückziehen, Verfall durch Abhaken', async () => {
  const lea = await register('web', 'Ida');
  const mo = await register('native', 'Ole');
  const wg = await lea.ok('POST', '/api/wg', { name: 'WG Birkenweg' }, 201);
  await mo.ok('POST', '/api/wg/join', { code: wg.inviteCode });
  const mine = await createTask(lea, 'Bad putzen', lea.id);
  const theirs = await createTask(lea, 'Müll', mo.id);
  const challenge = (stakeTaskId: number) =>
    lea.ok('POST', '/api/duels', { opponentId: mo.id, stakeTaskId, moves: ROCKS }, 201);

  const first = await challenge(mine.id);
  const waiting = await mo.ok('GET', '/api/overview');
  expect(waiting.counts.incomingDuels).toBe(1);
  const seen = [
    first,
    waiting,
    await mo.ok('GET', '/api/duels'),
    await lea.ok('GET', '/api/duels'),
  ];
  expect(JSON.stringify(seen)).not.toContain('rock');

  const play = { stakeTaskId: theirs.id, moves: ['paper', 'paper', 'paper'] };
  const played = await mo.ok('POST', `/api/duels/${first.id}/play`, play);
  expect([played.result.winner.id, played.result.transferredTask.id]).toEqual([mo.id, theirs.id]);
  expect((await owners(lea)).get(theirs.id)).toBe(lea.id);
  expect((await mo.send('POST', `/api/duels/${first.id}/play`, play)).status).toBe(409);

  const declined = await challenge(mine.id);
  await mo.ok('POST', `/api/duels/${declined.id}/decline`);
  const withdrawn = await challenge(mine.id);
  await lea.ok('POST', `/api/duels/${withdrawn.id}/withdraw`);
  const expired = await challenge(mine.id);
  await lea.ok('POST', `/api/tasks/${mine.id}/complete`, { dueDate: today });
  expect((await mo.send('POST', `/api/duels/${expired.id}/decline`)).status).toBe(409);

  const { incoming, outgoing, history } = await mo.ok('GET', '/api/duels');
  expect([incoming, outgoing]).toEqual([[], []]);
  expect(history.map((d: { status: string }) => d.status).sort()).toEqual([
    'declined',
    'expired',
    'finished',
    'withdrawn',
  ]);
}, 60_000);

/** Anfrage mit Zeitmessung: Q-LE-1, Antwort mit Demo-Daten unter 300 ms. */
async function quick(who: Device, method: string, url: string, body?: object, status = 200) {
  const started = performance.now();
  const answer = await who.ok(method, url, body, status);
  expect(performance.now() - started, `${method} ${url}`).toBeLessThan(300);
  return answer;
}

async function demoExpenses(anna: Device, payerId: number) {
  const page = await quick(anna, 'GET', '/api/expenses?months=24');
  expect(page.months).toHaveLength(6);
  await quick(anna, 'GET', '/api/expense-stats');
  const input = {
    amountCents: 999,
    category: 'household',
    date: today,
    payerId,
    participantIds: [payerId],
  };
  const made = await quick(anna, 'POST', '/api/expenses', input, 201);
  await quick(anna, 'PUT', `/api/expenses/${made.id}`, {
    ...input,
    title: 'Schwamm',
  });
  await quick(anna, 'DELETE', `/api/expenses/${made.id}`);
  await quick(anna, 'POST', `/api/expenses/${made.id}/restore`);
}

async function demoSettlement(anna: Device) {
  const { suggestions, lastPaymentId } = await quick(anna, 'GET', '/api/settlement');
  const [first] = suggestions;
  const transfer = {
    fromUserId: first.from.id,
    toUserId: first.to.id,
    amountCents: first.amountCents,
    lastPaymentId,
  };
  const paid = await quick(anna, 'POST', '/api/settlement/payments', transfer, 201);
  await quick(anna, 'POST', `/api/settlement/payments/${paid.payment.id}/undo`, undefined, 204);
}

async function demoShopping(anna: Device) {
  expect((await quick(anna, 'GET', '/api/shopping')).items).toHaveLength(6);
  const item = await quick(anna, 'POST', '/api/shopping/items', { name: 'Reis' }, 201);
  await quick(anna, 'PATCH', `/api/shopping/items/${item.id}`, {
    inCart: true,
  });
  await quick(anna, 'DELETE', `/api/shopping/items/${item.id}`);
  await quick(anna, 'POST', `/api/shopping/items/${item.id}/restore`);
  const { items } = await quick(anna, 'GET', '/api/shopping');
  const itemIds = items.filter((i: { inCart: boolean }) => i.inCart).map((i: { id: number }) => i.id);
  const body = { amountCents: 2000, itemIds };
  const done = await quick(anna, 'POST', '/api/shopping/checkout', body, 201);
  expect(done.removedCount).toBe(3);
  const url = `/api/shopping/checkouts/${done.checkoutId}/undo`;
  await quick(anna, 'POST', url, undefined, 204);
}

it('Demo-Daten: Kosten, Ausgleich und Einkauf antworten unter 300 ms', async () => {
  const anna = device('web');
  const { user } = await anna.ok('POST', '/api/auth/login', {
    email: 'anna@wg.local',
    password: 'passwort123',
  });
  await demoExpenses(anna, user.id);
  await demoSettlement(anna);
  await demoShopping(anna);
  const overview = await quick(anna, 'GET', '/api/overview');
  expect(overview.shoppingOpenCount).toBe(4);
  expect(overview.balanceCents).not.toBe(0);
});
