# Integrationstest Minispiele im Duell

- **Datum:** 2026-12-28
- **Geprüft von:** QA-Agent (#70)
- **Stand:** Die Abläufe liefen auf `b5233e6` (#64 bis #69, Trödelschlacht noch vor der Nachbesserung) mit den Browsertests dieses Issues; danach Nr. 1 und 4 behoben und alles auf dem Endstand wiederholt (siehe unten): main `ddfd791` (#69, [PR 84](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/84)).
- **Trödelschlacht nach der Nachbesserung erneut geprüft:** bestanden (Koordinator mit den Skripten des QA-Agenten)
- **Ergebnis:** **bestanden mit Vorbehalt.** Alle fünf Duelle laufen vollständig durch. Der Fehler in der Oberfläche (Nr. 1, Soll) und das doppelte Brett (Nr. 4, Kann) sind behoben. Offen sind zwei Punkte zur Ladezeit (Nr. 2 und 3, Soll).
- **Umgebung:** Linux (Cloud-Container, 4 Kerne), Node 24, Playwright mit Google Chrome, Server aus dem Produktions-Build mit eigener, frischer Datenbank in `e2e/.tmp/`

## Wiederholen

`npm run test:e2e` (lokal mit `CHROME_PATH=/usr/bin/google-chrome`). Nur die neuen Tests: `npx playwright test e2e/minispiele-duell.spec.ts`.

| Lauf | Tests | Dauer |
|---|---|---|
| Alle Browsertests ohne die neue Datei | 95 bestanden | 3,4 min (ohne Build) |
| Alle Browsertests mit der neuen Datei | 109 bestanden | 4,2 min (264 s mit Build) |
| Neue Datei dreimal nacheinander (`--repeat-each=3`) | 41 von 42 bestanden, der eine Ausfall ist Nr. 1; nach dem Umgehen 42 von 42 | 2,5 min |

Ein anderer Agent hat den Rechner nebenbei ausgelastet (Last 6 bis 10), die Zeiten sind eher zu hoch. Die neue Datei verlängert die CI um rund 50 s.

Die Tabelle zeigt den Stand vor den Behebungen. Danach: `minispiele.spec.ts` und `minispiele-duell.spec.ts` 40 von 40 (1,7 min), „WG verlassen“ 15 von 15, Unit-Tests des Clients 401 von 401.

**Letzter Lauf auf dem Endstand** (main `ddfd791` mit den Behebungen Nr. 1 und 4, Trödelschlacht nach der Nachbesserung): alle Browsertests 111 von 111 (3,7 min), Unit-Tests spiele 183, Server 722, Client 401, `lint` und Typprüfung grün. Beim ersten Versuch startete der Testserver in `server/src/test/integration.routen.test.ts` nicht innerhalb von 20 s, weil gleichzeitig Lint und Typprüfung liefen; allein wiederholt bestanden alle 5 Tests der Datei.

## Abläufe

Alle in `e2e/minispiele-duell.spec.ts`. A spielt am Handy (390x844), B am PC (1280x800), jeweils nur über die Oberfläche. Lange Partien kürzt die Playwright-Uhr ab.

Bei jedem der fünf Spiele geprüft: dieselbe Startlage auf beiden Seiten (außer Fallobst und Überschlag, dort nicht verglichen), Punkte in der Oberfläche gleich `score(seed, log)`, vor dem Annehmen sieht B weder Punkte noch Spielverlauf (Seite, Spiel-Dialog, alle `/api`-Antworten samt `/api/duels` und `/api/overview`), Ergebnis und Server stimmen, der Einsatz wechselt nach R6, der Verlauf nennt auf beiden Seiten Paarung, Spielname und Punkte.

| Ablauf | Ergebnis |
|---|---|
| Setzkasten: A mit dem Finger, B mit der Tastatur, B gewinnt | bestanden |
| Endspiel: A setzt mit dem Finger matt und gewinnt | bestanden |
| Fallobst: beide schießen gleich, Gleichstand, alles bleibt | bestanden |
| Überschlag: A hält mit dem Finger länger und gewinnt | bestanden |
| Trödelschlacht: eine ganze Partie mit der Tastatur gegen eine abgebrochene | bestanden |
| Je Spiel nur ein offenes Duell; zurückziehen behält Startlage und Ergebnis, ablehnen erneuert | bestanden |
| Zwei Spiele gleichzeitig zwischen denselben Personen; nach der ersten Auswertung verfällt das andere (R6) | bestanden |
| Einsatz erledigt, während B spielt: Meldung, das Ergebnis von A bleibt (R5) | bestanden |
| Keine Frist: ein ein Jahr altes Duell ist noch offen; gelöschter Einsatz lässt es verfallen (R5) | bestanden (Alter in der Testdatenbank gesetzt) |
| Zwei Tabs nehmen gleichzeitig an: genau eine Auswertung | bestanden |
| WG verlassen (während des Spiels) und entfernt werden: Duelle verfallen | bestanden (Oberfläche nach Behebung von Nr. 1) |
| Gegenperson ohne Aufgabe: Hinweis statt Spiel, Ablehnen geht | bestanden |
| Abmelden in einem zweiten Tab mitten im Spiel: nach dem Anmelden ist der Stand noch da | bestanden |
| Netz weg beim Abschicken, beide Seiten: Meldung, zweiter Versuch klappt | bestanden |

Einen Verfall nach Zeit gibt es nicht: Weder die Anforderungen noch der Server kennen eine Frist.

## Mängel

| Nr. | Schwere | Befund | Rolle | Stand |
|---|---|---|---|---|
| 1 | Soll | Die Seite bleibt weiß, wenn ein offenes Spiel schließt, weil die Person nicht mehr in der WG ist. `client/src/components/duel/games/useBackGuard.ts:33-36` ruft `history.back()`, während `client/src/app/App.tsx:54` schon nach `/onboarding` umleitet. Trifft die Umleitung zwischen Aufruf und Wirkung, steht die Adresse wieder auf `/duelle` und nichts wird mehr gezeichnet. Neu laden hilft, Daten gehen nicht verloren. | FE | behoben (#70) |
| 2 | Soll | Der Server liefert alles unkomprimiert (`server/src/app.ts:51`, im Repo ist auch kein Proxy beschrieben, der das übernimmt). JS und CSS: 555 kB statt 195 kB mit gzip, allein `index-*.js` 279 statt 89 kB. | BE | offen |
| 3 | Soll | `/assets` hat Namen mit Prüfsumme, wird aber ohne `Cache-Control: immutable` ausgeliefert (`server/src/app.ts:51`). Beim zweiten Besuch von „Duelle“ fragt der Browser 21 Dateien neu an (304), bei Fast 3G dauert es noch 4,6 s. | BE | offen |
| 4 | Kann | Endspiel lädt beide Brettfotos (hoch 191 kB und quer 177 kB), sichtbar ist nur eines (`client/src/components/duel/games/registry.ts:96`, `endspiel/Endspiel.tsx:17-22`). | FE | behoben (#70) |

**Nr. 1, Ursache und Behebung:** Das Spiel schließt, `useBackGuard` ruft `history.back()`, das erst später wirkt. Antwortet der Server vorher mit 409 (keine WG) oder 401, leitet `<Navigate>` schon um; der Schritt zurück landet danach wieder auf der alten Adresse, bevor React die neue gezeichnet hat. `<Navigate>` bleibt dabei eingehängt, leitet nicht noch einmal um und zeichnet nichts. Behoben in `client/src/app/App.tsx` (`Redirect`): Die Umleitung hört zusätzlich auf `popstate` und leitet erneut um, bei „keine WG“ und bei abgelaufener Sitzung. Nachweis: Test in `client/src/app/App.test.tsx`, der den Wettlauf erzwingt (ohne Behebung rot), Browsertest ohne Neuladen 15 von 15, eigenes Skript 0 von 56 weiß.

**Nr. 4, Behebung:** Vorgeladen wird nur das Brett zum Fenster, das andere lädt beim Drehen; bis dahin ist die Fläche dunkel. Gemessen in Chromium bei 390x844, 320x568, 844x390 und 1280x800: beim Öffnen je ein Brett.

## Ladezeit und Größe

Gedrosselt wie „Fast 3G“ (562 ms Umlauf, 180 kB/s) und 4x langsamere CPU, Handygröße, ein Lauf je Spiel auf belegtem Rechner. Kilobyte sind übertragene Bytes (1 kB = 1024). Gemessen ab dem Tippen auf die Spielkachel, „Üben“ sofort danach, also ohne Vorsprung durch das Vorladen.

| Was | Übertragen | Anfragen | Spielbar nach |
|---|---|---|---|
| Seite „Duelle“, erster Besuch | 609 kB (davon 280 kB `index-*.js`, 163 kB sechs Vorschaufotos) | 29 | 6,7 s |
| Seite „Duelle“, zweiter Besuch | 25 kB | 29, davon 21 mal 304 | 4,6 s |
| Setzkasten | 336 kB | 5 | 2,6 s |
| Endspiel | 491 kB | 4 | 3,5 s |
| Fallobst | 535 kB | 6 | 3,7 s |
| Überschlag | 606 kB | 21 | 4,2 s |
| Trödelschlacht | 492 kB | 7 | 3,5 s, dazu 3 s Vorlauf |

Beim Öffnen von „Duelle“ wird weder Code noch ein Spielbild eines Minispiels geladen, nur die Vorschaufotos der Kacheln. Jedes Spiel lädt nur seine eigenen Dateien.

Ansatzpunkte für die Optimierung: Nr. 2 und 3 (die Zahl für Endspiel ist vor Nr. 4 gemessen); die großen Einzelbilder (`gegenstaende` 365 kB bei Fallobst, `buehne` 256 kB bei der Trödelschlacht); Überschlag mit 18 Bildern einzeln.

## Einzelprüfungen je Spiel

Vor diesem Test wurde jeder Pull Request einzeln geprüft. Nachprüfungen hat zum Teil der Koordinator mit den Skripten des QA-Agenten gemacht.

| Issue | Funde | Stand |
|---|---|---|
| #65 Spielauswahl, Rahmen, Setzkasten | zwei Tabs und unbrauchbares Protokoll, verlorener Fokus, Leiste bei 200 % Schrift | behoben, bestanden |
| #66 Endspiel | zweiter Tipp auf eine Figur zog sie; danach ließ sich kein Feld nach vorn tippen; Ziehen am Kopf, Zurück beim Ziehen, Umwandlung bei 200 % | behoben, bestanden |
| #67 Fallobst | Wackler verschoss eine Frucht; Zielen zu grob, zweiter Finger, gehaltene Eingabetaste, gekippte Zwerge, Schweben, Leiste bei 200 % | behoben, bestanden. Offen (Kann): 26 von 1699 Schüssen enden an der 8-Sekunden-Grenze, während noch etwas rollt |
| #68 Überschlag | vorsichtig fahren lohnte mehr als Können, Fokus nach „Abbrechen“, Starthinweis bei 200 % | behoben, bestanden. Offen (Kann): Anhalten geht auch in der Luft |
| #69 Trödelschlacht | **Muss:** Figuren hängen an der Brücke; bei 320 px und 200 % ist das Feld 13 px hoch. **Soll:** Uhr läuft ohne Bilder, Ende doppelt angesagt | behoben, bestanden (Nachprüfung durch den Koordinator). Offen (Kann): quer am Handy ist das Feld klein, Figuren hinter der eigenen Tischuhr sind fast verdeckt |

## Nicht geprüft

- Echte Geräte und Vorlesehilfen, Firefox, Safari, native Hülle
- Ob sich die Spiele auf einem echten Telefon flüssig und gut bedienen lassen; die Ladezeiten sind gedrosselt nachgestellt, je ein Lauf, ohne Server im echten Netz
- axe, Breiten und Tastatur je Spiel: nicht wiederholt, sie stehen in `e2e/minispiele.spec.ts` und `e2e/darstellung.spec.ts`
- Abdeckung und Antwortzeiten (Q-LE-1) wurden in diesem Issue nicht gemessen. Die Bundle-Größe nach den Behebungen ist gemessen: 201,35 kB von 250 kB
- Datenauskunft (AK-F3-5b): gibt es noch nicht
- CI und CodeQL laufen nicht in diesem Test, ihr Ergebnis steht im Pull Request
