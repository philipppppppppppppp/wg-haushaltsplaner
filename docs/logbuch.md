# Logbuch: Was lief gut, wo musste eingegriffen werden?

**Schritt 10 im Schaubild · Alle Agenten schreiben, Philipp liest**

Jeder Pull Request liefert Modell, Ergebnis, Eingriff und Learning; der DOKU-Agent führt die Einträge hier zusammen, der neueste steht oben. Das Logbuch ist das Rohmaterial für die Kursdokumentation: welches Modell gearbeitet hat, was funktioniert hat und wo ein Mensch eingreifen musste.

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

### 2026-12-26 · #51 FE: WG ohne Neuladen aktuell halten
- Rolle und Modell: FE, Claude Sonnet 5.6
- Ergebnis: WG, Listen und Zähler laden beim Bereichswechsel, bei Rückkehr zum Fenster und beim Öffnen der Auswahldialoge still nach. 145 Client-Tests, 27 Browsertests grün.
- Lief gut: Der Integrationstest von QA hatte Ursache und Schritte genau beschrieben, der Browsertest musste nur sein Neuladen verlieren. Ein gemeinsamer Hook reichte für alle Seiten.
- Eingriff nötig (was, warum, wie gelöst): Kein Eingriff durch Philipp. Den Fehler hatte FE in #11 und #12 selbst übersehen: Die WG wurde nur beim Start geladen, und kein Test ließ eine zweite Person beitreten, während die App offen war. Beim Beheben aufgefallen: Ein nachgeladener Mitgliederstand hätte die Auswahl im offenen Dialog still auf jemand anderen setzen können.
- Learning: Daten, die andere ändern, brauchen einen Test mit zwei Personen und einer offen gelassenen App.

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
