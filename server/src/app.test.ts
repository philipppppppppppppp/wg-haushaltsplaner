import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { createLogger } from './lib/logger.js';

let dist: string;

beforeAll(() => {
  dist = mkdtempSync(path.join(tmpdir(), 'wg-dist-'));
  mkdirSync(path.join(dist, 'assets'));
  writeFileSync(path.join(dist, 'index.html'), '<title>Testseite</title>');
  writeFileSync(path.join(dist, 'assets', 'a.js'), 'export {};');
});
afterAll(() => rmSync(dist, { recursive: true, force: true }));

const app = (clientDist = dist) =>
  createApp({
    db: openDatabase(':memory:'),
    config: loadConfig({ CLIENT_DIST: clientDist }),
    logger: createLogger('error', () => {}),
    now: () => new Date('2026-12-26T12:00:00Z'),
  });

describe('API', () => {
  it('meldet sich unter /api/health gesund', async () => {
    const res = await request(app()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('antwortet auf unbekannte API-Pfade mit 404 im Fehlerformat', async () => {
    const res = await request(app()).post('/api/gibt-es-nicht').set('X-WG-Client', 'web');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NICHT_GEFUNDEN');
  });

  it.each(['{kaputt', '"nur ein Text"'])('antwortet auf JSON %s mit 400', async (body) => {
    const res = await request(app())
      .post('/api/health')
      .set('X-WG-Client', 'web')
      .set('Content-Type', 'application/json')
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNGUELTIGE_EINGABE');
  });

  it('lehnt zu große Anfragen mit 413 ab', async () => {
    const res = await request(app())
      .post('/api/health')
      .set('X-WG-Client', 'web')
      .send({ text: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });
});

describe('Ausliefern des Clients', () => {
  it.each(['/', '/kosten/42'])('liefert für %s die index.html', async (url) => {
    const res = await request(app()).get(url);
    expect(res.status).toBe(200);
    expect(res.text).toContain('Testseite');
  });

  it('liefert Dateien aus und gibt für fehlende Assets 404', async () => {
    expect((await request(app()).get('/assets/a.js')).status).toBe(200);
    expect((await request(app()).get('/assets/fehlt.js')).status).toBe(404);
  });

  it('läuft ohne gebauten Client nur als API', async () => {
    const res = await request(app(path.join(dist, 'fehlt'))).get('/');
    expect(res.status).toBe(404);
  });
});
