// Lighthouse, gedrosselte Ladung, Seitenwechsel und Antwortzeiten des Servers.
/* global document, window */
import { existsSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { freierPort, handyKontext, netz, quantil, runden, sitzung, starteBrowser, wiederholt } from './umgebung.mjs';

export const SEITEN = ['/anmelden', '/', '/wg-plan', '/kosten', '/einkauf', '/anwesenheit', '/duelle', '/mehr'];

/** Woran man erkennt, dass die Daten da sind: [Auswahl, Text darin]. */
const INHALT = {
  '/anmelden': ['input[type=password]', ''],
  '/': ['main', 'Bad putzen'],
  '/wg-plan': ['main', 'Küche wischen'],
  '/kosten': ['main', 'Wocheneinkauf Lidl'],
  '/einkauf': ['main', 'Hafermilch'],
  '/duelle': ['main h2', 'Verlauf'],
};

const WERTE = {
  fcp: 'first-contentful-paint',
  lcp: 'largest-contentful-paint',
  tbt: 'total-blocking-time',
  cls: 'cumulative-layout-shift',
  speedIndex: 'speed-index',
  bytes: 'total-byte-weight',
};

async function ladeLighthouse() {
  const ordner = process.env.LIGHTHOUSE_DIR;
  const kandidaten = ordner
    ? ['node_modules/lighthouse', 'lighthouse'].map((p) => path.resolve(ordner, p, 'core', 'index.js'))
    : [];
  const datei = kandidaten.find((k) => existsSync(k));
  if (!datei) {
    throw new Error(
      'Lighthouse fehlt: außerhalb des Projekts mit „npm install --prefix <ordner> lighthouse@13.9.1“ installieren und LIGHTHOUSE_DIR=<ordner> setzen.',
    );
  }
  return (await import(pathToFileURL(datei).href)).default;
}

function hinweise(lhr) {
  return lhr.categories.performance.auditRefs
    .filter((ref) => ref.group !== 'metrics' && ref.group !== 'hidden')
    .map((ref) => lhr.audits[ref.id])
    .filter((a) => a.score !== null && a.score < 0.9)
    .map((a) => ({
      id: a.id,
      ms: runden(a.details?.overallSavingsMs),
      bytes: runden(a.details?.overallSavingsBytes ?? a.details?.debugData?.wastedBytes),
      ersparnis: a.metricSavings,
      anzeige: a.displayValue,
    }));
}

function auswertung(lhr) {
  const punkte = (name) => runden(lhr.categories[name].score * 100);
  const werte = Object.fromEntries(
    Object.entries(WERTE).map(([k, id]) => [k, runden(lhr.audits[id].numericValue, k === 'cls' ? 3 : 0)]),
  );
  return {
    performance: punkte('performance'),
    accessibility: punkte('accessibility'),
    ...werte,
    anfragen: lhr.audits['network-requests'].details.items.length,
    hinweise: hinweise(lhr),
    a11yFehler: lhr.categories.accessibility.auditRefs
      .map((ref) => lhr.audits[ref.id])
      .filter((a) => a.score !== null && a.score < 0.9)
      .map((a) => a.id),
  };
}

/** Chrome verliert selten die Aufzeichnung (NO_NAVSTART): dann noch einmal, höchstens dreimal. */
async function einLauf(lighthouse, basis, seite, flags, versuch = 1) {
  const { lhr } = await lighthouse(basis + seite, flags);
  if (lhr.runtimeError) {
    if (versuch < 3) return einLauf(lighthouse, basis, seite, flags, versuch + 1);
    throw new Error(`Lighthouse ${seite}: ${lhr.runtimeError.message}`);
  }
  const gelandet = new URL(lhr.finalDisplayedUrl).pathname;
  if (gelandet !== seite) throw new Error(`Lighthouse ${seite}: gelandet auf ${gelandet}`);
  return auswertung(lhr);
}

export async function lighthouseMessung({ basis, seiten, laeufe }) {
  const lighthouse = await ladeLighthouse();
  const port = await freierPort();
  const browser = await starteBrowser([`--remote-debugging-port=${port}`]);
  const cookie = await sitzung(basis);
  const ergebnis = {};
  try {
    for (const seite of seiten) {
      const flags = {
        port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility'],
        disableFullPageScreenshot: true,
        ...(seite !== '/anmelden' && { extraHeaders: { Cookie: cookie } }),
      };
      ergebnis[seite] = await wiederholt(laeufe, () => einLauf(lighthouse, basis, seite, flags));
      console.log('Lighthouse', seite, ergebnis[seite].median.performance);
    }
  } finally {
    await browser.close();
  }
  return ergebnis;
}

/** Läuft im Browser: Zeit seit Navigation (oder seit `ab`), sobald Text in einem sichtbaren Element steht. */
function inhaltDa([auswahl, text, ab]) {
  const da = [...document.querySelectorAll(auswahl)].some(
    (e) => e.getClientRects().length > 0 && e.textContent.includes(text),
  );
  return da ? performance.now() - (ab ? window.__klick : 0) : false;
}

const fotoFertig = () => {
  const eintrag = performance.getEntriesByType('resource').find((e) => /kueche-[^/]+\.(webp|avif|jpe?g)$/.test(e.name));
  return eintrag ? eintrag.responseEnd : null;
};

async function besuch(kontext, url) {
  const seite = await kontext.newPage();
  const leitung = await netz(seite);
  await leitung.drossle();
  await seite.goto(url, { waitUntil: 'commit' });
  const zeit = await (await seite.waitForFunction(inhaltDa, INHALT[url], { polling: 'raf', timeout: 60_000 })).jsonValue();
  await leitung.ruhe();
  const foto = await seite.evaluate(fotoFertig);
  const zahlen = leitung.zahlen();
  await seite.close();
  return { ...zahlen, inhaltMs: runden(zeit), fotoMs: runden(foto) };
}

export async function ladeMessung({ basis, seiten, laeufe }) {
  const browser = await starteBrowser();
  const ergebnis = {};
  try {
    for (const seite of seiten) {
      const { laeufe: alle, median } = await wiederholt(laeufe, async () => {
        const kontext = await handyKontext(browser, basis, seite !== '/anmelden');
        const erster = await besuch(kontext, seite);
        const zweiter = await besuch(kontext, seite);
        await kontext.close();
        return { erster, zweiter };
      });
      ergebnis[seite] = { median, laeufe: alle };
      console.log('Laden', seite, median.erster.inhaltMs, median.zweiter.inhaltMs);
    }
  } finally {
    await browser.close();
  }
  return ergebnis;
}

const WECHSEL = [['WG-Plan', '/wg-plan'], ['Kosten', '/kosten'], ['Einkauf', '/einkauf']];

async function wechsel(seite, leitung, name, url) {
  await leitung.ruhe();
  await seite.evaluate(() => {
    document.addEventListener('click', (e) => (window.__klick = e.timeStamp), { capture: true, once: true });
  });
  leitung.neu();
  await seite.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name }).click();
  const [auswahl, text] = INHALT[url];
  const zeit = await (await seite.waitForFunction(inhaltDa, [auswahl, text, true], { polling: 'raf', timeout: 60_000 })).jsonValue();
  await leitung.ruhe();
  const { bytes, anfragen } = leitung.zahlen();
  return { ms: runden(zeit), bytes, anfragen };
}

