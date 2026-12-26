/** `npm run db:seed` als echter Prozess. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthService } from '../features/auth/service.js';
import { openDatabase } from './database.js';
import { DEMO_PASSWORD } from './seed.js';

const server = fileURLToPath(new URL('../..', import.meta.url));
let dir: string;
beforeAll(() => (dir = mkdtempSync(path.join(tmpdir(), 'wg-seed-'))));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function seed(env: Record<string, string>) {
  return spawnSync(process.execPath, ['--import', 'tsx', 'src/db/seed-cli.ts'], {
    cwd: server,
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
}

// scrypt braucht je Aufruf bewusst Zeit.
describe('db:seed', { timeout: 30_000 }, () => {
  it('AK-A-1d: legt die Demo-WG an, ist wiederholbar, und Anna kann sich anmelden', async () => {
    const DB_PATH = path.join(dir, 'demo.db');
    const first = seed({ DB_PATH });
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toContain('Demo-WG angelegt');
    const second = seed({ DB_PATH });
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain('schon da');

    const db = openDatabase(DB_PATH);
    expect(db.prepare('SELECT count(*) FROM users').pluck().get()).toBe(4);
    const auth = createAuthService(db, {
      now: () => new Date(),
      googleClientIds: [],
      appleClientIds: [],
    });
    const session = await auth.login(
      { email: 'anna@wg.local', password: DEMO_PASSWORD },
      { client: 'web' },
    );
    expect(auth.getMe({ userId: session.user.id }).wg).toMatchObject({ role: 'admin' });
    db.close();
  });

  it('AK-A-4b: bricht in der Produktion ab, ohne die Datenbank anzulegen', () => {
    const DB_PATH = path.join(dir, 'produktion.db');
    const result = seed({ DB_PATH, NODE_ENV: 'production' });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Produktion');
    expect(existsSync(DB_PATH)).toBe(false);
  });
});
