// Server des zu messenden Stands, Browser, Anmeldung und kleine Helfer für die Messungen.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

export const ANNA = { email: 'anna@wg.local', password: 'passwort123' };
export const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
/** „Fast 3G“ wie in docs/qa/integrationstests/minispiele.md: 562 ms Umlauf, 180 kB/s. */
const FAST_3G = { offline: false, latency: 562, downloadThroughput: 180 * 1024, uploadThroughput: 84 * 1024 };

export const runden = (wert, stellen = 0) => (wert == null ? null : Number(wert.toFixed(stellen)));

export function quantil(werte, anteil) {
  const sortiert = [...werte].sort((a, b) => a - b);
  return sortiert[Math.min(sortiert.length - 1, Math.ceil(anteil * sortiert.length) - 1)];
}

/** Median je Feld über mehrere Läufe; Felder ohne Zahl kommen aus dem ersten Lauf. */
export function medianVon(laeufe) {
  const [erster] = laeufe;
  if (typeof erster !== 'object' || erster === null || Array.isArray(erster)) {
    const zahlen = laeufe.filter((w) => typeof w === 'number');
    if (zahlen.length === 0) return erster;
    zahlen.sort((a, b) => a - b);
    return zahlen[Math.floor((zahlen.length - 1) / 2)];
  }
  return Object.fromEntries(Object.keys(erster).map((k) => [k, medianVon(laeufe.map((l) => l[k]))]));
}

export async function wiederholt(anzahl, lauf) {
  const laeufe = [];
  for (let i = 0; i < anzahl; i += 1) laeufe.push(await lauf());
  return { median: medianVon(laeufe), laeufe };
}

export const freierPort = () =>
  new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

async function wartetAuf(url) {
  for (let i = 0; i < 200; i += 1) {
    const antwort = await fetch(url).catch(() => null);
    if (antwort?.ok) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server antwortet nicht: ${url}`);
}

/** Frische Datenbank, Demo-WG, Server auf eigenem Port. `vorab` sind Node-Optionen (feste Uhr). */
export async function starteServer(projekt, vorab = []) {
  const ordner = mkdtempSync(path.join(tmpdir(), 'wg-messen-'));
  const port = await freierPort();
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: String(port),
    DB_PATH: path.join(ordner, 'wg.db'),
    CLIENT_DIST: path.join(projekt, 'client', 'dist'),
    RATE_LIMIT_DISABLED: 'true',
    LOG_LEVEL: 'warn',
  };
  const dist = path.join(projekt, 'server', 'dist');
  const seed = spawnSync(process.execPath, [...vorab, path.join(dist, 'db', 'seed-cli.js')], { env, encoding: 'utf8' });
  if (seed.status !== 0) throw new Error(`Demo-Daten fehlgeschlagen:\n${seed.stdout}${seed.stderr}`);
  const kind = spawn(process.execPath, [...vorab, path.join(dist, 'index.js')], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  const beenden = () => {
    kind.kill();
    rmSync(ordner, { recursive: true, force: true });
  };
  process.once('exit', beenden);
  for (const zeichen of ['SIGINT', 'SIGTERM']) process.once(zeichen, () => process.exit(1));
  const basis = `http://127.0.0.1:${port}`;
  await wartetAuf(`${basis}/api/health`).catch((fehler) => {
    beenden();
    throw fehler;
  });
  return { basis, beenden };
}

export const starteBrowser = (args = []) =>
  chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args });

/** Meldet Anna an und liefert den Sitzungs-Cookie als „name=wert“. */
export async function sitzung(basis) {
  const antwort = await fetch(`${basis}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-WG-Client': 'web' },
    body: JSON.stringify(ANNA),
  });
  if (!antwort.ok) throw new Error(`Anmeldung fehlgeschlagen: ${antwort.status}`);
  return antwort.headers.getSetCookie()[0].split(';')[0];
}

export async function handyKontext(browser, basis, angemeldet) {
  const kontext = await browser.newContext({ ...HANDY, baseURL: basis, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  if (angemeldet) {
    const antwort = await kontext.request.post('/api/auth/login', { headers: { 'X-WG-Client': 'web' }, data: ANNA });
    if (!antwort.ok()) throw new Error(`Anmeldung fehlgeschlagen: ${antwort.status()}`);
  }
  return kontext;
}

/** Zählt per CDP, was über die Leitung geht. Ohne `drossle` bleibt das Netz ungebremst. */
export async function netz(seite) {
  const cdp = await seite.context().newCDPSession(seite);
  let zahlen;
  const offen = new Set();
  let zuletzt = Date.now();
  const neu = () => (zahlen = { bytes: 0, anfragen: 0, nichtGeaendert: 0, ausCache: 0 });
  neu();
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', ({ requestId, request }) => {
    if (!request.url.startsWith('http')) return;
    offen.add(requestId);
    zahlen.anfragen += 1;
  });
  cdp.on('Network.requestServedFromCache', () => (zahlen.ausCache += 1));
  cdp.on('Network.responseReceivedExtraInfo', ({ statusCode }) => {
    if (statusCode === 304) zahlen.nichtGeaendert += 1;
  });
  const fertig = ({ requestId, encodedDataLength = 0 }) => {
    if (!offen.delete(requestId)) return;
    zahlen.bytes += encodedDataLength;
    zuletzt = Date.now();
  };
  cdp.on('Network.loadingFinished', fertig);
  cdp.on('Network.loadingFailed', fertig);
  return {
    async drossle() {
      await cdp.send('Network.emulateNetworkConditions', FAST_3G);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    },
    async nurCpu() {
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    },
    neu,
    zahlen: () => ({ ...zahlen }),
    /** Wartet, bis 1,5 s lang nichts mehr lädt, und liefert den Zeitpunkt des letzten Endes. */
    async ruhe() {
      while (offen.size > 0 || Date.now() - zuletzt < 1500) await seite.waitForTimeout(100);
      return zuletzt;
    },
  };
}
