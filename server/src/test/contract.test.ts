import express from 'express';
import request from 'supertest';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/database.js';
import { AppError, errorHandler } from '../lib/errors.js';
import { createLogger } from '../lib/logger.js';
import { contractViolations, expectContract } from './contract.js';

const logger = createLogger('error', () => {});

/** Kleine App, die genau das antwortet, was der Test vorgibt. */
function fake(status: number, body?: object) {
  const app = express();
  app.use((_req, res) => {
    if (body) res.status(status).json(body);
    else res.status(status).end();
  });
  return request(app);
}

describe('Vertragstest-Helfer (Q-KO-1)', () => {
  it('AK-M-3b: GET /api/health der echten App passt zum Vertrag', async () => {
    const app = createApp({
      db: openDatabase(':memory:'),
      config: loadConfig({}),
      logger,
      now: () => new Date('2026-12-26T12:00:00Z'),
    });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expectContract(res);
  });

  it('erkennt ein zusätzliches Feld in der Antwort', async () => {
    const res = await fake(200, { status: 'ok', geheim: 1 }).get('/api/health');
    expect(() => expectContract(res)).toThrow(/additional properties.*geheim/);
  });

  it.each([
    ['falschen Wert', 200, { status: 'kaputt' }],
    ['fehlendes Feld', 200, {}],
    ['nicht dokumentierten Status', 418, { status: 'ok' }],
  ])('erkennt %s', async (_name, status, body) => {
    const res = await fake(status, body).get('/api/health');
    expect(contractViolations(res)).not.toEqual([]);
  });

  it('erkennt einen Pfad, den der Vertrag nicht kennt', async () => {
    const res = await fake(200, {}).get('/api/gibt-es-nicht');
    expect(contractViolations(res)[0]).toMatch(/steht nicht im Vertrag/);
  });

  it('erkennt Inhalt bei 204 und erlaubt eine leere Antwort', async () => {
    const empty = await fake(204).post('/api/auth/logout');
    expectContract(empty);
    const filled = await fake(200, {}).post('/api/auth/logout');
    expect(contractViolations(filled)).not.toEqual([]);
  });

  it('findet Pfade mit ID und ignoriert die Abfrage', async () => {
    const res = await fake(200, { undoUntil: '2026-12-26T12:10:00.000Z' }).delete(
      '/api/tasks/7?x=1',
    );
    expectContract(res);
  });

  it('nimmt Fehler aus errorHandler an, aber keinen fremden Code', async () => {
    const app = express();
    app.post('/api/tasks', () => {
      throw new AppError(409, 'KEINE_WG', 'Gründe zuerst eine WG.');
    });
    app.post('/api/swaps', () => {
      throw new AppError(409, 'KORB_LEER', 'Falscher Code für diesen Pfad.');
    });
    app.use(errorHandler(logger));
    expectContract(await request(app).post('/api/tasks'));
    expect(contractViolations(await request(app).post('/api/swaps'))).not.toEqual([]);
  });
});
