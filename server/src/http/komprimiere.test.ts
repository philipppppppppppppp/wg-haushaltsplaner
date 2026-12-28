/** Der Schritt im Client-Build, der die Fassungen für client.ts erzeugt. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';

const repo = (file: string) => fileURLToPath(new URL(`../../../${file}`, import.meta.url));
const TEXT = ['index.html', 'icon.svg', 'manifest.json', 'assets/index-abc.js', 'assets/a.css'];
const BINARY = ['assets/bild.png', 'assets/bild.webp', 'assets/schrift.woff2'];
const content = (file: string) => `${file} ${'wg '.repeat(200)}`;

let dir: string;

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'wg-komprimiere-'));
  mkdirSync(path.join(dir, 'assets'));
  for (const file of [...TEXT, ...BINARY]) writeFileSync(path.join(dir, file), content(file));
  execFileSync(process.execPath, [repo('scripts/komprimiere.mjs'), dir]);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const read = (file: string) => readFileSync(path.join(dir, file));

it.each(TEXT)('%s bekommt eine Brotli- und eine gzip-Fassung', (file) => {
  expect(brotliDecompressSync(read(`${file}.br`)).toString()).toBe(content(file));
  expect(gunzipSync(read(`${file}.gz`)).toString()).toBe(content(file));
});

it.each(BINARY)('%s bekommt keine Fassung', (file) => {
  expect(existsSync(path.join(dir, `${file}.br`))).toBe(false);
  expect(existsSync(path.join(dir, `${file}.gz`))).toBe(false);
});

it('läuft beim Bauen des Clients nach Vite', () => {
  const { scripts } = JSON.parse(readFileSync(repo('client/package.json'), 'utf8')) as {
    scripts: { build: string };
  };
  expect(scripts.build).toMatch(/vite build && node \.\.\/scripts\/komprimiere\.mjs dist$/);
});
