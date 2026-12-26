/**
 * Startet "npm run dev", wartet, bis Oberfläche und /api/health antworten, und beendet alles wieder.
 * Für den Workflow "frischer-rechner" (Windows, macOS, Linux), läuft genauso lokal.
 *
 * Umgebungsvariablen (alle freiwillig):
 *   START_GRENZE_SEKUNDEN  wie lange höchstens gewartet wird (Standard 180)
 *   BEGINN                 Unix-Zeit in Sekunden vor "npm install", für die Gesamtdauer (Q-FL-1)
 *   GITHUB_STEP_SUMMARY    setzt GitHub Actions selbst
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { setTimeout as warte } from 'node:timers/promises';

const BASIS = 'http://localhost:5173';
const grenze = Number(process.env.START_GRENZE_SEKUNDEN || 180);
const windows = process.platform === 'win32';

const ziele = [
  { url: `${BASIS}/`, passt: (text) => text.includes('id="root"') },
  { url: `${BASIS}/api/health`, passt: (text) => JSON.parse(text).status === 'ok' },
];

async function erreichbar({ url, passt }) {
  try {
    const antwort = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return antwort.ok && passt(await antwort.text());
  } catch {
    // Noch nicht bereit: Verbindung abgelehnt oder die Antwort ist noch kein JSON.
    return false;
  }
}

function starte() {
  // Unter Unix eine eigene Prozessgruppe, damit sich Server und Vite zusammen beenden lassen.
  const kind = spawn('npm run dev', { shell: true, detached: !windows });
  const lauf = { kind, log: '', beendet: false };
  const sammle = (daten) => (lauf.log += daten);
  kind.stdout.on('data', sammle);
  kind.stderr.on('data', sammle);
  lauf.ende = new Promise((fertig) => {
    kind.once('close', () => {
      lauf.beendet = true;
      fertig();
    });
  });
  return lauf;
}

function signal(pid, name) {
  try {
    process.kill(-pid, name);
  } catch {
    // Die Prozessgruppe ist schon weg.
  }
}

async function beende(lauf) {
  const { pid } = lauf.kind;
  if (windows) {
    spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' });
  } else {
    signal(pid, 'SIGTERM');
    await Promise.race([lauf.ende, warte(5000, undefined, { ref: false })]);
    signal(pid, 'SIGKILL');
  }
  await Promise.race([lauf.ende, warte(5000, undefined, { ref: false })]);
}

/** Gibt die noch nicht erreichbaren Adressen zurück (leer heißt: alles läuft). */
async function warteAufZiele(lauf, ende) {
  let offen = ziele;
  while (offen.length > 0 && !lauf.beendet && Date.now() < ende) {
    const ergebnisse = await Promise.all(offen.map(erreichbar));
    offen = offen.filter((_, index) => !ergebnisse[index]);
    if (offen.length > 0) await warte(1000);
  }
  return offen.map((ziel) => ziel.url);
}

function protokolliere(zeile) {
  console.log(zeile);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${zeile}\n`);
  }
}

// Antwortet schon vorher jemand, würde ein fremdes Programm als Erfolg zählen.
if ((await Promise.all(ziele.map(erreichbar))).includes(true)) {
  protokolliere(`FEHLER (${process.platform}): unter ${BASIS} läuft schon etwas. Bitte erst beenden.`);
  process.exit(1);
}

const start = Date.now();
const lauf = starte();
const offen = await warteAufZiele(lauf, start + grenze * 1000);
const startdauer = Math.round((Date.now() - start) / 1000);
const grund = lauf.beendet ? '"npm run dev" hat sich vorzeitig beendet' : `nach ${grenze} s`;
await beende(lauf);

console.log(`\n--- Ausgabe von "npm run dev" ---\n${lauf.log}\n--- Ende der Ausgabe ---\n`);
if (offen.length > 0) {
  protokolliere(`FEHLER (${process.platform}): nicht erreichbar (${grund}): ${offen.join(', ')}`);
  process.exitCode = 1;
} else {
  protokolliere(`${process.platform}: Oberfläche und /api/health erreichbar nach ${startdauer} s.`);
  if (process.env.BEGINN) {
    const gesamt = Math.round(Date.now() / 1000 - Number(process.env.BEGINN));
    protokolliere(`Von "npm install" bis zum ersten Start: ${gesamt} s (Q-FL-1: unter 600 s).`);
    if (gesamt >= 600) console.log('::warning::Q-FL-1 verfehlt: der erste Start dauert zu lange.');
  }
}
