# Logbuch: Was lief gut, wo musste eingegriffen werden?

**Schritt 10 im Schaubild · Alle Agenten schreiben, Philipp liest**

Jeder Pull Request liefert Modell, Ergebnis, Eingriff und Learning; der DOKU-Agent führt die Einträge gesammelt hier zusammen (nicht sofort nach jedem Merge), der neueste steht oben. Das Logbuch ist das Rohmaterial für die Kursdokumentation: welches Modell gearbeitet hat, was funktioniert hat und wo ein Mensch eingreifen musste.

**Vorlage für neue Einträge:**

```
### JJJJ-MM-TT · #<Issue> <Titel>
- Rolle und Modell:
- Ergebnis:
- Lief gut:
- Eingriff nötig (was, warum, wie gelöst):
- Learning:
```

---

### 2026-12-28 · M4 Koordination: Anwesenheit, Konto, Datenschutz
- Rolle und Modell: Koordinator, Claude Opus 5.6; Fach-Agenten Claude Sonnet 5.6, eine kleine Korrektur Claude Haiku. Der Koordinator schrieb keinen Code.
- Ergebnis: Die sechs Muss-Aufgaben #17, #31, #18, #23, #22 und #24, je ein Pull Request (87 bis 92). Philipp hatte die Muss-Aufgaben von M4 am 28.12. freigegeben. Soll- und Kann-Aufgaben wurden nicht begonnen.
- Lief gut: Gestapelte Branches wie in M3. Server, Schnittstelle und Oberfläche liefen teilweise gleichzeitig. Sicherheitsprüfung und Gesamttest liefen auf demselben Stand. #23 kam vor #22 auf den Hauptstand, damit der Gesamttest die Korrekturen mitprüft.
- Eingriff nötig (was, warum, wie gelöst): Fünf von sechs Aufgaben gingen nach dem Review einmal zurück (alle außer #31). Der Koordinator entschied vier Fachfragen, alle vier kann Philipp noch ändern: (1) Bei überfälligen Aufgaben zählt für die Umverteilung der spätere Tag von heute und Fälligkeit. (2) Eine wiederhergestellte Abwesenheit verteilt erneut. (3) Rückgängig-Vorgänge bleiben 30 Tage gespeichert, damit die richtige Meldung kommt. (4) Daten sind nur von 2000 bis 2099 erlaubt.
- Verbrauch: rund 3 Millionen Tokens der Agenten, eigene Zählung.
- Learning: Eine zweite Rolle, die absichtlich Fehler einbaut und schaut, ob der Test rot wird, fand mehr als jeder grüne Testlauf (Beispiele #23 und #22).

### 2026-12-28 · #24 README, Anleitung, Logbuch und Kursdokumentation
- Rolle und Modell: DOKU, Claude Sonnet 5.6; [PR 92](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/92)
- Ergebnis: Logbuch für M4, [Kursdokumentation](kursdokumentation.md), [Anleitung](anleitung/lokal-testen.md) um Anwesenheit, „Mehr“ und Datenschutz ergänzt und mit neuen Bildern, [Wörterverzeichnis](anleitung/woerterverzeichnis.md), README und Roadmap auf Stand M4. Dazu drei kleine Korrekturen in Design, Stories und Protokoll. Kein App-Code geändert.
- Lief gut: Die neuen Klickwege liefen per Skript in Chrome gegen den gebauten Server, die Beschriftungen stammen aus der App. README und Anleitung liefen in einem frischen Klon ([Protokoll M4](qa/integrationstests/m4.md#anleitung-im-frischen-klon)).
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Das Review gab „Nachbessern“ mit elf Mängeln, vor allem Aussagen, die stärker waren als ihr Beleg, und ein fehlender Schritt in der Anleitung. Behoben. Offen: Windows, macOS, VS Code und ein echtes Handy hat niemand von Hand ausprobiert.
- Learning: Eine Anleitung nennt Knöpfe wörtlich. Deshalb muss man jeden Klickweg am laufenden Stand durchgehen, nicht aus dem Code abschreiben.

### 2026-12-28 · #22 Gesamt-Integrationstest, Testdokumentation und Qualitätsbericht
- Rolle und Modell: QA, Claude Sonnet 5.6; SEC prüft; [PR 91](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/91)
- Ergebnis: Browsertests für Anwesenheit, Konto, Datenschutz und ein Gesamtlauf über F1 bis F7, 137 Browsertests grün. Testfall-Liste mit Prüfskript (139 von 141 Kriterien mit Test), [Protokoll M4](qa/integrationstests/m4.md), [Qualitätsbericht](qa/berichte/2026-12-28-gesamtpruefung.md). Im Verhalten der Web-App kein Fehler; die fehlenden nativen Teile und die fehlende Komprimierung sind als Mängel gemeldet.
- Lief gut: Vorhandene Helfer und Muster trugen die neuen Tests; Anwesenheit und Konto liefen im ersten Anlauf.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Das Review gab „Nachbessern“ mit fünf Mängeln: Zwei Zeilen der Testfall-Liste nannten den falschen Test, das Prüfskript zählte auch Stellen, die nie laufen, ein Satz der Teststrategie stimmte nicht, und der Gesamtlauf prüfte bei der Abwesenheit zu wenig. Behoben. Dabei zeigten sich drei Kriterien (AK-F3-4c, 4e, 4f), die nur in Kommentaren standen. Eigene Fehler in Tests und in der ersten Fassung des Skripts, selbst behoben.
- Learning: Eine genannte AK-ID heißt nicht, dass das ganze Kriterium geprüft ist. Ein Prüfskript braucht selbst eine Gegenprobe mit Fällen, die durchfallen müssen.

### 2026-12-28 · #23 Sicherheitsprüfung nach OWASP ASVS Level 1
- Rolle und Modell: SEC, Claude Sonnet 5.6; QA prüft; [PR 90](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/90)
- Ergebnis: [Checkliste](sicherheit/asvs-checkliste.md) mit Nachweisen (52 erfüllt, 4 nicht erfüllt, 14 nicht anwendbar), [Bericht](sicherheit/reviews/2026-12-28-asvs-level-1.md), ein Test mit zwei WGs über alle Operationen des Vertrags, drei Härtungen (unsichtbare Zeichen, Datumsbereich, Gelöschtes wird in der Datenbank überschrieben). Offen und wichtig: kein HTTPS.
- Lief gut: Der Zwei-WG-Test liest die Pfade aus dem Vertrag. Die Angriffsversuche gegen den Produktions-Build zeigten keine Lücke zu fremden Daten.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. QA fand vier Mängel: Der Zwei-WG-Test blieb bei Summen grün, obwohl der WG-Filter ausgebaut war; die Checkliste nannte falsche Testpfade; der Bericht verwies auf eine Liste, die es dort nicht gab; ein Name von Apple oder Google konnte unsichtbar werden. Behoben, vier Gegenproben scheitern jetzt wie verlangt. Eigene Fehler außerdem: falsch erwarteter Status im Test, und eine neue Datumsgrenze überschrieb eine Fehlermeldung.
- Learning: Eine Trennung ist erst belegt, wenn der Test beim Ausbau des Filters scheitert; Summen brauchen exakte Zahlen.

### 2026-12-28 · #18 Anwesenheit, WG- und Kontoverwaltung, Datenschutz (Oberfläche)
- Rolle und Modell: FE, Claude Sonnet 5.6 (kleine UX-Ergänzungen in Styles und Design-Doku mit Erlaubnis); eine kleine Folgekorrektur (die Auskunftsdatei wird nach dem Teilen nicht mehr sofort gelöscht) von einem Claude-Haiku-Modell, genaue Version nicht festgehalten; QA prüft; [PR 89](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/89)
- Ergebnis: Seiten „Anwesenheit“ und „Datenschutz“, ausgebautes „Mehr“, „Wer ist weg?“ auf „Mein Plan“. 481 Komponententests und 111 Browsertests grün, JS/CSS 217,03 kB. Die Wege der nativen App wurden nur mit nachgebildeten Plugins geprüft.
- Lief gut: Vertragstypen und vorhandene Bausteine reichten fast überall; Server und Oberfläche konnten gleichzeitig entstehen. Beim Umstieg auf die echten Routen war nichts anzupassen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. (1) Der Koordinator gab Rückmeldung zum Aussehen. Beim Abgleich mit dem Server zeigte sich, dass die Datenschutzseite an drei Stellen mehr zusagte, als er hält. (2) Das Review gab „Nachbessern“ mit sechs Mängeln: fehlender Hinweis auf den Einladungscode nach dem Entfernen, veraltete eigene Rolle, zwei Dialoge mit Personen, die schon gegangen waren, und zwei Fehler nur in der nativen App. Alle behoben, je mit Test. Ein Zwischen-Commit entstand trotz eines roten Tests und wurde mit dem nächsten behoben.
- Learning: Zusagen in Texten gegen den Code des Servers prüfen, nicht nur gegen das Konzept. Nachgebildete Antworten müssen untereinander stimmen.

### 2026-12-28 · #31 Routen und Vertragstests Anwesenheit, Datenschutz
- Rolle und Modell: API, Claude Sonnet 5.6; QA und SEC prüfen; [PR 88](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/88)
- Ergebnis: Sechs neue Routen, Abwesenheiten in der Übersicht, keine ausstehenden Bereiche mehr. 790 Server-Tests grün. Review beim ersten Mal bestanden, mit fünf Hinweisen (drei davon, unsichtbare Zeichen, Datumsgrenzen und den fehlenden Cookie-Test, hat #23 erledigt).
- Lief gut: Die Services aus #17 passten ohne Änderung.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Eigener Fehler: In der ersten Commit-Nachricht stand ein Link auf eine private Claude-Sitzung, obwohl das Repo öffentlich ist. Vor dem Hochladen bemerkt und entfernt.
- Learning: Allgemeine Vorgaben zu Commit-Zeilen immer gegen die Regeln des Projekts prüfen.

### 2026-12-28 · #17 Anwesenheit und Datenschutz (Server)
- Rolle und Modell: BE, Claude Sonnet 5.6; QA und SEC prüfen; [PR 87](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/87)
- Ergebnis: Abwesenheiten, Datenauskunft, Konto löschen, tägliches Aufräumen; Überfälliges wird beim Weggang neu verteilt. 761 Server-Tests grün.
- Lief gut: Die vorhandenen Bausteine ließen sich wiederverwenden. Ein Test über alle Tabellen belegt, dass nach dem Löschen weder Name noch E-Mail übrig sind.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Das Review gab „Nachbessern“: Nach dem Aufräumen kam bei „Rückgängig“ 404 statt 409, und der erste Test hatte das falsche Verhalten festgeschrieben. Behoben. Eigener Fehler: Ein Formatierer ohne Projekteinstellung hatte fast alle Server-Dateien umformatiert, per Drei-Wege-Merge zurückgeholt.
- Learning: Ein Test für das Aufräumen muss gegen die Anforderung prüfen, nicht gegen das, was der Code gerade tut. Vor einem Formatierer prüfen, ob das Projekt ihn nutzt.

### 2026-12-28 · #71 Minispiele dokumentieren
- Rolle und Modell: DOKU, Claude Sonnet 5.6
- Ergebnis: Logbuch für #64 bis #71, README, Anleitung „Minispiele ausprobieren“, Abnahmekriterien zu F3, Roadmap, Entscheidung 0004 und die Bauanleitung für ein neues Spiel. Nur Dokumente, kein Code.
- Lief gut: Die Lernsätze und Zahlen standen schon in den Notizen der Agenten, den PR-Texten und den Prüfberichten.
- Eingriff nötig (was, warum, wie gelöst): Aufgefallen: Die Testliste zum Duell mit Schere, Stein, Papier stimmte seit #65 nicht mehr, weil beim Herausfordern zuerst „Setzkasten“ vorgewählt ist. Die Schritte nennen jetzt die Spielwahl. Die neuen Klickwege sind aus dem Code der Oberfläche abgeleitet; der Koordinator hat sie danach mit einem Skript und den Demo-Daten im Browser durchgeklickt. Die Einträge zu #69 und #70 wurden nachgetragen, als deren Prüfungen fertig waren.
- Learning: Ändert eine Aufgabe einen Dialog, gehören die Klickwege der Anleitung zur selben Aufgabe.

### 2026-12-28 · Vorgehen bei den Minispielen
- Rolle und Modell: Koordinator, Claude Opus 5.6 (plant, prüft, merged, schreibt keinen Spielcode); Ausführende Claude Sonnet, höchstens zwei gleichzeitig
- Ergebnis: Auftrag des Auftraggebers vom 28.12.2026: Minispiele nach Art von Schach, Block Blast, Rider, Angry Birds und Clash Royale, fotorealistisch und nicht gezeichnet, die Oberfläche ordentlich und nicht nach KI. Daraus wurden Setzkasten, Endspiel, Fallobst, Überschlag und Trödelschlacht. Die Bilder werden mit Blender (Cycles) aus CC0-Modellen gerendert, nicht mit einem Bildgenerator. So passen Licht, Maße und Schatten zur Spielregel, und die [Quellen](design/spiele/quellen.md) sind belegbar.
- Lief gut: Ein gemeinsamer Rahmen und ein gemeinsames Paket für die Regeln ([Entscheidung 0004](entscheidungen/0004-minispiele-im-duell.md)). Ein neues Spiel brauchte keine neue Server-Logik und keine Migration.
- Eingriff nötig (was, warum, wie gelöst): Abweichungen von der Rollenteilung: (1) Ein FE-Agent durfte für ein Spiel über Ordnergrenzen arbeiten (`spiele/`, Vertrag, Styles, `e2e/`). (2) Der Koordinator hat Konstanten in `docs/design/spiele/render/szene.py` (Tischholz, Helligkeit) selbst geändert. (3) Er hat eine Konfliktstelle in `registry.ts` (zwei Importlisten) selbst zusammengeführt. (4) Er hat die letzten Nachprüfungen von #66, #67 und #69 mit den Skripten des QA-Agenten selbst ausgeführt. (5) Er hat die Zahlen des letzten Testlaufs selbst in Protokoll und Logbuch nachgetragen und zwei Sätze der Anleitung angepasst. Dazu drei Unterbrechungen durch das Nutzungslimit am 28.12., rund 4:16 bis 4:30 Uhr, 6:54 bis 9:34 Uhr und 13:25 bis 14:30 Uhr. Bei der zweiten wurde ein Agent mitten in der Arbeit gestoppt, bei der dritten zwei. Die Zwischenstände wurden gesichert und übernommen.
- Learning:
  - Foto-Spielfelder erst auf Bildschirmfotos beurteilen. Im Code sehen Vorschau und Schatten oft richtig aus.
  - „Lösbar“ sagt nichts über die Schwierigkeit. Das zeigen erst Messungen über viele Schüsse oder ein Bot mit Reaktionszeit.
  - Antippen und Ziehen mit echten Zeigerereignissen am sichtbaren Ziel testen. Tastaturtests übersehen Fehler am Finger.
  - Schwellen für Tippen und Zug in Bildschirmpixeln festlegen, nicht in Spielmaßen.
  - Nach einer Nachbesserung neu prüfen: Bei #66 entstand dabei ein neuer Fehler.
  - Zwischenstände früh sichern, damit ein zweiter Agent nach dem Nutzungslimit übernehmen kann.
  - Ein nur manchmal roter Test ist ein Befund. Im Integrationstest wurde er ernst genommen statt wiederholt, so fand sich ein Wettlauf.

### 2026-12-28 · #70 Integrationstest der Minispiele
- Rolle und Modell: QA (Tests und Protokoll), FE (Behebungen), Claude Sonnet 5.6; Nachprüfung der Trödelschlacht durch den Koordinator; [PR 85](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/85)
- Ergebnis: Je Spiel ein vollständiges Duell mit zwei Konten im Browser, dazu die Fälle, die alle Spiele betreffen (14 neue Browsertests). [Protokoll](qa/integrationstests/minispiele.md): bestanden mit Vorbehalt. Vier Mängel, zwei davon behoben: die weiße Seite beim Verlassen der WG während eines Spiels (Soll) und das doppelt geladene Brett im Endspiel (Kann). Offen und für die spätere Optimierung vorgemerkt: Der Server liefert ohne Kompression, und `/assets` hat kein langes Caching (beide Soll, Ladezeit). Auf dem Endstand: alle 111 Browsertests, spiele 183, Server 722, Client 401 Tests grün, JS/CSS 201,35 kB von 250 kB.
- Lief gut: Traces und ein eigenes Skript mit Verlaufsprotokoll zeigten die Ursache des wackligen Tests.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch einen Menschen. Der erste QA-Agent wurde unterbrochen, ein zweiter übernahm den Zwischenstand. Stolperfallen: Zwei Playwright-Läufe im selben Ordner teilen sich `e2e/.tmp` und dürfen nicht gleichzeitig laufen. Prettier ohne Optionen stellt das Repo auf doppelte Anführungszeichen um.
- Learning: Ein Test, der nur in einem von vier Läufen scheitert, kann einen echten Fehler zeigen: Hier überholte `history.back()` die Umleitung der App. Nicht einfach wiederholen, sondern die Ursache suchen.

### 2026-12-28 · #69 Minispiel „Trödelschlacht“
- Rolle und Modell: UX (Bilder), BE (Regeln), FE (Oberfläche), je Claude Sonnet 5.6; QA prüft; [PR 84](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/84)
- Ergebnis: Zwei Flohmarkttische, verbunden durch zwei Bretter. Mit sechs Karten stellt man Figuren auf, die zu den Uhren des Gegners laufen, zwei Minuten gegen den Rechner. Nach der Nachbesserung: spiele 183, Server 722, Client 399, Browsertests minispiele 26, darin ein Duell nur mit der Tastatur. JS/CSS 201,27 kB von 250 kB. Balance über 200 Startzahlen: einfach spielen gewinnt 31 %, gezielt 76 %. Der Elefant hat jetzt 2100 statt 2300 Leben. Zeichnen mit 40 Figuren 60 Bilder je Sekunde, vierfach gedrosselt 55.
- Lief gut: Der gemeinsame Spielrahmen trug auch ein Spiel, das von selbst weiterläuft.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch einen Menschen. Selbst gefunden: Zwei Elefanten standen sich auf dem Brett fest, jetzt weichen sie sich aus. Die später gerechnete Seite gewann bei gleichen Figuren, jetzt zielen erst alle und laufen dann. Der Rechengegner bekam eine Atempause von 4,5 s, sonst gewann die einfache Strategie unter 10 %. Offen: nicht von Hand auf einem Gerät gespielt, quer am Handy sind die Figuren klein, die Kanone allein gewinnt nie.
- QA-Fund und Nachbesserung: „Nachbessern“. 2 Muss: Figuren blieben am Brückenende hängen und zappelten, und bei 320 px mit 200 % Schrift war das Spielfeld 13 px hoch. 2 Soll: Die Uhr lief, bevor die Bilder geladen waren, und das Ende wurde doppelt angesagt. Alles behoben; Fallobst und Überschlag warten jetzt auch auf ihre Bilder. Der Koordinator hat mit den Skripten von QA nachgeprüft: bestanden. Offen als Kann: Quer am Handy ist das Feld klein, Figuren hinter der eigenen Tischuhr sind fast verdeckt.
- Learning: Stehengebliebene Figuren findet eine Zählung, nicht die Bildfolge. Ein Schattenfänger kostet beim Rendern auf dem Prozessor viel Zeit, kleine Proben reichen.

### 2026-12-28 · #68 Minispiel „Überschlag“
- Rolle und Modell: UX (Bilder), BE (Regeln), FE (Oberfläche), je Claude Sonnet 5.6; QA prüft; [PR 83](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/83)
- Ergebnis: Ein Holzauto fährt über eine Bahn aus 12 Streckenteilen. Halten gibt Gas, in der Luft dreht Halten das Auto. Tests grün: spiele 136, Server 722, Client 374, Browsertests minispiele 22. JS/CSS 184,28 kB. Bilder rund 600 KB, Rechenzeit rund 40 Minuten.
- Lief gut: Ein Suchskript belegt, dass alle Teile, Nachbarschaften und 20 ganze Bahnen fahrbar sind.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch einen Menschen. Die ersten Lücken waren zu klein, das Auto flog über die Landerampen hinweg. Ein Bot, der nur am Boden hält, kam auf allen 20 Bahnen ins Ziel. Seit beim Loslassen in der Luft ein Restschwung bleibt, sind es im Mittel 42 %.
- QA-Fund und Nachbesserung: Bestanden, 0 Muss, 3 Soll, 4 Kann. Die Soll-Funde waren: Vorsichtig fahren brachte so viel wie Reagieren, nach „Abbrechen“ lag der Fokus auf „Beenden“, bei 200 % Schrift verdeckte der Hinweis die Bühne. Behoben mit Zeitpunkten im Ziel, Fokus auf der Spielfläche und kürzerem Hinweis, dazu drei der Kann-Funde. Schnell fahren lohnt sich jetzt, aber nur um rund 200 Punkte.
- Learning: Fahrbar heißt nicht schwer genug. Die Beweissuche zeigt nur, dass es geht; erst ein Bot mit Reaktionszeit zeigte, dass Loslassen allein reicht.

### 2026-12-28 · #67 Minispiel „Fallobst“
- Rolle und Modell: UX (Bilder), FE (mit Regeln), je Claude Sonnet 5.6; QA prüft; [PR 82](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/82)
- Ergebnis: Fünf Schüsse mit der Steinschleuder auf Gartenzwerge, eigene kleine Physik, 26 Aufbauten. Tests grün: spiele 68, Server 722, Client 356, Browsertests minispiele 20. JS/CSS 173,88 kB.
- Lief gut: Ein Ruhetest über alle Aufbauten zeigte, welche von selbst kippen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch einen Menschen. Bei 21 von 26 Aufbauten fiel mit einem Schuss zu oft alles (bis 55 %). Zufällige Neubauten aus Bausteinen halfen mehr als gezielte Änderungen. Abweichungen: Schwerkraft 220 statt 981, damit man den Flug sieht, und eine breitere Tischfläche wie auf dem Foto. Ein FE-Lauf wurde unterbrochen.
- QA-Fund und Nachbesserung: „Nachbessern“. Muss: Ein Wackler von wenigen Pixeln verschoss eine Frucht. Soll: volle Kraft schon bei 42 px Zug, ein zweiter Finger übernahm das Zielen, gehaltenes Enter verschoss alles, gekippte Zwerge zählten nicht, manches schien zu schweben, bei 200 % Schrift überlappte die Leiste. Alles behoben, der Koordinator hat es mit den Skripten von QA nachgestellt: bestanden. Offen als Kann: 26 von 1699 Schüssen enden an der 8-Sekunden-Grenze, während noch etwas rollt.
- Learning: Ein Aufbau, der auf dem Papier stabil aussieht, muss getestet werden. Wie leicht er fällt, zeigt erst eine Messung über viele Schüsse.

### 2026-12-28 · #66 Minispiel „Endspiel“
- Rolle und Modell: FE (mit Regeln und Browsertest), Claude Sonnet 5.6; Bilder von UX aus #65; QA prüft; [PR 81](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/81)
- Ergebnis: Schach gegen einen festen Rechengegner, matt in höchstens zwölf Zügen, 40 geprüfte Startstellungen. Nach der Nachbesserung: spiele 41, Server 722, Client 326, Browsertests minispiele 16, JS/CSS 156,24 kB. Zwölf Züge nachspielen dauert höchstens 12 ms.
- Lief gut: Die bekannten Vergleichszahlen für die Zugerzeugung stimmten im ersten Lauf. Der Spielrahmen brauchte für das zweite Spiel keine Codeänderung.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch einen Menschen. Für das Querformat war ein zweites Brettfoto nötig. Die ersten Stellungen hatten Könige mitten im vollen Brett. Am Handy quer schnitt der Schlusssatz das Brett an.
- QA-Fund und Nachbesserung: „Nachbessern“, 1 Muss: Ein zweiter Tipp auf den Kopf der gewählten Figur zog sie. 3 Soll: Ziehen am Kopf, „Zurück“ beim Ziehen, Umwandlungswahl bei 200 % Schrift. Außerdem brachte sofortiges Beenden 60 bis 180 Punkte; jetzt zählt nur noch, was man seit dem Start gewinnt. Die erste Nachbesserung schuf einen neuen Fehler: Kein Zug ein Feld nach vorn ging mehr per Antippen, weil die Tests nur mit der Tastatur zogen. Jetzt geht das erlaubte Zielfeld vor, ein Klickzug ist im Browsertest.
- Learning: Bei schräg fotografierten Figuren braucht es eine Trefferregel nach dem, was man sieht. Eine Lösung der Suche zeigt, dass es ein Matt gibt, nicht dass Menschen es finden.

### 2026-12-28 · #65 Spielauswahl, Spielrahmen und Setzkasten
- Rolle und Modell: UX (Bilder), FE (mit Stilen und Browsertests), je Claude Sonnet 5.6; QA prüft; [PR 80](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/80)
- Ergebnis: Spielauswahl mit Fotos, bildschirmfüllender Spielrahmen, Setzkasten zum Üben und Duellieren. Nach der Nachbesserung: spiele 21, Server 722, Client 310, Browsertests minispiele 14, JS/CSS 146,67 kB von 250 kB. Die Endläufe für die Bilder dauerten auf 4 Kernen gut eine Stunde.
- Lief gut: Der allgemeine Rahmen passte zum fertigen Server. Ein Fensterfoto als Lichtquelle gibt in allen Bildern dieselbe Lichtrichtung.
- Eingriff nötig (was, warum, wie gelöst): Der erste Agent wurde vom Nutzungslimit gestoppt, ein zweiter übernahm. Ein Zusammenführen mit #64 hatte Konflikte in fünf Dateien. Der Koordinator fand bei der Durchsicht zu kleine Teile, eine kaum sichtbare Vorschau, einen harten Schatten und eine doppelte Punktezeile; alles nachgebessert.
- QA-Fund und Nachbesserung: Nach einer Ablehnung am Feld `log` hing das Formular ohne Meldung, der Fokus ging nach der Partie verloren, bei 200 % Schrift überlappte die Leiste, dazu kleinere Punkte. Alle acht Punkte geändert, Nachprüfung bestanden.
- Learning: Ein Foto-Spielfeld lässt sich erst auf Bildschirmfotos beurteilen. Jede Feldmeldung des Servers braucht einen sichtbaren Ort.

### 2026-12-28 · #64 Grundlage für Minispiele im Duell
- Rolle und Modell: BE (mit Aufgaben von PM und API), Claude Sonnet 5.6; [PR 78](https://github.com/philipppppppppppppp/wg-haushaltsplaner/pull/78)
- Ergebnis: Paket `spiele/` mit dem Regelwerk „Setzkasten“, Punkte-Duelle mit gleicher Startlage, die der Server aus dem Protokoll nachrechnet (Migration 005), Entscheidung 0004, US-F3-4 und US-F3-5. Nach der Nachbesserung: spiele 21, Server 722, Client 277 grün.
- Lief gut: Die Regeln sind frei von Uhr und Zufall. So ließen sich Server-Tests und der Geheimhaltungsvergleich mit echten Protokollen schreiben.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch einen Menschen. Eigene Fehler: zwei alte Tests liefen rot, die Geheimhaltungsprüfung schlug falsch an, und die allgemeinen Routentests hätten bei zwei Eingabeformen still weniger geprüft. Alles angepasst.
- QA-Fund und Nachbesserung: Muss: Die Startlage ließ sich aussuchen, weil Zurückziehen und neu Starten eine neue Zahl ergab. Jetzt bleibt sie samt Ergebnis, bis die andere Seite gehandelt hat, und je Spiel ist höchstens ein Duell offen. Die Regel hat der Koordinator festgelegt.
- Learning: Regeln, die zwei Seiten rechnen, brauchen ein eigenes Paket. „Einmal verwendbar“ reicht nicht, wenn sich die Verwendung folgenlos zurücknehmen lässt.

### 2026-12-28 · #75 FE: Alle Bildschirme auf das neue Erscheinungsbild umstellen
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: Das Markup folgt zuerst dem Entwurf „Klingelbrett“, nach dem Richtungswechsel dem festen HTML-Vertrag „Zuhause“. Im ersten Entwurf außerdem Mangel #63 behoben (die Monatsauswahl rollt zum gewählten Monat) und nach der Durchsicht die Aufgabenzeile neu gegliedert, echtes Minuszeichen, Komma statt Mittelpunkt. Zuletzt ist „Erledigt“ nur bei Fälligem hervorgehoben. Zahlen der Abschlussprüfung stehen im Pull Request.
- Lief gut: Mit einem festen HTML-Vertrag arbeiteten FE und UX gleichzeitig. Die Namen der Bedienelemente blieben weitgehend gleich, deshalb brachen nur wenige funktionale Browsertests.
- Eingriff nötig (was, warum, wie gelöst): Siehe #74: Der Auftraggeber wollte ein anderes Aussehen, das Markup wurde ein zweites Mal umgebaut. Selbst gefunden: axe zählt sichtbaren Zusatztext zum Namen eines Links, auch mit `aria-hidden`; die Zeilen zu Duelle und Tausch unter „Mehr“ nennen jetzt nur ihren Namen.
- Learning: Prüft der Test die Zierde über ihre Klassen, bleibt ein Gestaltungswechsel auf eine Teständerung begrenzt. Trennzeichen in Auswahlfeldern sind Teil dessen, was Browsertests auswählen; auch eine reine Optik-Änderung kann sie brechen.

### 2026-12-28 · #74 UX: Neues Erscheinungsbild
- Rolle und Modell: UX, Claude Sonnet 5.6; Koordination und Gestaltungsvorgabe Claude Opus 5.6; QA prüft
- Ergebnis: Auftrag (Meilenstein 7): „Mache das gesamte Front End design der App so das es nicht nach KI aussieht und elegant und Hipp aussieht“. Entwurf 1 „Klingelbrett“ (Ochsenblut-Rot, Kachelblau, Schmalschrift, Klingelknöpfe) wurde komplett gebaut und mit 279 App-Tests und 70 Browsertests geprüft. Gebaut ist jetzt „Zuhause“: echtes Küchenfoto, neue Schrift, ruhige Listen ([Entscheidung 0003](entscheidungen/0003-erscheinungsbild-zuhause.md)). Zahlen der Abschlussprüfung stehen im Pull Request.
- Lief gut: Für die zweite Runde gab es zuerst drei Richtungen nur als Bilder, mit Wegwerf-CSS über der echten App: A Zuhause mit echtem Foto, B Kobaltblau, C Weinrot modern. Der Auftraggeber wählte A per Karte. UX und FE bauten dann gleichzeitig nach einem festen HTML-Vertrag; eine Nachbesserungsrunde reichte (Reiterabstände, Filterrand, Fotokopf am Handy, „Erledigt“).
- Eingriff nötig (was, warum, wie gelöst): Eingriff durch den Auftraggeber. Von Entwurf 1 gab es erst Bilder, als er fertig gebaut und getestet war. Die Rückmeldung: „Das Design soll echter und moderner wirken“. Gelöst durch drei Richtungen zur Auswahl und einen zweiten Umbau.
- Learning: Erst Bilder mehrerer Richtungen zeigen, dann bauen und testen. Liegt die Abdunklung am Textblock statt am Foto, wächst sie mit dem Text mit, und der Kontrast lässt sich für jedes Foto vorab über Weiß nachrechnen.

### 2026-12-28 · #60 Logbuch, Projektstand und Anleitung nach M3
- Rolle und Modell: DOKU, Claude Sonnet 5.6
- Ergebnis: Logbuch für M2 und M3 nachgetragen, README auf Stand M3, Anleitung um Kosten, Ausgleich, Einkaufsliste und das Aktualisieren einer vorhandenen Kopie ergänzt, drei Bilder neu und eines vom Bereich Kosten.
- Lief gut: Die Testliste, auch die alten Schritte zu Aufgaben, Tausch und Duell, lief per Skript in Chrome durch; an der App fiel dabei kein neuer Fehler auf. Die Demo-Daten ergeben feste Beträge, die sich in die Anleitung schreiben lassen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Der Versuch, eine Kopie vom Stand M2 zu aktualisieren, zeigte: „Kosten“ und „Einkauf“ bleiben dort leer, weil `npm run db:seed` eine vorhandene Demo-WG nicht ergänzt. Das steht jetzt in der Anleitung. Eigene Fehler: Die ersten Prüfskripte warteten auf falsche Elemente und brachen ab; korrigiert. Offen: Die Klicks in VS Code, Windows, macOS und ein echtes Handy wurden nicht ausprobiert; das Logbuch war seit M1 nicht nachgeführt worden.
- Learning: Eine Anleitung auch mit einer alten Kopie durchspielen, nicht nur mit einer frischen.

### 2026-12-28 · M3 Koordination: Kosten, Ausgleich, Einkaufsliste
- Rolle und Modell: Koordinator, Claude Opus 5.6; Fach-Agenten Claude Sonnet 5.6. Offen gesagt: Die Kursvorgabe sind kleinere Modelle. Deshalb schreiben nur die Sonnet-Agenten Code, Tests und Doku, der Koordinator verteilt, prüft den Stand, lädt hoch und merged.
- Ergebnis: M3 (#15, #29, #16, #57, #30, #62) gebaut und im Integrationstest bestanden. Philipp hatte M3 am 28.12. freigegeben.
- Lief gut: Die Agenten arbeiteten auf aufeinander gestapelten Branches vor, jeder auf dem Stand des vorherigen, ohne auf dessen Merge zu warten. Review und Integrationstest von QA fanden eine doppelte Buchung beim Ausgleich, die keiner der Einzeltests gesehen hatte.
- Eingriff nötig (was, warum, wie gelöst): (1) Aus der Arbeitsumgebung durfte nur ein einziger GitHub-Branch benutzt werden. Die Issue-Branches gab es deshalb nur lokal, die Pull Requests liefen nacheinander. (2) Die erste Behebung der doppelten Buchung, eine Sperre von 60 Sekunden (Entscheidung des Koordinators, um den Vertrag nicht zu ändern), reichte nicht: Eine veraltete Anzeige buchte danach immer noch. Erst das Mitschicken des gesehenen Standes löste es (#62). (3) Ein Prüfkommentar landete versehentlich kurz unter einer falschen Issue-Nummer und wurde korrigiert.
- Learning: Gestapelte Branches sparen Wartezeit, aber ein Fund im unteren Stand muss durch alle darüber nachgezogen werden. Fehler zwischen den Teilen findet nur, wer sie zusammen prüft. Die Prüfung auf GitHub fand etwas, das lokal nicht zu sehen war, deshalb lokale grüne Tests nicht als Ersatz nehmen.

### 2026-12-28 · #62 Veraltete Anzeige darf kein Geld buchen
- Rolle und Modell: BE (ausnahmsweise auch Vertrag, Routen, Client und Tests), Claude Sonnet 5.6
- Ergebnis: „Bezahlt“ schickt `lastPaymentId`, Abrechnen die `itemIds`; bei Abweichung 409 ohne Buchung, der Dialog zeigt den neuen Korb. 666 Server-, 275 Client- und 68 Browsertests grün, Mängel 1 und 2 aus M3 behoben.
- Lief gut: Die Schritte aus dem Integrationstest ließen sich direkt in Browsertests übersetzen. Die Gegenprobe (Vergleich im Server abgeschaltet) lässt die neuen Tests fehlschlagen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Die erwartete Streichung der 60-Sekunden-Sperre wurde nicht umgesetzt: Sie fängt noch den Doppeltipp auf der schon neu geladenen Anzeige ab. Eigene Fehler: Ein Testhelfer als `async` gab statt der Anfrage schon die Antwort zurück (umgebaut); ein Client-Test wollte das Nachladen über `focus` auslösen und lief in den 5-Sekunden-Abstand von `useRefreshOnReturn` (jetzt über `dataChanged`).
- Learning: Ein Stand-Vergleich schützt gegen alte Anzeigen, nicht gegen einen zweiten Tipp auf die neue; beides braucht einen eigenen Test.

### 2026-12-28 · #30 Integrationstest M3
- Rolle und Modell: QA-Agent, Claude Sonnet 5.6
- Ergebnis: M3 bestanden. 66 Browsertests grün (vorher 42), Protokoll `docs/qa/integrationstests/m3.md`, QA-Review zu #57 bestanden. Zwei Mängel mittlerer Schwere offen (doppeltes „Bezahlt“ nach 60 s, veralteter Abrechnen-Dialog), zwei niedrige. Nachtrag: Auf GitHub wurde der Browsertest rot, weil „Mein Plan“ bei 320 px durch einen langen Artikelnamen 40 px zu breit war. Lokal war er grün, weil die Schrift dort schmaler ist. Behoben durch FE.
- Lief gut: Die angehaltene Server-Antwort statt einer festen Verzögerung macht die Fokus-Tests schnell und eindeutig; die Gegenprobe mit dem alten Code zeigt, dass sie den Fehler finden. Testdaten über die API.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Eigener Fehler: Die Tippziel-Prüfung meldete die gewollt scrollbaren Chip-Zeilen; sie prüft dort jetzt nur noch die Größe. Ein selbst gemachtes Bildschirmfoto sah im Dunkelmodus nach Kontrastfehler aus, war aber mitten im Farbübergang aufgenommen.
- Learning: „Jemand anderes war schneller“ braucht neben dem leeren Korb auch den neu gefüllten: Was der Dialog zeigt, muss die Anfrage mitschicken.

### 2026-12-28 · #57 FE: Fokus in nachladenden Dialogen
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: Zentral in `Dialog.tsx` gelöst: Der Fokus geht auf das erste Feld, sobald das Formular erscheint, außer jemand hat inzwischen selbst geklickt oder mit Tab den Fokus bewegt. 270 Client-Tests und 42 vorhandene Browsertests grün, Bundle 134,94 kB gzip.
- Lief gut: Alle Dialoge markieren ihr erstes Feld schon mit `data-autofocus`, deshalb blieb jeder Dialog selbst unverändert. Das Nachsehen in Chrome mit verzögerter Antwort bestätigte beide Abnahmekriterien bei „Herausfordern“ und „Tausch anbieten“.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Bedacht beim Entwurf: „Nicht wegnehmen“ darf nicht heißen, dass der Fokus nach „Erneut versuchen“ im Leeren bleibt, weil der Knopf verschwindet; dafür gibt es eine Ausnahme mit eigenem Test. Offen: Browsertest für #57 schreibt QA in #30; WebKit, echte Geräte und Vorleseprogramm nicht geprüft.
- Learning: Ein nachträglich gesetzter Fokus braucht zwei Tests: dass er kommt, und dass er ausbleibt, wenn jemand selbst gehandelt hat.

### 2026-12-28 · #16 FE: Kosten, Ausgleich, Einkaufsliste
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: Bereiche Kosten (Ausgaben, Übersicht, Ausgleich) und Einkauf, zwei Karten auf „Mein Plan“, Betragseingabe in Cent. 262 Client-Tests grün (vor dem QA-Review 253), Zeilenabdeckung 99,6 %, Bundle 135 kB gzip. Gebaut gegen den Vertrag mit nachgestellten Antworten; der echte Server folgt in #30.
- Lief gut: Vertragstypen, UX-Klassen und die Bausteine aus früheren Aufgaben passten; keine neuen Pakete, keine neuen CSS-Klassen. Die neuen Tests liefen beim ersten Lauf grün.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: (1) axe im Browser meldete bei den Monatssäulen, dass der sichtbare Text nicht im Namen steht, obwohl das aria-label ihn enthielt: Zwischen den beiden Spans fehlte ein Leerzeichen. (2) Beim Ansehen-Lauf blieb der erste Vorschau-Server liegen, weil nur der npx-Prozess beendet wurde; per PID nachträglich beendet. Offen: Bei sehr großen Beträgen (100.000 €) wird der Zweck in der Liste bei 320 px sehr schmal umbrochen (Übergabe an UX). Keine Prüfung auf echten Geräten oder WebKit.
- QA-Fund und Nachbesserung: Das QA-Review gab „nachbessern“. Zwei eigene Fehler, beide von meinen Tests nicht abgedeckt: (1) In `useLoad` blieb das Kennzeichen „still“ nach dem Nachladen beim Fenster-Fokus gesetzt und galt auch für den nächsten Filter oder Monat: endlos gesperrter Knopf ohne Meldung. (2) Der automatisch vergebene Titel (Kategoriename) wurde beim Bearbeiten als eigener Zweck zurückgeschickt. Dazu der Hinweis: Fokus auf `body` nach Löschen, Bezahlt, Abrechnen, Schnellvorschlag und „Ältere Monate“; das Zurückgeben durch den Dialog reicht nicht, weil der Auslöser erst später verschwindet. Gelöst mit einer gemeinsamen Hilfe `useKeepFocus`. Noch offen: die zwei Umbrüche bei 320 px aus dem Review; Fokus beim Öffnen nachladender Dialoge ist eine eigene Aufgabe (#57).
- Learning: „Der Name enthält den sichtbaren Text“ prüft man am besten mit dem Werkzeug, nicht durch Lesen des Codes. Und: Tests je Ablauf einzeln übersehen Folgen über zwei Schritte (erst still nachladen, dann wechseln).

### 2026-12-28 · #29 API: Routen und Vertragstests Kosten, Ausgleich, Einkauf
- Rolle und Modell: API, Claude Sonnet 5.6
- Ergebnis: 16 Operationen hinter der API, Übersicht mit echtem Saldo und Einkauf, Vertragstests für jeden Status und Fehlercode. 656 Server-Tests grün. Mit Demo-Daten lagen die neuen Anfragen lokal zwischen 2 und 10 ms.
- Lief gut: Die Übergabetabelle aus #15 (Aufruf, Eingabe, Fehler) ließ sich direkt in Routen übersetzen; die Services mussten nicht angefasst werden. Die gemeinsamen Routentests (401, CSRF, kaputtes JSON, 413, 429) deckten die neuen Bereiche ohne Zusatzaufwand ab.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Eigene Fehler: In einem Test falsch gerechnet, welche Person beim Teilen den Restcent bekommt (1250 auf drei: die ersten zwei je 417). Prettier zuerst ohne die Projekteinstellungen laufen lassen und danach mit Einzelanführungszeichen neu formatiert; eine erste Textersetzung griff deshalb nicht. Der gemeinsame Test für „ohne WG“ kennt die neuen Bereiche nicht, der Fall steht jetzt in den drei neuen Testdateien.
- Learning: Eine Liste „jeder Fehlercode des Vertrags kam vor“ als letzter Test macht Lücken sofort sichtbar.

### 2026-12-28 · #15 BE: Nachbesserung Doppeltipp beim Bezahlen
- Rolle und Modell: BE, Claude Sonnet 5.6
- Ergebnis: `pay` lehnt dieselbe Zahlung (Zahler, Empfänger, Betrag, nicht zurückgenommen) innerhalb von 60 Sekunden mit 409 ab. Drei neue Tests mit dem Fall aus dem Review; betroffene Tests 23 von 23, lint und typecheck grün.
- Lief gut: `created_at` war schon da und die Uhr ist injiziert, deshalb ohne Vertrags- oder Schemaänderung.
- Eingriff nötig (was, warum, wie gelöst): QA hat den Fehler gefunden, nicht BE. Ich hatte angenommen, dass ein bezahlter Vorschlag nicht wiederkommt, und nur diesen Fall getestet; bei fünf Personen ergibt R9 ihn aber erneut. Der Koordinator hat die 60-Sekunden-Sperre statt einer Vertragsänderung entschieden. Restgrenze: Eine veraltete Bestätigung nach mehr als 60 Sekunden bucht weiterhin ein zweites Mal.
- Learning: Eine Prüfung gegen berechnete Vorschläge ist kein Schutz vor doppeltem Absenden; dafür einen Fall testen, in dem der Vorschlag nach der Zahlung bestehen bleibt.

### 2026-12-28 · #15 BE: Kosten, Ausgleich und Einkauf
- Rolle und Modell: BE, Claude Sonnet 5.6
- Ergebnis: Migration 004, Services für Kosten, Aufteilung und Einkauf, gemeinsame Geld- und Saldenlogik, Demo-Daten aus 6 Monaten. 609 Server-Tests grün, lint, typecheck, depcheck und Build ohne Fehler.
- Lief gut: Vertrag, Funktionsnamen in den API-Konventionen und das Muster aus dem Duell gaben fast alles vor. Ein Zufallstest für die Anteilssumme und ein absichtlich ausgelöster Datenbankfehler beim Abrechnen belegen „nie gerundet“ und „alles oder nichts“.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Aufgefallen: Der Prototyp berechnet die Ausgleichsvorschläge etwas anders als die Fachregel R9 (er sortiert nur einmal); umgesetzt ist die Fachregel. Die Übersicht liegt vollständig in einer `routes.ts`, deshalb ging sie als Übergabe an API. Prettier ist nicht Teil des Projekts; drei Dateien wichen vom Stil ab und wurden mit passenden Optionen über `npx prettier` nachformatiert.
- Learning: Wenn Prototyp und Fachregel dasselbe Verfahren beschreiben, beide nebeneinander lesen, sonst fällt eine Abweichung erst beim Vergleich der Beträge auf.

### 2026-12-27 · #28 QA: Integrationstest M2 (Duell)
- Rolle und Modell: QA, Claude Sonnet 5.6
- Ergebnis: Neue Browsertests für das Duell und die Darstellung der Duell-Seiten, 42 Browsertests zweimal grün, Protokoll m2.md, Testliste um fünf Duell-Punkte ergänzt. Ein Mangel niedrig (Fokus in nachgeladenen Dialogen), sonst keine App-Fehler gefunden.
- Lief gut: Muster und Helfer aus M1 ließen sich direkt weiterverwenden; die Darstellungsprüfung nahm die neuen Seiten ohne Umbau auf.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Eigene Fehler im ersten Testlauf, alle in den Tests und dort berichtigt: auf die Beschriftung statt auf die darüberliegende Auswahlschaltfläche geklickt (Zeitüberschreitungen), Textsuche „Abgelehnt“ traf auch die Meldung unten, beim 3:0 den falschen Einsatz erwartet (es wechselt der Einsatz der Person, die gewinnt).
- Learning: `data-autofocus` wirkt nicht, wenn der Dialoginhalt erst nachgeladen wird; FE hatte das in #14 schon notiert, als Mangel stand es noch nirgends.

### 2026-12-27 · #14 FE: Oberfläche für Duelle
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: Bereich „Duelle“, Herausfordern, Spielen, Ergebnis mit überspringbarer Animation, Verlauf, Einbindung in Mein Plan, Mehr und Navigation. 30 neue Tests. Ohne die Routen aus #27 noch nicht benutzbar; im Browser nur gegen einen vertragskonformen Mock geprüft.
- Lief gut: Die Stile (`duell.css`) und Typen lagen schon vor, der Tausch-Bereich diente als Muster. Den Mock mit ajv gegen den Vertrag zu prüfen kostete wenige Zeilen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst korrigiert: Ein Tastatur-Test aus #11 brauchte wegen des neuen Navigationspunkts einen Tabulatorschritt mehr; der Test zum Animationsende schlug fehl, weil React in jsdom auf `webkitAnimationEnd` hört; das Prüfskript tippte am falschen Fokus, weil in den Dialogen der Fokus nach dem Laden auf „Schließen“ bleibt (besteht auch beim Tausch, nicht geändert).
- Learning: `data-autofocus` wirkt nicht, wenn der Dialoginhalt erst nachgeladen wird; so etwas zeigt nur der echte Browser.

### 2026-12-27 · #27 API: Routen für das Duell
- Rolle und Modell: API, Claude Sonnet 5.6
- Ergebnis: `/api/duels*` eingehängt, offene Duelle in der Übersicht; HTTP-, Geheimhaltungs- und Integrationstests; Zusammenspiel mit der Oberfläche (#14) im Browser geprüft.
- Lief gut: Die Muster aus #10 (gemeinsame Fälle, Vertragsprotokoll, Ausstehend-Liste) passten fast ohne Änderung.
- Eingriff nötig (was, warum, wie gelöst): Nein. Eigene Fehler: `prettier` ohne die Projekteinstellungen über den Feature-Ordner laufen lassen (fremde Dateien umformatiert, vor dem Commit zurückgesetzt); im Playwright-Skript zuerst auf den Kacheltext statt auf das Optionsfeld geklickt.
- Learning: Verdeckte Daten prüft man am besten durch den Vergleich zweier Läufe, die sich nur im Geheimnis unterscheiden.

### 2026-12-27 · #13 Duell: verdeckte Züge, Auswertung, Verfall
- Rolle und Modell: BE, Claude Sonnet 5.6
- Ergebnis: Migration 003, `createDuellService`, Auswertung nach R6 (alle 27 × 27 Fälle getestet), Verfall nach R5 zusammen mit den Tausch-Angeboten, offenes Duell in den Demo-Daten. 550 Server-Tests grün, Abdeckung Zeilen 99,72 %. Noch nicht über HTTP erreichbar.
- Lief gut: Die gemeinsame Verfallsstelle aus #8 (`domain/offers.ts`) deckte alle Auslöser ab, Plan und WG blieben unverändert. Die Review-Lehre aus #8 (was entsteht zwischen Aktion und Rückgängig?) gab die Tests vor.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff von Philipp. Beim vollen Lauf schlug der M1-Integrationstest fehl, weil er die Liste der Migrationen fest erwartet; um `003_duell.sql` ergänzt.
- Learning: Zwei gleichzeitige Annahmen lassen sich ohne Threads nachstellen: zweite Verbindung zur selben Datei, Aufruf aus der injizierten Uhr heraus, während die erste Transaktion die Schreibsperre hält. Ohne „immediate“ hätte die zweite dort gewonnen.

### 2026-12-26 · #51 FE: WG ohne Neuladen aktuell halten
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: WG, Listen und Zähler laden beim Bereichswechsel, bei Rückkehr zum Fenster und beim Öffnen der Auswahldialoge still nach. 145 Client-Tests, 27 Browsertests grün (Stand vor dem Review).
- Lief gut: Der Integrationstest von QA hatte Ursache und Schritte genau beschrieben, der Browsertest musste nur sein Neuladen verlieren. Ein gemeinsamer Hook reichte für alle Seiten.
- Eingriff nötig (was, warum, wie gelöst): Zunächst kein Eingriff (siehe Nachbesserung). Den Fehler hatte FE in #11 und #12 selbst übersehen: Die WG wurde nur beim Start geladen, und kein Test ließ eine zweite Person beitreten, während die App offen war. Beim Beheben aufgefallen: Ein nachgeladener Mitgliederstand hätte die Auswahl im offenen Dialog still auf jemand anderen setzen können.
- Learning: Daten, die andere ändern, brauchen einen Test mit zwei Personen und einer offen gelassenen App.
- Nachbesserung nach dem QA-Review: QA stellte im Browser nach, dass „Im Gegenzug“ nach dem Nachladen still auf „Nichts“ sprang und das Angebot ohne Gegenleistung rausging. Eingriff nötig: ja, durch das Review. FE hatte nur die Personenfelder abgesichert und das Nachladen der Aufgaben im Tausch-Dialog gar nicht getestet. Behoben mit einem gemeinsamen Baustein für alle Auswahlfelder; 152 Client- und 28 Browsertests grün. Learning: Wer einen Fehler an einem Feld behebt, prüft alle gleichartigen Felder.

### 2026-12-26 · #26 Integrationstest M1
- Rolle und Modell: QA-Agent, Claude Sonnet 5.6
- Ergebnis: 26 Browsertests gegen den echten Server mit eigener Datenbank, Protokolle M0 und M1, Ausnahme zu Q-LE-1 dokumentiert. Ein Mangel an FE: Neue Mitglieder erscheinen in der offenen App erst nach Neuladen.
- Lief gut: Testdaten über die API anlegen und nur die geprüften Schritte klicken hält den Lauf unter einer Minute. Eine abgelaufene Sitzung lässt sich echt nachstellen, indem der Test das Ablaufdatum in seiner eigenen Datenbank setzt.
- Eingriff nötig (was, warum, wie gelöst): Kein Mensch. Eigene Fehler: Der erste Lauf fiel beim Test mit zwei Personen um (Mangel an der App, nicht am Test). Die Typprüfung verlangte Importe mit Endung `.js`. Der mitgelieferte Playwright-Chromium passte nicht zur Version, deshalb lief lokal das installierte Chrome.
- Learning: Prüfskripte, die zwischendurch neu laden, verdecken veraltete Ansichten. Ein Test mit zwei offenen Fenstern muss die eine Seite absichtlich stehen lassen.
- Nachtrag: Der Check `tests` war in der CI rot, weil ein Test mit zehn scrypt-Anmeldungen das Standardlimit von 5 s riss. Lokal lag er mit 3,9 s schon knapp darunter; das hatte der QA-Agent nicht beachtet, weil nur auf grün geschaut wurde. Gelöst mit begründeten Zeitlimits je Test, geprüft auf einem gedrosselten Kern.

### 2026-12-26 · #44 Anleitung zum lokalen Starten und Testen
- Rolle und Modell: DOKU, Claude Sonnet 5.6
- Ergebnis: `docs/anleitung/lokal-testen.md` (Einrichten, Klonen in VS Code, Start, Aktualisieren, Testliste, Probleme, Handy im WLAN, Fehler melden) mit drei Bildschirmfotos, README mit Projektstand und Kurzstart, Logbuch nachgetragen.
- Lief gut: Frischer Klon von GitHub mit leerem npm-Cache: `npm install` in 11 s, Start und Testliste in Chrome ohne Fehler. Demo-Daten zurücksetzen, belegte Ports, altes Node.js und der Zugriff über die Netzwerkadresse wurden wirklich ausprobiert (Linux).
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: Der Auftrag des Koordinators nannte `docs/anleitungen/`, Issue und AGENTS.md nennen `docs/anleitung/`; genommen wurde der Ordner aus AGENTS.md. Die Download-Seite von Node.js führt inzwischen eine neuere LTS-Version zuerst, deshalb verlinkt die Anleitung direkt auf die 24er-Dateien. Offen: VS Code, die Installationsprogramme, PowerShell und ein echtes Handy ließen sich hier nicht ausprobieren.
- Learning: Bei „lade die aktuelle LTS“ veraltet eine Anleitung von selbst; die gewünschte Version ausdrücklich verlinken.
- Nachbesserung nach dem QA-Review (PR #50): vier Punkte. Seit VS Code 1.126 öffnet ein neuer Ordner im „Restricted Mode“ statt mit einer Frage; die Anleitung beschrieb den alten Ablauf, weil ich ihn aus Erinnerung übernommen und die Trust-Seite nur nach den Knopfnamen befragt hatte. Dazu Lizenz-Schritt der Installer, Projektstand und der überholte Satz zu Windows und macOS (den ich im Lauf selbst geprüft, aber nicht berichtigt hatte). Die Schritte mit zwei Personen sind an #51 angepasst und mit dessen Code ausprobiert.
- Learning (Nachbesserung): Klickwege für fremde Programme gegen die aktuellen Versionshinweise prüfen, nicht aus der Erinnerung schreiben.

### 2026-12-26 · #45 Erster Start auf Windows, macOS und Linux
- Rolle und Modell: OPS, Claude Sonnet 5.6
- Ergebnis: Workflow "Frischer Rechner" auf drei Systemen, deutsche Meldungen bei altem Node.js und belegten Ports, strictPort in Vite, api:check im quality-gate, .gitattributes, Anleitung zum lokalen Start.
- Lief gut: Frischer Klon mit leerem npm-Cache in 14 s erreichbar (Linux). Meldungen mit Node 22 und belegten Ports wirklich ausgelöst. Die npm-Skripte selbst waren schon Windows-tauglich.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: Ein simulierter Checkout mit core.autocrlf=true ließ api:check fälschlich rot werden (.gitattributes mit LF). preinstall läuft bei npm erst nach dem Laden der Pakete, die Meldung kommt aber trotzdem deutlich am Ende. Das Warte-Skript hätte lokal einen schon laufenden fremden Dienst als Erfolg gezählt (Vorab-Prüfung ergänzt). Die Lock-Datei ohne libc-Angaben stammte von einem Lauf mit npm 10.9.9 (Node 22), nicht wie zuerst gemeldet von npm 11.21.3. Eigener Fehler: die von npm 11 ergänzte Zeile hasInstallScript bei better-sqlite3 übersehen; der Koordinator hat sie nachgestellt, danach ergänzt, und der Workflow warnt jetzt bei veränderter Lock-Datei. gh durfte fremde Repos nicht abfragen (setup-node-Eingaben stattdessen über raw.githubusercontent.com geprüft). Offen beim Abgeben: Windows und macOS waren noch nicht gelaufen. Nachtrag: Der Workflow „Frischer Rechner“ lief danach auf Windows, macOS und Linux grün.
- Learning: Für Windows auch die Zeilenenden beim Klonen prüfen, nicht nur die Skripte.

### 2026-12-26 · #12 FE: Mein Plan, WG-Plan, Tausch
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: Die drei Bildschirme zum Haushaltsplan mit Abhaken und „Rückgängig“, Aufgaben verwalten und Tauschen. 128 Client-Tests, Zeilenabdeckung 99,6 %, Bundle 116 kB gzip. Integrationslauf im Browser gegen die echten Routen aus #10 (Stand 76c8ece).
- Lief gut: Vertragstypen, UX-Klassen und der App-Rahmen aus #11 passten; keine neuen Pakete, keine neuen CSS-Klassen. Die neuen Tests liefen beim ersten Lauf grün.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: (1) Ein modales <dialog> sperrt auch die Meldung mit „Rückgängig“, deshalb zeigt sie sich jetzt im offenen Dialog. (2) Die Lint-Regeln zu Refs und Komplexität erzwangen dreimal ein Aufteilen. (3) Im echten Lauf kam beim veralteten Abhaken 403 statt 409, mit der Servermeldung „Lade die Seite neu“; die App lädt jetzt selbst neu und streicht den Satz. (4) Mein Prüfskript scheiterte anfangs am fehlenden Playwright-Browser und an zwei mehrdeutigen Link-Namen. Offen: Duell-Symbol und die übrigen Karten auf „Mein Plan“ (folgen mit ihren Issues), Test auf echten Geräten und WebKit.
- Learning: Mocks bestätigen nur, was man sich vorgestellt hat; ein kurzer Lauf gegen den echten Server findet die Fälle dazwischen.
- Nachtrag QA-Review: Zwei Hinweise behoben (Speichern einer gelöschten Aufgabe schließt den Dialog mit Erklärung; Anzahl neben „Offene Anfragen“). 130 Client-Tests grün. Learning: Servertexte wie „Lade die Seite neu“ passen nicht, wenn die App schon selbst neu lädt.

### 2026-12-26 · #11 FE: App-Rahmen, Anmeldung, Onboarding, gemeinsame Bausteine
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: Typisierter API-Client, Anmelde-Zustand, Navigation für Handy, Tablet und PC aus einer zentralen Bereichsliste, gemeinsame Bausteine, Anmelden, Konto anlegen, WG gründen oder beitreten, Hell/Dunkel/System ohne Aufblitzen. 65 Client-Tests, Zeilenabdeckung 99 %, Bundle 105 kB gzip.
- Lief gut: Vertragstypen und Komponenten-Vertrag von UX passten; es brauchte keine neuen Pakete und keine neuen CSS-Klassen. axe und die Messung von Überlauf und Tippzielen im echten Browser fanden nichts.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: Die React-Lint-Regeln lehnten den Zugriff auf ein Objekt mit Ref während des Renderns ab (Rückgabe des Formular-Hooks jetzt zerlegt) und ein setState direkt im Effekt. Die CSP aus dem Sicherheitskonzept verbietet ein Inline-Skript gegen das Aufblitzen, deshalb eine eigene Datei. Zwei Testannahmen waren falsch (mehrere Elemente mit Rolle „status“, zusammengezogener Linkname in jsdom). Der erste Browserlauf scheiterte, weil der Playwright-Browser in der passenden Version fehlte (System-Chrome genommen). Offen: Test gegen den echten Server, WebKit und echte Geräte; Apple/Google folgt mit #19.
- Learning: Eine zentrale Liste mit optionalem Seitenimport legt die Navigation früh fest, ohne tote Links zu zeigen. Sicherheitskopfzeilen schon beim Testen mitschicken, sonst fällt ein blockiertes Skript erst in Produktion auf.

### 2026-12-26 · #10 API: Routen für M1
- Rolle und Modell: API, Claude Sonnet 5.6
- Ergebnis: 33 Operationen (Anmeldung, WG, Haushaltsplan, Tausch, Übersicht, health) über HTTP erreichbar, Eingaben mit zod geprüft, Vertrag um das E-Mail-Muster korrigiert. 493 Server-Tests grün, Integrationstest mit gestartetem Server für Cookie und Bearer.
- Lief gut: Die Services aus #8 und die Türsteher aus #9 passten ohne Änderung; die Routen blieben reine Verdrahtung. Die Standardfälle (401, CSRF, 409, 413, 429, falsche Eingaben) entstehen aus der Vertragsdatei für jede Operation.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: (1) Middlewares als Liste nahmen den Handlern die Typen (dieselbe Falle wie in #9), jetzt eine zusammengesetzte Middleware. (2) Ein Tausch-Test hinterließ eine Abwesenheit und ließ den nächsten scheitern. (3) Der Vertragsabdeckungs-Test meldete danach noch einen fehlenden 404-Fall, der an diesem Folgefehler hing.
- Learning: „Jeder Status und jeder Fehlercode aus dem Vertrag muss in den Tests vorkommen“ als Test formulieren; dann zeigt der Lauf selbst, was noch fehlt.
- Nachbesserung nach dem Review (PR #47): SEC fand einen ReDoS ohne Anmeldung in der E-Mail-Prüfung (11,6 s je Anfrage, vom SEC gemessen). Mein eigener Fehler: `.max(254)` vor `.regex` geschrieben und angenommen, zod höre dort auf; meine Tests prüften nur 250 Zeichen. Behoben mit Abbruch und linearem Muster, dazu der gekürzte Versuchsschlüssel. CodeQL meldet drei Befunde, die wir für Fehlalarme halten; im PR begründet, SEC entscheidet.
- Learning (Nachbesserung): Für jede Eingabeprüfung mit Regex gehört ein Test mit riesiger Eingabe und Zeitgrenze dazu.
- Zweite Nachbesserung: SEC und QA stellten nach, dass die Versuchsgrenze die volle E-Mail normalisierte und erst danach kürzte (NFC quadratisch, gemessen 1,5 s bei 96 kB). Die Kürzung hatte ich in der ersten Runde selbst an die falsche Stelle gesetzt und nur auf Speicher geachtet, nicht auf Rechenzeit. Jetzt zuerst kürzen; der neue Test schlug vor dem Fix fehl.
- Learning (zweite Nachbesserung): Zuerst die Länge begrenzen, dann normalisieren, trimmen oder per Regex prüfen. Nach einem Sicherheitsfund alle Stellen derselben Art durchsehen, nicht nur die gemeldete Zeile.

### 2026-12-26 · #9 SEC: Anmeldung, Sitzungen und Türsteher
- Rolle und Modell: SEC, Claude Sonnet 5.6
- Ergebnis: Auth-Service (E-Mail, Apple, Google), Passwort-Hash mit Sperrliste, Middleware für Anmeldung, WG-Pflicht, Admin, CSRF, CORS, Header und Versuchsgrenzen, `npm run db:seed`. 358 Server-Tests grün. Über HTTP erreichbar wird die Anmeldung erst mit den Routen aus #10.
- Lief gut: Das eigene Konzept aus #6 war genau genug, um fast ohne Rückfragen zu bauen. Apple und Google ließen sich mit selbst erzeugten Schlüsseln ohne Netz prüfen. Aus Lauf 2 kam die Struktur, strenger wurden Nonce (Pflicht, einmalig), Verknüpfung (nie) und CSRF.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: (1) Grenzen als Liste von Middlewares nahmen den Routen die Typen, jetzt je eine Middleware. (2) Die Passwort-Tests brauchen wegen scrypt länger als 5 Sekunden, Zeitlimit je Testgruppe angehoben. (3) In der übernommenen Passwortliste stand eine E-Mail-Adresse; entfernt, weil das Repo öffentlich ist. (4) Drei bestehende Tests brauchten den neuen CSRF-Header. Offen: kein Test mit echten Google-/Apple-Konten; der Vertrag (`format: email`) passt nicht zu E-Mails mit Umlauten.
- Learning: Fremde Datenlisten vor dem Einchecken stichprobenartig auf persönliche Daten durchsuchen, auch wenn Quelle und Lizenz stimmen.

### 2026-12-26 · #8 Datenmodell und Fachlogik für WG, Haushaltsplan und Tausch
- Rolle und Modell: BE, Claude Sonnet 5.6
- Ergebnis: Migration 002, gemeinsame Fachlogik in domain/, Services für WG, Haushaltsplan und Tausch, Demo-Daten (seedDemo), ER-Modell. 260 Server-Tests grün, Abdeckung Zeilen 99,38 %. Noch nicht über HTTP erreichbar.
- Lief gut: Die Verträge (Service-Tabelle, openapi.yaml, Berechtigungsmatrix) waren vorher da; die Rückgaben ließen sich direkt gegen die Schemas testen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff von Philipp. Eigene Fehler: (1) Der erste Entwurf des Integrationstests hakte dieselbe Aufgabe zweimal am selben Tag ab; die Doppeltipp-Regel lehnt das zu Recht ab, bemerkt vor dem ersten Lauf, Test angepasst. (2) Der Austritt lag zuerst im WG-Feature; die Kontolöschung hätte ihn dort nicht aufrufen dürfen, deshalb nach domain/ verschoben. (3) Beim Prüfen der Migration die falsche Variable gesetzt (DATABASE_PATH statt DB_PATH), dadurch entstand eine Datenbank im Arbeitsordner; gelöscht und wiederholt.
- Learning: Regeln wie „Doppeltipp-Schutz“ sollten den Fall beschreiben, in dem sie gelten: „Sonderfall Ein-Personen-WG“ und die Bedingung im nächsten Satz decken nicht genau dasselbe ab.
- Review (Schritt 8): QA hat PR #41 abgelehnt, SEC bestanden. Zwei echte Mängel zu R5: „Abhaken rückgängig“ und „Entfernen rückgängig“ setzten die Zuteilung zurück, ließen aber inzwischen entstandene Angebote offen; sie ließen sich nie annehmen. Behoben, dazu die Hinweise (kein Aufleben nach Austritt, nur erlaubte Felder beim Ändern, kein Zurückholen gelöschter Konten), jeweils mit Test. 265 Server-Tests grün.
- Learning aus dem Review: Zu jedem Rückgängig auch prüfen, was zwischen Aktion und Rücknahme neu entstanden sein kann; meine Tests deckten nur ab, was vorher da war.

### 2026-12-26 · #7 API: Vertrag zwischen App und Server
- Rolle und Modell: API, Claude Sonnet 5.6
- Ergebnis: openapi.yaml mit 60 Anfragen, Konventionen mit Fehlercodes und Service-Funktionen, erzeugte Client-Typen, Skript api:check, Helfer für Vertragstests. 182 Server-Tests grün, davon die meisten je ein geprüftes Beispiel aus dem Vertrag.
- Lief gut: Der Vertrag wurde mit einem Wegwerf-Skript erzeugt, dadurch haben alle Anfragen dieselben Fehlerantworten. Offene und beendete Duelle sind zwei getrennte Schemas, ein Vertragstest kann so verratene Züge erkennen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Eigene Sackgasse: Fehlercodes zuerst per allOf eingeschränkt, der Beispielprüfer von Redocly meldete damit 439 Warnungen; ersetzt durch wiederverwendbare Antwort-Bausteine (halbiert auch die Dateigröße). Die Stories bekamen währenddessen US-A-7 (Passwort ändern); erst der AK-Abgleich am Ende zeigte das, der Vertrag wurde nachgezogen. Beim Abgleich fiel ein Sonderfall auf: In einer Ein-Personen-WG reicht die mitgeschickte Fälligkeit gegen Doppeltipps nicht immer (als Hinweis an BE in den Konventionen).
- Learning: Vor dem Abgeben alle AK-IDs maschinell gegen das eigene Ergebnis halten und dabei den neuesten Stand der Stories nehmen.

### 2026-12-26 · #6 SEC: Sicherheitskonzept und Tabellen für Konten
- Rolle und Modell: SEC, Claude Sonnet 5.6
- Ergebnis: Bedrohungsmodell, Login-Konzept mit Endpunkt-Tabelle, Rechte-Matrix, Datenschutzkonzept, ASVS-Level-1-Vorlage (Version 5.0.0), Migration 001 mit 7 Tests.
- Lief gut: Die ASVS-Nummern kamen aus der offiziellen CSV, und ein kleines Skript prüfte, dass jeder Level-1-Punkt entweder aufgenommen oder begründet ausgeschlossen ist. Dabei zeigte sich eine Lücke der Stories: Passwort ändern fehlt. Die Referenz aus Lauf 2 half, aber mehrere Punkte wurden strenger: kein Token mehr im JSON für den Browser, Nonce Pflicht statt optional, keine automatische Verknüpfung.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Widerspruch in den Vorgaben: AK-A-4b verlangt 4 Zufallszeichen im Einladungscode, nachgerechnet reicht das nicht. Im Konzept stehen 6, PM muss die Story anpassen. Nebenbei gefunden: CodeQL ist laut GitHub-Einstellung nur für die Sprache „actions“ eingerichtet, nicht für TypeScript.
- Learning: Zahlen nachrechnen und Einstellungen abfragen, statt Vorgaben und Dokumente für wahr zu halten.

### 2026-12-26 · #6 SEC: Nachbesserung nach QA-Review (PR #39)
- Rolle und Modell: SEC, Claude Sonnet 5.6
- Ergebnis: QA hat den PR abgelehnt. Zwei Mängel behoben: „Passwort ändern“ fehlte (Festlegung kam nach dem Commit) und steht jetzt in Login-Konzept, Rechte-Matrix und ASVS-Vorlage, abgeglichen mit dem Vertrag aus #7. Die Speicherdauer der Mitgliedschaft widersprach den Fachregeln; sie bleibt jetzt als „ehemalig“ erhalten. Außerdem: Restrisiko beim ID-Token ehrlich benannt, E-Mail-Normalisierung und IPv6-Präfix festgelegt, überholten Hinweis zu AK-A-4b entfernt.
- Lief gut: QA hat die Constraints ausprobiert und das Konzept gegen die Stories gelesen und so den Widerspruch gefunden, bevor Tabelle 002 danach gebaut wurde.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Nachbesserung durch QA-Review ausgelöst. Mein Fehler: Ich hatte „Mitgliedschaft wird beim Austritt gelöscht“ geschrieben, ohne es gegen R8 und die Restcent-Reihenfolge zu prüfen.
- Learning: Speicherfristen aus den Fachregeln ableiten, nicht nach Datensparsamkeit schätzen; „keines bekannt“ nur schreiben, wenn man den Angriff durchgespielt hat.

### 2026-12-26 · #5 Design: Tokens, Bausteine, Abläufe, Prototyp
- Rolle und Modell: UX, Claude Sonnet 5.6
- Ergebnis: Styles in `client/src/styles/` (hell, dunkel, System; Handy, Tablet, PC; 7,6 KB gzip), Komponenten-Vertrag für FE, Abläufe, Wireframes, Fehlertext-Regeln, Kontrast-Skript (72 Paare je Modus, 0 Verstöße), Klickprototyp im Repo.
- Lief gut: `light-dark()` hält jede Farbe an einer Stelle, der Vite-Build schreibt es für ältere Browser um (mit dem gebauten CSS geprüft). Eine Musterseite mit allen Bausteinen, automatisch gemessen (Überlauf, Tippziele, axe) und als Screenshot angesehen.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Eigene Fehler, selbst gefunden und behoben: Die am Handy versteckten Navigationslinks waren wegen der CSS-Reihenfolge doch sichtbar; die Legende „weg“ war nicht gestreift; einzelne Tippziele unter 44 px; lange Namen in der Mitgliederliste wurden auf 3 Buchstaben je Zeile gequetscht; ein fokussierter Link lag hinter der Tab-Leiste (`scroll-padding-block` wirkte nicht, die Einzel-Eigenschaften schon). Prettier fand per `npx` im Workspace die Dateien erst mit Pfad ab Repo-Wurzel. Offen: kein WebKit-Test, keine echten Geräte; der Prototyp lädt weiter Google Fonts.
- Learning: Grüne Prüfungen sagen nichts über das Aussehen. Erst messen und hinschauen, bei allen Breiten einschließlich 320 px.

### 2026-12-26 · #4 und #3 Grundgerüst und automatische Prüfungen
- Rolle und Modell: OPS, Claude Sonnet 5.6
- Ergebnis: Monorepo mit Server (/api/health, Konfiguration, Fehlerformat, Migrationen, Logger) und Client (Startseite), alle Root-Skripte, CI mit Lint, Typprüfung, Tests, Abdeckung, Bundle-Größe, Feature-Grenzen, API-Lint und axe.
- Lief gut: Die Prüfkette lief in einem frischen Klon vollständig durch. Feature-Grenzen, Komplexität und Barrierefreiheits-Lint wurden mit absichtlich falschem Code gegengeprüft, damit grün auch etwas bedeutet.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Selbst gelöst: typescript-eslint kann TypeScript 7 nicht (TypeScript 6.0 genommen), openapi-typescript verlangt offiziell TypeScript 5 (override), eslint-plugin-jsx-a11y kann ESLint 10 nicht (Variante jsx-a11y-x). Redocly wollte Nutzungsdaten senden (in redocly.yaml abgeschaltet). Eigener Fehler: Testserver mit setsid gestartet, die gemerkte PID stimmte nicht; Prozesse danach über ihr Arbeitsverzeichnis gesucht und beendet. Noch offen: Die Workflows sind nur lokal geprüft (YAML, Shell-Syntax, gleiche Befehle), noch nicht auf GitHub gelaufen. QA-Fund PR #25: Startseite zeigte „WG-Haushaltsplaner“ statt „WG-Planer“, in App.tsx, App.test.tsx und e2e/health.spec.ts behoben (Commit aa04db1). Eigener Fehler: lokale Worktree ohne node_modules, daher Lint und Typprüfung zuerst rot; mit npm ci nachinstalliert, Lock-Datei unverändert.
- Learning: Vor dem Festlegen eines Stacks die peerDependencies abfragen; die jeweils neueste Version passt oft nicht zu den Werkzeugen darum herum.

### 2026-12-26 · #2 PM: Anforderungen, Roadmap, Aufgaben-Issues
- Rolle und Modell: PM, Claude Sonnet 5.6
- Ergebnis: Vision, Fachregeln R1 bis R10, Stories mit AK-IDs, Roadmap, Entscheidungen 0001 und 0002, 33 Aufgaben-Issues mit Priorität und Abhängigkeiten, Regeln und Vorlagen für 10 Agenten.
- Lief gut: Die Fachlogik ließ sich aus dem Skript des Prototyps ablesen. Das machte Lücken sichtbar: Tausch an Abwesende war möglich (gegen Q-SA-2), Ehemalige fielen aus den Salden, Löschungen hatten keine Bestätigung (gegen Q-SA-1). Die Stories weichen dort bewusst ab. Die Issues entstanden aus einer Datendatei, dadurch sind Aufbau und Abhängigkeiten einheitlich und per Skript prüfbar.
- Eingriff nötig (was, warum, wie gelöst): Philipp korrigierte den ersten Plan (Sammel-Pull-Request, Orchestrator als zehnter Agent): jetzt ein Branch und PR je Issue und ein DOKU-Agent (Entscheidung 0001). Die Issues und die Entscheidung wurden neu geschrieben. Offen für Philipp: Ist die Bestätigung beim Entfernen eines Einkaufsartikels zu lästig? Dann braucht Q-SA-1 eine Änderung.
- Learning: Zuschnitt und Rollen vor dem Planen klären. Ein Prototyp ist als Fachvorgabe nützlich, muss aber vor dem Bauen mit den Qualitätsregeln abgeglichen werden.
- QA-Fund (erstes Review von PR #37: „nachbessern“): Nach Einführung der Merge-Regel standen in `maint.agent.md`, `fe.agent.md`, `AGENTS.md`, `github-struktur.md` und der Mangel-Vorlage noch Hinweise auf Philipps Abnahme bzw. einen Logbuch-Eintrag je PR. AK-F4-1c („außerhalb der WG: 400“) widersprach AK-F4-1e und R8: alte Ausgaben mit Ehemaligen wären nicht speicherbar gewesen. Nachgebessert, dazu die Klärungen aus dem QA-Review eingearbeitet (6-stelliger Einladungscode, Verfall bei Austritt, Restcent-Reihenfolge, `dueDate`, Passwort ändern als US-A-7). Learning: Ändert sich eine Regel, mit einer Suche alle Stellen nachziehen, nicht nur die Hauptdatei; Kriterien zum Erfassen und Bearbeiten getrennt durchdenken.

### 2026-12-19 · Setup des Repositorys
- Rolle und Modell: Claude in Chrome nach der Setup-Anleitung, Modell: Claude Opus 5.5 (Abweichung von der Kursvorgabe „kein Opus“, von Philipp vor dem Start bewusst so entschieden)
- Ergebnis: Repository, Labels, Meilensteine, Board, Vorlagen, Prüfungen und Schutzregel angelegt.
- Lief gut: Alle 38 Dateien kamen unverändert an (Zeichen für Zeichen mit der Anleitung verglichen), die Checks tests und quality-gate waren beim ersten Lauf grün, und die Issues landeten über die Board-Automatiken sofort in der richtigen Spalte.
- Eingriff nötig (was, warum, wie gelöst): Philipp musste dreimal eingreifen. Er entschied, trotz der Modellvorgabe mit Opus weiterzumachen, wählte „öffentlich“ als Sichtbarkeit und lud die vier Schaubilder hoch, weil Claude keinen Zugriff auf seine lokalen Ordner hat. Die Abnahme des Abschlussberichts steht beim Schreiben dieses Eintrags noch aus. Abweichungen von der Anleitung: GitHub legte 10 statt 9 Standard-Labels an, das zusätzliche Label „accessibility“ wurde zu iso:interaktion umbenannt statt gelöscht. Der Copilot-Plan ist Copilot Free, und eine Repository-Liste für den Cloud-Agenten gibt es nicht mehr („Copilot in the cloud“ ist an). Auto-archive ergänzte den Filter selbst um is:issue,pr.
- Learning: Die GitHub-Oberfläche ändert sich schneller als jede Anleitung. Deshalb lohnt es sich, am Ende das Ergebnis zu prüfen (Dateiinhalt, Labels, Spalten) statt nur die Klickschritte abzuhaken.
