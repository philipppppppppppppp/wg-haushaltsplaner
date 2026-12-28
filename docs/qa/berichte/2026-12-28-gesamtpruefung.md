# Qualitätsbericht: Gesamtprüfung M4

- **Datum:** 2026-12-28, QA-Agent (#22)
- **Stand:** M4 mit #17, #31, #18 (mit Nachbesserungen), #23 (vor deren Nachbesserung) und den Tests aus #22. Die Messung zu Q-LE-1 stammt vom früheren Stand `caa1a88` und wurde nicht wiederholt. Nachtrag: Im [GitHub-Lauf zu PR 91](https://github.com/philipppppppppppppp/wg-haushaltsplaner/actions/runs/52335557396), mit der Nachbesserung von #23, liefen alle 137 Browsertests und alle Vitest-Tests im Check `tests` grün.
- **Regeln:** [`iso25010.md`](../../qualitaet/iso25010.md). „Erfüllt“ heißt: Der genannte Beleg wurde ausgeführt oder gelesen. Wo nur eine Stichprobe oder eine automatische Prüfung dahintersteht, sagt es der Status.

## Ergebnis

Die Web-App läuft in allen Kernabläufen (F1 bis F7, Anmeldung) im Handy- und PC-Format, ohne schwere axe-Befunde. **Nicht bereit für das Internet:** Es fehlt HTTPS (hoch, #23), ein Backup ist nicht getestet (#21). Nicht gebaut sind die nativen Teile (#19, #20).

| Regel | Soll | Ist | Status | Beleg |
|---|---|---|---|---|
| Q-FE-1 | Jede Story hat Given/When/Then-Kriterien | Alle Stories haben Kriterien, überwiegend als Given/When/Then, einige nur When/Then oder Then | erfüllt | `user-stories.md` gelesen |
| Q-FE-2 | Jedes Kriterium hat einen grünen Test | 139 von 141 IDs genannt; ohne Test AK-M-3a, AK-M-3d, nur teilweise AK-M-3b und AK-A-2b | nicht erfüllt | [`testfaelle.md`](../testfaelle.md), `npm run test:faelle` |
| Q-LE-1 | p95 unter 300 ms, 6 Personen, 1 Jahr | Stand `caa1a88`: höchster p95 einer Seitenabfrage 8,6 ms (`/api/overview`), Datenauskunft 29,4 ms; 100 Abrufe je Route nacheinander, lokal, ohne gleichzeitige Last. `performance.test.ts`: 0,8 ms je Durchlauf aus fünf Abfragen | erfüllt | Messung siehe unten; Ausnahme Passwort-Routen: [README](../README.md) |
| Q-LE-2 | höchstens 250 kB gzip | 217,07 kB. Der Server komprimiert aber nicht (Mangel 1 in [`m4.md`](../integrationstests/m4.md)) | erfüllt | `npm run size` |
| Q-LE-3 | Lighthouse Performance mobil ab 90 | nicht gemessen | nicht geprüft | Lighthouse nicht installiert, #32 |
| Q-KO-1 | Antworten passen zu `openapi.yaml` | Vertrags- und Routentests grün | erfüllt | `npm test`, `api:lint`, `api:check` |
| Q-KO-2 | Safari (iOS) und Chrome (Android) | Chrome als Pixel 7 nachgestellt: 35 Tests grün. WebKit nicht installiert, keine echten Geräte | nicht geprüft | `e2e/`, Projekt `handy` |
| Q-IA-1 | WCAG 2.2 AA, axe ohne schwere Befunde | keine schweren oder kritischen Befunde; ohne Prüfung von Hand, mit Tastatur auf allen Seiten oder mit Vorlesehilfe | automatische Prüfung (axe) bestanden | `darstellung.spec.ts`, `minispiele*.spec.ts` |
| Q-IA-2 | Lighthouse Accessibility ab 95 | nicht gemessen | nicht geprüft | #32 |
| Q-IA-3 | Abhaken in höchstens 3 Taps | 1 Tipp ab Start | erfüllt | `gesamt.spec.ts`, `MeinPlan.test.tsx` |
| Q-IA-4 | Fehlermeldungen sagen, was zu tun ist | Meldungen in den Abläufen und Komponententests in Stichproben geprüft, kein UX-Review | in Stichproben erfüllt | `client/src/**/*.test.tsx`, `konto.spec.ts`, `fehlerfaelle.spec.ts` |
| Q-ZU-1 | Ungültige Eingaben 4xx, nie 500 | keine 500 gefunden | erfüllt | Routentests; Angriffsversuch 6 in [`m4.md`](../integrationstests/m4.md) |
| Q-ZU-2 | Backup und Wiederherstellung je Meilenstein getestet | es gibt noch kein Backup | nicht geprüft | #21 |
| Q-ZU-3 | kein offener Fehler hoher Priorität beim Release | Kein hoher Fehler im Verhalten, kein offenes Fehler-Issue. Offen ist aber M2 der Sicherheitsprüfung: kein HTTPS, „hoch, sobald aus dem Internet erreichbar“ | nicht erfüllt für eine Veröffentlichung im Internet; im lokalen Betrieb erfüllt | Issue-Liste am 28.12., [Sicherheitsbericht](../../sicherheit/reviews/2026-12-28-asvs-level-1.md) |
| Q-SE-1 | `npm audit` ohne high oder critical | 0 Funde | erfüllt | `npm audit` |
| Q-SE-2 | CodeQL ohne hohe Befunde | Läufe grün, die Liste der Meldungen ist aus der Sitzung nicht lesbar. Laut [`m1.md`](../integrationstests/m1.md) waren drei „high“ offen | nicht geprüft | Philipp: „Security“, „Code scanning“ |
| Q-SE-3 | nur Daten der eigenen WG | fremde WG bekommt 404 | erfüllt | Tests mit AK-A-4g; SEC prüft jede Operation (#23) |
| Q-SE-4 | ASVS Level 1 abgehakt | laut SEC 52 erfüllt, 4 nicht erfüllt, 14 nicht anwendbar | nicht erfüllt | [Checkliste](../../sicherheit/asvs-checkliste.md), #23 |
| Q-WA-1 | ESLint ohne Fehler | ohne Befund | erfüllt | `npm run lint` |
| Q-WA-2 | Komplexität höchstens 10 | ohne Befund | erfüllt | ESLint-Regel im selben Lauf |
| Q-WA-3 | Abdeckung Server ab 80 %, Client ab 60 % | Zeilen 99,82 % und 97,99 % | erfüllt | `npm run test:coverage` |
| Q-WA-4 | keine Importe quer über Feature-Ordner | ohne Befund | erfüllt | `npm run depcheck` |
| Q-FL-1 | frischer Rechner in unter 10 Minuten | CI-Job „Frischer Rechner“ grün, etwa 1 bis 2 Minuten (Läufe zu #17 und #31; nicht mit #18) | erfüllt | GitHub Actions, Lauf 52327146229 |
| Q-FL-2 | Konfiguration nur über Umgebungsvariablen | Server liest `server/src/config.ts`, Client `VITE_API_URL` | erfüllt | Code gelesen |
| Q-FL-3 | Docker-Image und Capacitor-Sync in der CI | gibt es noch nicht | nicht geprüft | #20 |
| Q-SA-1 | Löschen mit Bestätigung und Rückgängig | erfüllt; Ausnahmen Konto löschen und WG verlassen sind so festgelegt (R10) | erfüllt | `anwesenheit.spec.ts`, `kosten.spec.ts`, `einkauf.spec.ts`, `aufgaben.spec.ts` |
| Q-SA-2 | nie Aufgaben an Abwesende über Duell und Tausch | abgelehnt bzw. nicht wählbar | erfüllt | `anwesenheit.spec.ts`, Servertests AK-F2-1c, AK-F3-2f |
| Q-SA-3 | Beträge nie still gerundet | mehr als 2 Nachkommastellen ergeben eine Meldung | erfüllt | Tests AK-F4-1b |

## Messung zu Q-LE-1

Gebauter Server, frische Datenbank: 6 Personen, 30 Aufgaben, 4 380 Erledigt-Einträge, 1 100 Ausgaben, 53 Abwesenheiten, 50 Einkaufsartikel. Je Route 100 Abrufe nacheinander vom selben Rechner (Zeiten ohne Netz).

| Route | Median | p95 | Antwortgröße |
|---|---|---|---|
| `/api/overview` | 4,7 ms | 8,6 ms | 4 kB |
| `/api/tasks` | 1,1 ms | 1,6 ms | 10 kB |
| `/api/expenses` | 3,5 ms | 5,7 ms | 122 kB |
| `/api/settlement` | 3,8 ms | 5,3 ms | 1 kB |
| `/api/account/export` | 16,6 ms | 29,4 ms | 845 kB |
| `/api/completions`, `/api/swaps`, `/api/duels`, `/api/wg`, `/api/shopping`, `/api/absences`, `/api/auth/me` | bis 1,3 ms | bis 4,9 ms | bis 8 kB |

## Bildschirmfotos

Demo-WG aus `npm run db:seed` (erfundene Personen).

| Seite | Handy | PC |
|---|---|---|
| Mein Plan | <img src="bilder/mein-plan-handy.webp" alt="Mein Plan am Handy" width="200"> | <img src="bilder/mein-plan-pc.webp" alt="Mein Plan am PC" width="480"> |
| Anwesenheit | <img src="bilder/anwesenheit-handy.webp" alt="Anwesenheit am Handy" width="200"> | <img src="bilder/anwesenheit-pc.webp" alt="Anwesenheit am PC" width="480"> |
| Mehr | <img src="bilder/mehr-handy.webp" alt="Mehr am Handy" width="200"> | <img src="bilder/mehr-pc.webp" alt="Mehr am PC" width="480"> |
| Datenschutz | <img src="bilder/datenschutz-handy.webp" alt="Datenschutz am Handy" width="200"> | <img src="bilder/datenschutz-pc.webp" alt="Datenschutz am PC" width="480"> |
| Kosten | <img src="bilder/kosten-handy.webp" alt="Kosten am Handy" width="200"> | <img src="bilder/kosten-pc.webp" alt="Kosten am PC" width="480"> |
