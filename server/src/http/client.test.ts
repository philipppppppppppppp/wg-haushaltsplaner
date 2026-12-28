import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import request from 'supertest';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/database.js';
import { createLogger } from '../lib/logger.js';

const SCRIPT = `export const text = '${'wg '.repeat(200)}';`;
const PAGE = '<!doctype html><title>Testseite</title>';
const YEAR = 'public, max-age=31536000, immutable';
const FILES: Record<string, string> = {
  'index.html': PAGE,
  'icon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
  'theme.js': SCRIPT,
  'assets/index-abc.js': SCRIPT,
  'assets/index-abc.css': 'body { margin: 0; }',
};
const BINARY = ['assets/bild-abc.png', 'assets/schrift-abc.woff2'];

let root: string;
const folders = { packed: '', plain: '' };

function build(name: string, packed: boolean): string {
  const dir = path.join(root, name);
  mkdirSync(path.join(dir, 'assets'), { recursive: true });
  for (const [file, content] of Object.entries(FILES)) {
    writeFileSync(path.join(dir, file), content);
    if (!packed) continue;
    writeFileSync(path.join(dir, `${file}.br`), brotliCompressSync(content));
    writeFileSync(path.join(dir, `${file}.gz`), gzipSync(content));
  }
  for (const file of BINARY) writeFileSync(path.join(dir, file), 'x'.repeat(2000));
  return dir;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'wg-client-'));
  writeFileSync(path.join(root, 'geheim.txt'), 'geheim');
  folders.packed = build('packed', true);
  folders.plain = build('plain', false);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const app = (clientDist = folders.packed) =>
  createApp({
    db: openDatabase(':memory:'),
    config: loadConfig({ CLIENT_DIST: clientDist }),
    logger: createLogger('error', () => {}),
    now: () => new Date('2026-12-28T12:00:00Z'),
  });

const get = (url: string, encoding: string, server = app()) =>
  request(server).get(url).set('Accept-Encoding', encoding);