export async function wechselMessung({ basis, laeufe }) {
  const browser = await starteBrowser();
  try {
    return await wiederholt(laeufe, async () => {
      const kontext = await handyKontext(browser, basis, true);
      const seite = await kontext.newPage();
      const leitung = await netz(seite);
      await leitung.drossle();
      await seite.goto('/');
      await seite.waitForFunction(inhaltDa, INHALT['/'], { timeout: 60_000 });
      const lauf = {};
      for (const runde of ['erster', 'zurueck']) {
        for (const [name, url] of WECHSEL) lauf[`${runde} ${url}`] = await wechsel(seite, leitung, name, url);
      }
      await kontext.close();
      return lauf;
    });
  } finally {
    await browser.close();
  }
}

/** Eine Anfrage ohne Entpacken: Dauer bis zum letzten Byte und Bytes auf der Leitung. */
const hole = (url, headers) =>
  new Promise((resolve, reject) => {
    const start = performance.now();
    http
      .get(url, { headers, agent: false }, (antwort) => {
        let bytes = 0;
        antwort.on('data', (teil) => (bytes += teil.length));
        antwort.on('end', () =>
          resolve({ ms: performance.now() - start, bytes, status: antwort.statusCode, kodierung: antwort.headers['content-encoding'] ?? null }),
        );
      })
      .on('error', reject);
  });

export async function serverMessung({ basis }) {
  const cookie = await sitzung(basis);
  const ergebnis = {};
  for (const route of ['/api/overview', '/api/tasks', '/api/expenses', '/api/wg', '/api/auth/me']) {
    const url = basis + route;
    const roh = await hole(url, { Cookie: cookie, 'Accept-Encoding': 'identity' });
    const zeiten = [];
    let letzte;
    for (let i = 0; i < 100; i += 1) {
      letzte = await hole(url, { Cookie: cookie, 'Accept-Encoding': 'br, gzip' });
      if (letzte.status !== 200) throw new Error(`${route}: Status ${letzte.status}`);
      zeiten.push(letzte.ms);
    }
    ergebnis[route] = {
      p50: runden(quantil(zeiten, 0.5), 2),
      p95: runden(quantil(zeiten, 0.95), 2),
      bytesRoh: roh.bytes,
      bytesUebertragen: letzte.bytes,
      kodierung: letzte.kodierung,
    };
  }
  return ergebnis;
}
