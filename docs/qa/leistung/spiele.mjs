// Ladezeit und Bildrate der fünf Minispiele, ab dem Tippen auf die Spielkachel.
/* global requestAnimationFrame */
import { handyKontext, netz, quantil, runden, starteBrowser, wiederholt } from './umgebung.mjs';

const app = (dialog) => dialog.getByRole('application');

/** Was gespielt wird, während die Bildrate läuft. Liefert die Funktion zum Aufhören. */
async function schiessen(seite, dialog) {
  await app(dialog).press('Enter');
}

/** Dauergas endet nach etwa 3 s auf dem Dach; mit kurzem Loslassen fährt das Auto die ganze Messung. */
async function gasGeben(seite, dialog) {
  await app(dialog).focus();
  let weiter = true;
  const takt = (async () => {
    while (weiter) {
      await seite.keyboard.down('Space');
      await seite.waitForTimeout(700);
      await seite.keyboard.up('Space');
      await seite.waitForTimeout(300);
    }
  })();
  return () => {
    weiter = false;
    return takt;
  };
}

async function karteSetzen(seite, dialog) {
  // Erst nach dem Vorlauf und mit genug Kleingeld nimmt das Spiel eine Karte an.
  await seite.waitForTimeout(3500);
  const bezahlbar = dialog.locator('button.wg-karte:not(.is-teuer)').first();
  await bezahlbar.waitFor({ timeout: 30_000 });
  const platz = await bezahlbar.evaluate((k) => [...k.parentElement.querySelectorAll('button.wg-karte')].indexOf(k));
  const geld = () => dialog.locator('.wg-geld b').innerText().then(Number);
  const vorher = await geld();
  await seite.keyboard.press(String(platz + 1));
  await seite.keyboard.press('Enter');
  await seite.waitForTimeout(200);
  if ((await geld()) >= vorher) throw new Error('Trödelschlacht: Karte wurde nicht gesetzt');
}

export const SPIELE = {
  setzkasten: { name: 'Setzkasten', kachel: /Setzkasten Steine legen/, bereit: (d) => d.getByRole('group', { name: 'Deine Teile' }) },
  endspiel: { name: 'Endspiel', kachel: /Endspiel Schach/, bereit: (d) => d.getByRole('grid') },
  fallobst: { name: 'Fallobst', kachel: /Fallobst Obst/, bereit: (d) => d.locator('.wg-obst__hinweis'), spielen: schiessen },
  ueberschlag: { name: 'Überschlag', kachel: /Überschlag Mit/, bereit: (d) => d.locator('.wg-bahn__hinweis'), spielen: gasGeben },
  troedelschlacht: {
    name: 'Trödelschlacht',
    kachel: /Trödelschlacht Figuren/,
    bereit: (d) => d.locator('.wg-troedel__hinweis'),
    spielen: karteSetzen,
  },
};

/** 4 Sekunden lang die Abstände zwischen zwei Bildern. */
const bildAbstaende = () =>
  new Promise((fertig) => {
    const abstaende = [];
    let start;
    let vorher;
    const bild = (jetzt) => {
      start ??= jetzt;
      if (vorher !== undefined) abstaende.push(jetzt - vorher);
      vorher = jetzt;
      if (jetzt - start < 4000) requestAnimationFrame(bild);
      else fertig(abstaende);
    };
    requestAnimationFrame(bild);
  });

async function bildrate(seite, dialog, spiel, leitung) {
  await leitung.nurCpu();
  const laeuft = seite.evaluate(bildAbstaende);
  // Trödelschlacht braucht Vorlauf: erst setzen, dann messen.
  const vorab = spiel.spielen === karteSetzen;
  if (vorab) await laeuft;
  const aufhoeren = await spiel.spielen(seite, dialog);
  const abstaende = await (vorab ? seite.evaluate(bildAbstaende) : laeuft);
  await aufhoeren?.();
  return {
    bilder: abstaende.length,
    medianMs: runden(quantil(abstaende, 0.5), 1),
    p95Ms: runden(quantil(abstaende, 0.95), 1),
    ueber34: runden((abstaende.filter((a) => a > 34).length / abstaende.length) * 100, 1),
    zuEnde: await dialog.getByRole('button', { name: 'Zum Ergebnis' }).isVisible(),
  };
}

async function partie(browser, basis, spiel) {
  const kontext = await handyKontext(browser, basis, true);
  const seite = await kontext.newPage();
  const leitung = await netz(seite);
  await seite.goto('/duelle');
  await seite.getByRole('heading', { name: 'Verlauf' }).waitFor();
  // Immer dieselbe Startlage beim Üben.
  await seite.evaluate(() => {
    Math.random = () => 0.4217;
  });
  await leitung.ruhe();
  await leitung.drossle();
  leitung.neu();
  const dialog = seite.getByRole('dialog', { name: spiel.name });
  const tipp = Date.now();
  await seite.getByRole('button', { name: spiel.kachel }).tap();
  await dialog.getByRole('button', { name: 'Üben' }).tap();
  await spiel.bereit(dialog).waitFor({ timeout: 60_000 });
  await dialog.locator('.wg-bilder').waitFor({ state: 'detached', timeout: 60_000 });
  const sichtbar = Date.now();
  // Fotos aus dem CSS laden ohne Hinweis: Spielbar ist es erst, wenn auch sie da sind.
  const spielbar = Math.max(sichtbar, await leitung.ruhe());
  const { bytes, anfragen } = leitung.zahlen();
  const laden = { bytes, anfragen, spielbarMs: spielbar - tipp };
  const fps = spiel.spielen ? await bildrate(seite, dialog, spiel, leitung) : null;
  await kontext.close();
  return { ...laden, ...(fps && { fps }) };
}

export async function spieleMessung({ basis, spiele, laeufe }) {
  const browser = await starteBrowser();
  const ergebnis = {};
  try {
    for (const id of spiele) {
      ergebnis[id] = await wiederholt(laeufe, () => partie(browser, basis, SPIELE[id]));
      console.log('Spiel', id, ergebnis[id].median.spielbarMs);
    }
  } finally {
    await browser.close();
  }
  return ergebnis;
}
