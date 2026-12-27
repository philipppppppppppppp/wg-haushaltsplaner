/*
 * Gemeinsame Helfer. Jeder Test legt seine eigenen Personen und WGs an, deshalb sind die Tests
 * unabhängig voneinander und laufen parallel gegen denselben Server.
 */
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import Database from 'better-sqlite3';

export { expect };

export const PASSWORD = 'e2e-Kennwort-42';

export interface Person {
  name: string;
  email: string;
  userId: number;
  page: Page;
}

export interface TaskInfo {
  id: number;
  title: string;
  dueDate: string;
  paused: boolean;
  assignee: { id: number; name: string };
}

/** Adresse, die in keinem anderen Test vorkommt. */
export const newEmail = () => `e2e-${randomUUID()}@beispiel.test`;

async function call<T>(page: Page, method: 'get' | 'post', url: string, data?: object): Promise<T> {
  const response = await page.request[method](url, {
    headers: { 'X-WG-Client': 'web' },
    ...(data && { data }),
  });
  expect(response.ok(), `${method} ${url}: ${response.status()}`).toBe(true);
  return (await response.json()) as T;
}

async function register(page: Page, name: string): Promise<Person> {
  const email = newEmail();
  const { user } = await call<{ user: { id: number } }>(page, 'post', '/api/auth/register', {
    name,
    email,
    password: PASSWORD,
  });
  return { name, email, userId: user.id, page };
}

interface Fixtures {
  /** Eigenes Browserfenster mit eigener Sitzung; Skriptfehler lassen den Test scheitern. */
  newPage: () => Promise<Page>;
  /** WG über die API anlegen: die erste Person gründet, die anderen treten bei. */
  newFlat: (names: string[], wgName?: string) => Promise<Person[]>;
}

export const test = base.extend<Fixtures>({
  newPage: async ({ browser }, use) => {
    const errors: string[] = [];
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    await use(async () => {
      const context = await browser.newContext();
      contexts.push(context);
      context.on('weberror', (error) => errors.push(error.error().message));
      return context.newPage();
    });
    await Promise.all(contexts.map((context) => context.close()));
    expect(errors, 'Skriptfehler im Browser').toEqual([]);
  },
  newFlat: async ({ newPage }, use) => {
    await use(async (names, wgName = 'WG Prüfstand') => {
      const people: Person[] = [];
      let code = '';
      for (const name of names) {
        const person = await register(await newPage(), name);
        if (code === '') {
          const wg = await call<{ inviteCode: string }>(person.page, 'post', '/api/wg', {
            name: wgName,
          });
          code = wg.inviteCode;
        } else {
          await call(person.page, 'post', '/api/wg/join', { code });
        }
        people.push(person);
      }
      return people;
    });
  },
});

export async function createTask(owner: Person, title: string, assignee: Person): Promise<TaskInfo> {
  return call<TaskInfo>(owner.page, 'post', '/api/tasks', {
    title,
    intervalDays: 7,
    dueDate: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }),
    assigneeId: assignee.userId,
  });
}

export async function offerSwap(
  from: Person,
  to: Person,
  task: TaskInfo,
  counterTask?: TaskInfo,
): Promise<void> {
  await call(from.page, 'post', '/api/swaps', {
    taskId: task.id,
    toUserId: to.userId,
    ...(counterTask && { counterTaskId: counterTask.id }),
  });
}

/** Stand auf dem Server, unabhängig von der Oberfläche. */
export async function findTask(person: Person, title: string): Promise<TaskInfo> {
  const { tasks } = await call<{ tasks: TaskInfo[] }>(person.page, 'get', '/api/tasks');
  const found = tasks.find((task) => task.title === title);
  expect(found, `Aufgabe „${title}“`).toBeDefined();
  return found!;
}

/** Greift direkt auf die Testdatenbank zu, für Zustände ohne Weg über die Oberfläche. */
function withDb(run: (db: Database.Database) => void): void {
  const db = new Database(fileURLToPath(new URL('./.tmp/e2e.db', import.meta.url)), {
    fileMustExist: true,
  });
  try {
    db.pragma('busy_timeout = 5000');
    run(db);
  } finally {
    db.close();
  }
}

/** Lässt alle Sitzungen einer Person in der Testdatenbank ablaufen. */
export function expireSessions(userId: number): void {
  withDb((db) => {
    const { changes } = db
      .prepare('UPDATE sessions SET expires_at = ? WHERE user_id = ?')
      .run('2000-01-01T00:00:00.000Z', userId);
    expect(changes).toBeGreaterThan(0);
  });
}

/** Trägt für heute eine Abwesenheit ein (die Oberfläche dafür gibt es noch nicht). */
export function markAway(userId: number): void {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  withDb((db) => {
    const { changes } = db
      .prepare(
        `INSERT INTO absences (wg_id, user_id, from_date, to_date, reason, created_at)
         SELECT wg_id, user_id, ?, ?, 'Urlaub', ? FROM memberships
         WHERE user_id = ? AND left_at IS NULL`,
      )
      .run(today, today, new Date().toISOString(), userId);
    expect(changes).toBe(1);
  });
}

export const toast = (page: Page, text: string | RegExp) =>
  page.locator('.wg-toast').filter({ hasText: text });

/** Karte einer Aufgabe im WG-Plan. */
export const taskCard = (page: Page, title: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

export const navLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name });

export const checkOff = (page: Page, title: string) =>
  page.getByRole('button', { name: `${title} als erledigt markieren` });

/** „Tausch“ öffnen; am Handy führt der Weg über „Mehr“ (wie für echte Personen). */
export async function openSwaps(page: Page): Promise<void> {
  if (page.viewportSize()!.width < 760) {
    await navLink(page, 'Mehr').click();
    await page.getByRole('link', { name: /Zum Tausch/ }).click();
  } else {
    await navLink(page, 'Tausch').click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Tausch' })).toBeVisible();
}

/** Q-IA-1: WCAG 2.2 AA ohne schwere oder kritische Befunde. */
export async function expectNoSevereAxe(page: Page, where: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((node) => node.target.join(' ')).join(', ')}`);
  expect.soft(severe, `axe ${where}`).toEqual([]);
}
