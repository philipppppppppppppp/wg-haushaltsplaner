// Misst einen fertig gebauten Stand (server/dist, client/dist) mit frischer Demo-Datenbank.
// Aufruf: node docs/qa/leistung/messen.mjs <projektordner> <ausgabe.json>
//   --nur=lighthouse,laden,spiele,wechsel,server   nur diese Teile
//   --seiten=/,/kosten   --spiele=fallobst         nur diese Seiten oder Spiele
//   --laeufe=1                                     statt 3 Läufen
// Eine vorhandene Ausgabedatei wird ergänzt: Nur das neu Gemessene wird ersetzt.
// Umgebung: LIGHTHOUSE_DIR (Ordner mit node_modules/lighthouse), CHROME_PATH (eigenes Chrome).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ladeMessung, lighthouseMessung, SEITEN, serverMessung, wechselMessung } from './seiten.mjs';
import { SPIELE, spieleMessung } from './spiele.mjs';
import { tabelle } from './tabelle.mjs';
import { starteServer } from './umgebung.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { nur: { type: 'string' }, seiten: { type: 'string' }, spiele: { type: 'string' }, laeufe: { type: 'string', default: '3' } },
});
const [projekt, ausgabe] = positionals;
if (!projekt || !ausgabe) {
  console.error('Aufruf: node docs/qa/leistung/messen.mjs <projektordner> <ausgabe.json>');
  process.exit(1);
}

const liste = (text, alle) => (text ? text.split(',') : alle);
const laeufe = Number(values.laeufe);
const seiten = liste(values.seiten, SEITEN);
const spiele = liste(values.spiele, Object.keys(SPIELE));
const TEILE = {
  lighthouse: (basis) => lighthouseMessung({ basis, seiten, laeufe }),
  laden: (basis) => ladeMessung({ basis, seiten: seiten.filter((s) => ['/anmelden', '/', '/duelle', '/kosten'].includes(s)), laeufe }),
  spiele: (basis) => spieleMessung({ basis, spiele, laeufe }),
  wechsel: (basis) => wechselMessung({ basis, laeufe }),
  server: (basis) => serverMessung({ basis }),
};

/** Teilmengen (einzelne Seiten oder Spiele) ersetzen nur ihre Einträge. */
const ergaenzt = (teil, alt, neu) => (['lighthouse', 'laden', 'spiele'].includes(teil) ? { ...alt, ...neu } : neu);

const ergebnis = existsSync(ausgabe) ? JSON.parse(readFileSync(ausgabe, 'utf8')) : {};
ergebnis.umgebung = { datum: new Date().toISOString(), node: process.version, kerne: cpus().length, laeufe };
const beginn = Date.now();
const server = await starteServer(path.resolve(projekt));
try {
  for (const teil of liste(values.nur, Object.keys(TEILE))) {
    const start = Date.now();
    ergebnis[teil] = ergaenzt(teil, ergebnis[teil], await TEILE[teil](server.basis));
    writeFileSync(ausgabe, `${JSON.stringify(ergebnis, null, 2)}\n`);
    console.log(`${teil} fertig nach ${Math.round((Date.now() - start) / 1000)} s`);
  }
} finally {
  server.beenden();
}
console.log(tabelle(ergebnis));
console.log(`Gesamt ${Math.round((Date.now() - beginn) / 1000)} s`);
