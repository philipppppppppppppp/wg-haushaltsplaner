import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { AppError, errorHandler } from './errors.js';
import { createLogger } from './logger.js';

function appThrowing(error: unknown, lines: string[] = []) {
  const app = express();
  app.get('/x', () => {
    throw error;
  });
  app.use(errorHandler(createLogger('debug', (line) => lines.push(line))));
  return app;
}

describe('errorHandler', () => {
  it('gibt AppError im vereinbarten Format zurück', async () => {
    const error = new AppError(409, 'KONFLIKT', 'Wähle eine andere Aufgabe.', { taskId: 'belegt' });
    const res = await request(appThrowing(error)).get('/x');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'KONFLIKT', message: error.message, fields: { taskId: 'belegt' } },
    });
  });

  it('macht aus ZodError eine 400 mit Feldern', async () => {
    const error = z.object({ title: z.string() }).safeParse({}).error;
    const res = await request(appThrowing(error)).get('/x');
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('title');
  });

  it.each([new Error('geheim'), 'text', null])(
    'antwortet bei %s mit 500 ohne Details',
    async (error) => {
      const lines: string[] = [];
      const app = appThrowing(error ?? new TypeError('geheim'), lines);
      const res = await request(app).get('/x');
      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNER_FEHLER');
      expect(JSON.stringify(res.body)).not.toContain('geheim');
      expect(lines).toHaveLength(1);
    },
  );
});
