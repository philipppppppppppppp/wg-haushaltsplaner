# Teststrategie

Stand: 28.12.2026, #22. Welches Kriterium wo geprüft wird, steht in [`testfaelle.md`](testfaelle.md).

## Ebenen

| Ebene | Wo | Was dort geprüft wird | Befehl |
|---|---|---|---|
| Spielregeln | `spiele/src/**/*.test.ts` | Punkte, Startlagen und Protokolle der Minispiele | `npm test` |
| Fachregeln und Daten | `server/src/**/*.test.ts` | R1 bis R10, Datenbank, Rechte, fremde WG, Fehlerantworten | `npm test` |
| Vertrag | `server/src/test/contract*.test.ts` und Routentests | Antworten passen zu `docs/api/openapi.yaml` (Q-KO-1) | `npm test`, `npm run api:lint`, `npm run api:check` |
| Oberfläche | `client/src/**/*.test.tsx` | Anzeige, Eingaben, Meldungen, Fokus, mit nachgestelltem Server | `npm test` |
| Browser | `e2e/*.spec.ts` | Abläufe gegen den gebauten Server und eine echte Datenbank, axe, Breiten, Tippziele | `npm run test:e2e` |
| Statisch | ESLint, TypeScript, dependency-cruiser, size-limit | Q-WA-1, Q-WA-2, Q-WA-4, Q-LE-2 | `npm run lint`, `typecheck`, `depcheck`, `size` |
| Vollständigkeit | `scripts/pruefe-testfaelle.mjs` | jedes Kriterium hat Test oder begründete Lücke (Q-FE-2), läuft nicht in der CI | `npm run test:faelle` |

Regel für neue Kriterien: Die Fachregel wird am Server geprüft, die Bedienung an der Oberfläche. In den Browser kommt, was nur im Zusammenspiel schiefgehen kann (mehrere Personen, Sitzungen, Downloads, Breiten). Der Testname nennt die AK-ID.

## Browsertests

- Jeder Test legt eigene Personen und WGs an und läuft parallel zu den anderen. Feste Wartezeiten gibt es nur an einer Stelle: `tausch.spec.ts` wartet 5,1 Sekunden, weil die App beim Zurückkehren ins Fenster höchstens alle 5 Sekunden nachlädt.
- Projekte: Desktop Chrome für alles; `@handy` läuft zusätzlich als Pixel 7.
- `darstellung.spec.ts` prüft 320, 390, 820 und 1440 px, axe hell und dunkel, Tippziele ab 44 px, für die M4-Seiten auch 320 px mit DejaVu Sans (GitHub ersetzt Schriften breiter).

## Umgebungen

| Umgebung | Was läuft |
|---|---|
| Lokal und Cloud-Container | alles oben, mit `CHROME_PATH=/usr/bin/google-chrome` |
| GitHub Actions | Tests, Quality-Gate, „Frischer Rechner“ (Q-FL-1), CodeQL |

## Was nicht automatisch geht

- Echte Handys, iPhone-Safari (WebKit ist in der Agenten-Umgebung nicht installiert), iOS- und Android-App.
- Anmeldung mit echtem Apple oder Google.
- Vorlesehilfen, Verständlichkeit der Texte und ob das Design gefällt: nur durch Menschen.
- Lighthouse und Lasttest kommen mit #32, Backup und Wiederherstellung mit #21.
