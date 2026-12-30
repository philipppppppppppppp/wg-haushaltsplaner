# Qualitätssicherung

**Schritt 8 im Schaubild (✓ QK) · Verantwortlich: QA-Agent**

Hier zeigt sich, ob die App hält, was die Kriterien versprechen. Der QA-Agent prüft jeden Pull Request, den er nicht selbst geschrieben hat, und schreibt am Ende jedes Meilensteins einen Qualitätsbericht.

| Datei / Ordner | Inhalt |
|---|---|
| [`integrationstests/m0.md`](integrationstests/m0.md), [`m1.md`](integrationstests/m1.md), [`m2.md`](integrationstests/m2.md), [`m3.md`](integrationstests/m3.md), [`m4.md`](integrationstests/m4.md), [`minispiele.md`](integrationstests/minispiele.md) | Ein Protokoll je Meilenstein (und für die Minispiele): Stand, Abläufe, „bestanden“ oder „nicht bestanden“ mit Beleg, Mängel, nicht Geprüftes |
| [`berichte/2026-12-28-gesamtpruefung.md`](berichte/2026-12-28-gesamtpruefung.md) | Qualitätsbericht: je Q-Regel Soll, Ist, Status, Beleg, mit Bildschirmfotos |
| [`leistung/README.md`](leistung/README.md) | Ladezeit und Tempo vor und nach der Optimierung, Durchgang aller Seiten, Messskript |
| [`teststrategie.md`](teststrategie.md) | Ebenen, was wo geprüft wird, Umgebungen, was nicht automatisch geht |
| [`testfaelle.md`](testfaelle.md) | Je Akzeptanzkriterium der Test oder die begründete Lücke |

## Tests ausführen

| Befehl | Was läuft |
|---|---|
| `npm test`, `npm run test:coverage` | Unit- und API-Tests (Vitest) für Server und Client |
| `npm run test:faelle` | meldet Kriterien ohne Test und ohne Begründung |
| `npm run test:e2e` | baut die App und prüft sie im Browser gegen den echten Server (Playwright, `e2e/`) |

Die Browsertests nutzen eine eigene Datenbank in `e2e/.tmp/`, die bei jedem Lauf neu entsteht; `server/data` bleibt unberührt. Port 4310, änderbar mit `E2E_PORT`. Einmalig nötig: `npx playwright install chromium`, oder `CHROME_PATH` zeigt auf ein installiertes Chrome. Jeder Test legt eigene Personen und WGs an; Hauptabläufe mit `@handy` im Namen laufen zusätzlich im Handy-Format.

## Ausnahme zu Q-LE-1: Routen mit Passwort-Hash

Anmelden, Registrieren und Passwort ändern dürfen über 300 ms liegen. Das Passwort wird absichtlich langsam gehasht (scrypt, [Login-Konzept](../sicherheit/login-konzept.md)); schneller hieße leichter zu knacken. Gemessen am 2026-12-26 im Cloud-Container, 40 Anmeldungen nacheinander: Median 333 ms, p95 342 ms. Für alle anderen Routen gilt Q-LE-1 unverändert.

**Gelesen von:** allen, vor allem von Philipp bei der Abnahme (Schritt 9). **Q-Regeln:** Q-FE-2, Q-WA-1 bis Q-WA-4.