describe('Vorkomprimierte Dateien', () => {
  it.each([
    ['gzip, deflate, br, zstd', 'br'],
    ['gzip, deflate', 'gzip'],
    ['br;q=0, gzip', 'gzip'],
    ['*', 'br'],
    ['identity', undefined],
    ['br;q=0, gzip;q=0', undefined],
  ])('antwortet auf Accept-Encoding „%s“ mit %s', async (accept, encoding) => {
    const res = await get('/assets/index-abc.js', accept);
    expect(res.status).toBe(200);
    expect(res.headers['content-encoding']).toBe(encoding);
    expect(res.headers['content-type']).toBe('text/javascript; charset=utf-8');
    expect(res.headers.vary).toBe('Accept-Encoding');
    expect(res.headers['cache-control']).toBe(YEAR);
    // supertest packt selbst aus.
    expect(res.text).toBe(SCRIPT);
  });

  it.each([
    ['/', 'text/html; charset=utf-8', 'no-cache'],
    ['/kosten/42', 'text/html; charset=utf-8', 'no-cache'],
    ['/index.html', 'text/html; charset=utf-8', 'no-cache'],
    ['/icon.svg', 'image/svg+xml', 'no-cache'],
    ['/theme.js', 'text/javascript; charset=utf-8', 'no-cache'],
    ['/assets/index-abc.css', 'text/css; charset=utf-8', YEAR],
  ])('%s: %s, komprimiert und unkomprimiert mit „%s“', async (url, type, cache) => {
    for (const encoding of ['br', 'identity']) {
      const res = await get(url, encoding);
      expect(res.headers['content-type']).toBe(type);
      expect(res.headers['cache-control']).toBe(cache);
      expect(res.headers.vary).toBe('Accept-Encoding');
    }
  });

  it.each(BINARY)('%s bleibt unverändert und darf ein Jahr bleiben', async (file) => {
    const res = await get(`/${file}`, 'br, gzip');
    expect(res.headers['content-encoding']).toBeUndefined();
    expect(res.headers['content-length']).toBe('2000');
    expect(res.headers['cache-control']).toBe(YEAR);
  });

  it.each(['/', '/assets/index-abc.js'])(
    '%s: jede Fassung hat ihr ETag und antwortet damit 304',
    async (url) => {
      const tags = new Set<string>();
      for (const encoding of ['br', 'gzip', 'identity']) {
        const first = await get(url, encoding);
        tags.add(first.headers.etag!);
        const second = await get(url, encoding).set('If-None-Match', first.headers.etag!);
        expect(second.status).toBe(304);
        expect(second.headers.vary).toBe('Accept-Encoding');
        expect(second.headers['cache-control']).toBe(first.headers['cache-control']);
      }
      expect(tags.size).toBe(3);
    },
  );

  it('antwortet auf HEAD mit denselben Kopfzeilen', async () => {
    const full = await get('/assets/index-abc.js', 'br');
    const head = await request(app()).head('/assets/index-abc.js').set('Accept-Encoding', 'br');
    expect(head.status).toBe(200);
    expect(head.headers['content-encoding']).toBe('br');
    expect(head.headers['content-length']).toBe(full.headers['content-length']);
  });

  it('liefert Teilabrufe aus der unkomprimierten Datei', async () => {
    const res = await get('/assets/index-abc.js', 'br').set('Range', 'bytes=0-5');
    expect(res.status).toBe(206);
    expect(res.headers['content-encoding']).toBeUndefined();
    expect(res.text).toBe(SCRIPT.slice(0, 6));
  });

  it.each(['/assets/fehlt.js', '/assets/', '/assets/..%2f..%2fgeheim.txt'])(
    '%s bleibt ein Fehler, den sich niemand merkt',
    async (url) => {
      const res = await get(url, 'br, gzip');
      expect([403, 404]).toContain(res.status);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['content-encoding']).toBeUndefined();
    },
  );

  it.each([
    ['/assets/index-abc.js', 'br', 'If-Match', '"falsch"', 412],
    ['/assets/index-abc.js', 'identity', 'If-Match', '"falsch"', 412],
    ['/assets/index-abc.js', 'br', 'Range', 'bytes=999999-', 416],
    ['/', 'br', 'If-Match', '"falsch"', 412],
  ])('%s (%s) mit %s %s: %i, den sich niemand merkt', async (url, encoding, name, value, status) => {
    const res = await get(url, encoding).set(name, value);
    expect(res.status).toBe(status);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(res.headers['content-encoding']).toBeUndefined();
  });

  it('meldet eine inzwischen fehlende Startseite als JSON', async () => {
    const dir = build('ohne-seite', true);
    const server = app(dir);
    for (const file of ['index.html', 'index.html.br', 'index.html.gz']) {
      unlinkSync(path.join(dir, file));
    }
    const res = await get('/kosten', 'br', server);
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-encoding']).toBeUndefined();
  });

  it('liefert ohne vorkomprimierte Dateien normal aus', async () => {
    const res = await get('/assets/index-abc.js', 'br, gzip', app(folders.plain));
    expect(res.status).toBe(200);
    expect(res.headers['content-encoding']).toBeUndefined();
    expect(res.headers['cache-control']).toBe(YEAR);
    expect(res.text).toBe(SCRIPT);
  });

  it('fällt auf die Datei selbst zurück, wenn die Fassung inzwischen fehlt', async () => {
    const dir = build('rebuilt', true);
    const server = app(dir);
    unlinkSync(path.join(dir, 'assets', 'index-abc.js.br'));
    unlinkSync(path.join(dir, 'index.html.br'));
    for (const [url, text] of [
      ['/assets/index-abc.js', SCRIPT],
      ['/', PAGE],
    ] as const) {
      const res = await get(url, 'br', server);
      expect(res.status).toBe(200);
      expect(res.headers['content-encoding']).toBeUndefined();
      expect(res.text).toBe(text);
    }
  });
});
