// Kurze Übersicht der Mediane für die Konsole.
const kb = (bytes) => (bytes == null ? '-' : Math.round(bytes / 1024));
const oder = (wert) => wert ?? '-';

const TEILE = {
  lighthouse: (daten) => [
    'Lighthouse     Perf A11y  FCP  LCP  TBT   CLS    SI   kB Anfr',
    ...Object.entries(daten).map(([seite, { median: m }]) =>
      [seite.padEnd(14), m.performance, m.accessibility, m.fcp, m.lcp, m.tbt, m.cls, m.speedIndex, kb(m.bytes), m.anfragen].join(' '),
    ),
  ],
  laden: (daten) => [
    'Laden (kB, Anfragen, 304, aus Cache, Inhalt ms, Foto ms)',
    ...Object.entries(daten).flatMap(([seite, { median }]) =>
      ['erster', 'zweiter'].map((b) => {
        const m = median[b];
        return [seite.padEnd(14), b.padEnd(7), kb(m.bytes), m.anfragen, m.nichtGeaendert, m.ausCache, m.inhaltMs, oder(m.fotoMs)].join(' ');
      }),
    ),
  ],
  spiele: (daten) => [
    'Spiele (kB, Anfragen, spielbar ms, Bild Median ms, p95 ms, Anteil über 34 ms)',
    ...Object.entries(daten).map(([id, { median: m }]) =>
      [id.padEnd(16), kb(m.bytes), m.anfragen, m.spielbarMs, oder(m.fps?.medianMs), oder(m.fps?.p95Ms), oder(m.fps?.ueber34)].join(' '),
    ),
  ],
  wechsel: ({ median }) => [
    'Seitenwechsel (ms, kB, Anfragen)',
    ...Object.entries(median).map(([weg, m]) => [weg.padEnd(18), m.ms, kb(m.bytes), m.anfragen].join(' ')),
  ],
  server: (daten) => [
    'Server (p50 ms, p95 ms, Bytes roh, Bytes übertragen, Kodierung)',
    ...Object.entries(daten).map(([route, m]) =>
      [route.padEnd(14), m.p50, m.p95, m.bytesRoh, m.bytesUebertragen, oder(m.kodierung)].join(' '),
    ),
  ],
};

export const tabelle = (ergebnis) =>
  Object.entries(TEILE)
    .filter(([teil]) => ergebnis[teil])
    .map(([teil, zeilen]) => zeilen(ergebnis[teil]).join('\n'))
    .join('\n\n');
