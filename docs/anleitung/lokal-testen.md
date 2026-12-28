# WG-Planer auf dem eigenen Rechner starten und testen

Diese Anleitung ist für Leute, die noch nie mit Git oder der Kommandozeile gearbeitet haben. Sie gilt für Windows, macOS und Linux. Für das erste Mal solltest du etwa eine halbe Stunde einplanen, das meiste davon für das Installieren der Programme.

Ein Wort ist dir neu? Schau ins [Wörterverzeichnis](woerterverzeichnis.md).

**Inhalt:** [1 Einmalig einrichten](#1-einmalig-einrichten) · [2 Projekt in VS Code klonen](#2-projekt-in-vs-code-klonen) · [3 App starten](#3-app-starten) · [4 Später wieder starten und aktualisieren](#4-später-wieder-starten-und-aktualisieren) · [5 Testliste](#5-testliste) · [6 Probleme und Lösungen](#6-probleme-und-lösungen) · [7 Auf dem Handy öffnen](#7-auf-dem-eigenen-handy-im-wlan-wenn-du-magst) · [8 Fehler melden](#8-einen-fehler-melden)

Die Knöpfe in VS Code heißen hier so wie in der englischen Grundeinstellung.

## 1 Einmalig einrichten

Du brauchst drei Programme. Was du schon hast, kannst du überspringen (bei Node.js muss es Version 24 oder neuer sein).

### Git (holt das Projekt von GitHub)

| System | So geht es |
|---|---|
| Windows | [git-scm.com/install/windows](https://git-scm.com/install/windows) öffnen, „x64 Setup“ herunterladen, starten und bei jeder Frage die Vorauswahl lassen („Next“ bis „Install“). Bei einem ARM-Rechner „ARM64 Setup“ nehmen. |
| macOS | Das Programm „Terminal“ öffnen, `git --version` eintippen, Enter. Fehlt Git, bietet macOS an, die Entwicklerwerkzeuge zu installieren: „Installieren“ anklicken. |
| Linux | Im Terminal `sudo apt install git` (Ubuntu, Debian) oder `sudo dnf install git` (Fedora). |

### Node.js 24 (führt die App aus)

- **Windows und macOS:** [nodejs.org/download/release/latest-v24.x](https://nodejs.org/download/release/latest-v24.x/) öffnen. Du siehst eine Liste von Dateien. Lade für Windows die Datei mit dem Ende `-x64.msi` (ARM-Rechner: `-arm64.msi`), für macOS die Datei mit dem Ende `.pkg`. Starten, zuerst der Lizenz zustimmen (Häkchen bei „I accept …“ bzw. am Mac „Zustimmen“, sonst geht es nicht weiter), danach bei jeder Frage die Vorauswahl lassen.
- **Linux:** Auf [nodejs.org/en/download](https://nodejs.org/en/download) Version 24, „Linux“ und „nvm“ auswählen und die angezeigten Befehle nacheinander ins Terminal kopieren. Das Node.js aus der Paketverwaltung ist oft zu alt.

### VS Code (hier arbeitest du)

[code.visualstudio.com/download](https://code.visualstudio.com/download) öffnen und die Datei für dein System laden.

- Windows: Installationsprogramm starten, zuerst die Lizenzvereinbarung annehmen (sonst bleibt „Weiter“ bzw. „Next“ grau), danach die Vorauswahl lassen.
- macOS: Die geladene Datei öffnen und „Visual Studio Code“ in den Ordner „Programme“ ziehen.
- Linux: Die `.deb`- oder `.rpm`-Datei mit der Software-Verwaltung öffnen.

**Geklappt hat es, wenn** sich VS Code öffnet. War VS Code schon offen, während du Git oder Node.js installiert hast: einmal ganz beenden und neu öffnen.

## 2 Projekt in VS Code klonen

„Klonen“ heißt: eine Kopie des Projekts von GitHub auf deinen Rechner holen. Ein GitHub-Konto brauchst du dafür nicht.

> **Du hast in VS Code schon ein anderes Projekt offen?** Wähle zuerst **File → New Window** und arbeite im neuen Fenster. Dein anderes Projekt bleibt unberührt. Wer auch Einstellungen und Erweiterungen trennen will, legt unter **File → Preferences → Profiles** mit **New Profile** ein eigenes Profil an (nicht nötig).

1. In VS Code die Befehlspalette öffnen: **Strg+Umschalt+P** (macOS: **Cmd+Umschalt+P**).
2. `Git: Clone` eintippen und den Eintrag **Git: Clone** anklicken.
3. Diese Adresse einfügen und Enter drücken:
   ```
   https://github.com/philipppppppppppppp/wg-haushaltsplaner.git
   ```
4. Einen Ordner wählen, zum Beispiel einen neuen Ordner „Projekte“. Unter Windows besser **nicht** in einem OneDrive-Ordner, das macht die Installation langsam oder fehleranfällig.
5. Unten rechts oder in der Mitte fragt VS Code, ob es das Projekt öffnen soll: **Open**.
6. Dem Ordner vertrauen, sonst ist das Terminal gesperrt:
   - Aktuelle Versionen (ab 1.126) öffnen ein neues Projekt im **Restricted Mode** (eingeschränkten Modus). Oben erscheint ein Balken: darin **Manage** anklicken, dann **Trust**.
   - Ältere Versionen fragen stattdessen direkt, ob du den Autoren vertraust: **Yes, I trust the authors**.
7. Schlägt VS Code Erweiterungen vor, kannst du das wegklicken. Zum Testen brauchst du keine.

**Geklappt hat es, wenn** links im Explorer unter anderem die Ordner `client`, `server` und `docs` stehen und oben kein Balken „Restricted Mode“ mehr zu sehen ist.

## 3 App starten

### Terminal öffnen

Menü **Terminal → New Terminal**. Unten erscheint ein Feld, in das du Befehle tippst. Nach jedem Befehl drückst du Enter. Fragt VS Code hier, ob du dem Ordner vertraust, bestätige das. Bei „Abbrechen“ öffnet sich kein Terminal.

**Nur Windows, bitte jetzt machen:** Klicke rechts oben am Terminal auf den kleinen Pfeil neben dem **+** und wähle **Command Prompt**. Benutze dieses neue Terminal. Sonst blockiert Windows PowerShell oft den Befehl `npm` (siehe [Probleme](#6-probleme-und-lösungen)).

Prüfe, ob alles da ist:

```
git --version
node -v
```

**Geklappt hat es, wenn** beide eine Versionsnummer zeigen und die von `node -v` mit `v24` oder höher beginnt.

### Die drei Befehle

Gib sie nacheinander ein und warte jeweils, bis die Eingabezeile wieder erscheint.

**1. Bausteine herunterladen** (nur beim ersten Mal und nach Updates):

```
npm install
```

Geklappt hat es, wenn am Ende etwa `added … packages` und `found 0 vulnerabilities` steht. Ein Hinweis auf eine neue npm-Version („New major version“) ist kein Fehler, du musst nichts aktualisieren.

**2. Demo-WG anlegen** (nur beim ersten Mal):

```
npm run db:seed
```

Geklappt hat es, wenn `Demo-WG angelegt` erscheint. Die Zeile `.env not found. Continuing without it.` ist normal.

**3. App starten:**

```
npm run dev
```

Geklappt hat es, wenn du `Server läuft` und `Local: http://localhost:5173/` siehst. Die Eingabezeile kommt **nicht** wieder: Die App läuft, solange dieses Terminal offen ist.

Fragt Windows dabei, ob Node.js im Netzwerk erreichbar sein darf, kannst du „Abbrechen“ wählen. Auf dem eigenen Rechner läuft die App trotzdem.

### Im Browser öffnen

Öffne [http://localhost:5173](http://localhost:5173) (oder klicke im Terminal mit gedrückter Strg- bzw. Cmd-Taste auf die Adresse).

![Anmeldeseite des WG-Planers: links ein Küchenfoto mit dem Namen „WG-Planer“, rechts die Felder E-Mail und Passwort und der Knopf „Anmelden“](bilder/anmelden.webp)

Melde dich mit einem der Demo-Konten an. Die Personen sind erfunden.

| Person | E-Mail | Passwort | Rolle |
|---|---|---|---|
| Anna | `anna@wg.local` | `passwort123` | Admin |
| Jonas | `jonas@wg.local` | `passwort123` | Mitglied |

**Geklappt hat es, wenn** du „Hallo Anna“ und ihre Aufgaben siehst:

![„Mein Plan“ von Anna: links die Navigation und unten der Name der WG, oben ein Küchenfoto mit „Heute ist eine Aufgabe dran“, darunter ein Tauschangebot von Jonas und „Meine Aufgaben“, rechts „Dein Saldo“ und die Einkaufsliste](bilder/mein-plan.webp)

### App beenden

Ins Terminal klicken und **Strg+C** drücken (auf dem Mac ebenfalls **Control+C**, nicht Cmd). Fragt Windows „Batchvorgang abbrechen (J/N)?“, tippe `J` und Enter.

**Geklappt hat es, wenn** die Eingabezeile wieder da ist und die Seite im Browser nach dem Neuladen nicht mehr lädt.

## 4 Später wieder starten und aktualisieren

### An einem anderen Tag

1. VS Code öffnen, dann **File → Open Recent → wg-haushaltsplaner**.
2. **Terminal → New Terminal** (Windows: wieder **Command Prompt**).
3. `npm run dev` eingeben.

Deine Testdaten sind noch da. Die Termine der Demo-WG zählen ab dem Tag, an dem du sie angelegt hast. Nach ein paar Tagen ist also einiges überfällig oder eine Person „weg“, und in einem neuen Monat sind unter „Kosten“ noch keine neuen Ausgaben da. Für einen sauberen Stand siehe [Demo-Daten zurücksetzen](#demo-daten-zurücksetzen).

### Neuen Stand von GitHub holen

Du hast die App schon von einem früheren Mal auf dem Rechner? Dann musst du nicht neu klonen:

1. Läuft die App, zuerst mit **Strg+C** beenden.
2. Links auf das Symbol **Source Control** klicken (drei verbundene Punkte).
3. Oben in dieser Ansicht auf **…** und dann **Pull** klicken. (Steht dort ein Knopf **Sync Changes**, tut er hier dasselbe.)
4. Im Terminal `npm install`, danach `npm run dev`.
5. Die Seite im Browser neu laden.

**Geklappt hat es, wenn** keine Fehlermeldung erscheint und in der App die neuen Bereiche zu sehen sind (seit Meilenstein M3 „Kosten“ und „Einkauf“, seit M4 „Anwesenheit“, „Datenschutz“ und die Verwaltung unter „Mehr“).

**Wichtig bei einer schon vorhandenen Demo-WG:** Ein Update behält deine Daten. Neue Beispieldaten kommen nicht von selbst dazu. Hast du die Demo-WG vor M3 angelegt, sind „Kosten“ und „Einkauf“ leer. Auch `npm run db:seed` ändert daran nichts, es meldet nur `Demo-WG ist schon da, nichts geändert`. Die Beispieldaten bekommst du, wenn du die [Demo-Daten zurücksetzt](#demo-daten-zurücksetzen).

## 5 Testliste

Am besten beginnst du mit frischen Demo-Daten. Hake ab, was so passiert wie beschrieben. Passiert etwas anderes, [melde es](#8-einen-fehler-melden). Die Meldungen unten im Bildschirm verschwinden nach einigen Sekunden, „Rückgängig“ also gleich anklicken (du hast etwa 8 Sekunden).

### Vorbereitung für zwei Personen

Anna bleibt in deinem normalen Browserfenster. Für Jonas öffnest du ein **privates Fenster** (Chrome und Edge: Strg+Umschalt+N, Firefox: Strg+Umschalt+P, auf dem Mac Cmd statt Strg; Safari: Cmd+Umschalt+N). Dort wieder [http://localhost:5173](http://localhost:5173) öffnen und als Jonas anmelden.

### Anmelden und Aufgaben

- [ ] **Anmelden** als Anna. Das solltest du sehen: „Hallo Anna“, ihre Aufgaben und bei „Mein Plan“ und „Tausch“ eine `1` (Jonas hat ihr etwas angeboten).
- [ ] **Abhaken:** bei „Bad putzen“ auf den Kreis links klicken. Das solltest du sehen: „Erledigt! Nächste Runde: …“, die Aufgabe verschwindet, unter „Zuletzt erledigt“ steht sie mit Anna.
- [ ] **Rückgängig** in dieser Meldung anklicken. Das solltest du sehen: „Bad putzen“ steht wieder unter „Heute“.
- [ ] **Anlegen:** „WG-Plan“ → „Neue Aufgabe“ → „Fenster putzen“ eintragen → „Aufgabe anlegen“. Das solltest du sehen: Die Meldung nennt, wer zuerst dran ist, und die Aufgabe steht in der Liste.
- [ ] **Pausieren:** bei „Fenster putzen“ das Pause-Zeichen anklicken. Das solltest du sehen: Sie ist als „pausiert“ markiert. Ein Klick auf das Abspiel-Zeichen setzt sie fort.
- [ ] **Löschen und wiederherstellen:** Papierkorb bei „Fenster putzen“ → „Löschen“. Das solltest du sehen: „Aufgabe gelöscht.“ Dann „Rückgängig“: Sie ist wieder da.
- [ ] **Rechte:** im Fenster von Jonas den „WG-Plan“ ansehen. Das solltest du sehen: Der Papierkorb ist ausgegraut, oben steht „Löschen dürfen nur Admins.“

### Tausch mit zwei Personen

- [ ] Als **Anna**: „Tausch“ → „Tausch anbieten“ → Deine Aufgabe „Bad putzen“, An wen „Jonas“, Im Gegenzug „Nichts, einfach abgeben“ → „Angebot senden“. Das solltest du sehen: „Angebot an Jonas geschickt.“, unter „Von dir“ steht es.
- [ ] Als **Jonas**: in sein Fenster wechseln und „Mein Plan“ öffnen. Die App lädt beim Zurückkehren selbst nach (höchstens alle 5 Sekunden). Fehlt das Angebot, die Seite neu laden (F5, Mac: Cmd+R). Das solltest du sehen: Unter „Offene Anfragen“ bietet Anna „Bad putzen“ an.
- [ ] Als **Jonas**: „Annehmen“. Das solltest du sehen: „Du übernimmst „Bad putzen“.“, die Aufgabe steht bei seinen Aufgaben.
- [ ] Als **Anna**: zurück in ihr Fenster wechseln und „Tausch“ öffnen (Ausweg auch hier: neu laden). Das solltest du sehen: Unter „Verlauf“ steht „Du an Jonas: „Bad putzen““ mit „Angenommen“.

Steht bei Jonas „(gerade weg)“, lässt sich nichts an ihn anbieten. Das ist Absicht und passiert ein paar Tage nach dem Anlegen der Demo-Daten. Dann [zurücksetzen](#demo-daten-zurücksetzen).

### Duell mit zwei Personen

Schere, Stein, Papier um Aufgaben: Wer mehr von drei Runden gewinnt, gibt den eigenen Einsatz an die andere Person ab. Die Punkte bauen aufeinander auf.

- [ ] **Herausfordern:** als **Anna** „Duelle“ → „Herausfordern“ → bei „Welches Spiel?“ „Schere, Stein, Papier“ → Gegen wen „Jonas“, Dein Einsatz „Müll rausbringen“, in allen drei Runden „Stein“ → „Herausfordern“. Das solltest du sehen: „Jonas ist herausgefordert. Deine Züge bleiben geheim.“, unter „Du wartest auf“ steht Jonas.
- [ ] **Spielen:** als **Jonas** „Mein Plan“ öffnen (Ausweg: neu laden) → bei Annas Herausforderung „Spielen“ → Dein Einsatz „Küche wischen“, in allen drei Runden „Papier“ → „Spielen“. Das solltest du sehen: Runde für Runde beide Züge, „Gewonnen!“ und „3:0. „Küche wischen“ geht an Anna.“ Nach „Fertig“ gehört die Aufgabe Anna (bei Anna unter „WG-Plan“: „Du“).
- [ ] **Verlauf ansehen:** als **Anna** „Duelle“ → unter „Verlauf“ bei „Jonas gewinnt 3:0“ auf „Ansehen“. Das solltest du sehen: dieselben drei Runden, „Knapp verloren“.
- [ ] **Ablehnen:** Anna fordert Jonas noch einmal mit „Schere, Stein, Papier“ heraus, Einsatz „Kühlschrank ausmisten“. Jonas öffnet „Duelle“ (in der schmalen Ansicht: „Mehr“ → „Zu den Duellen“) → bei Annas Herausforderung „Ablehnen“. Das solltest du sehen: „Duell abgelehnt. Alles bleibt, wie es ist.“, bei Anna steht im Verlauf „Abgelehnt“.
- [ ] **Zurückziehen:** Anna fordert Jonas ein drittes Mal mit „Schere, Stein, Papier“ heraus, diesmal mit „Zufällig wählen“, und klickt dann unter „Du wartest auf“ auf „Zurückziehen“. Das solltest du sehen: „Duell zurückgezogen.“, im Verlauf steht „Zurückgezogen“.

Die Demo-WG bringt schon Duelle mit: Jonas hat Mira um „Pflanzen gießen“ herausgefordert, das steht bei Jonas unter „Du wartest auf“. Mira hat Jonas im Setzkasten herausgefordert, das steht bei ihm unter „Für dich offen“. Fehlt das, stammt deine Demo-WG von früher: [zurücksetzen](#demo-daten-zurücksetzen).

### Minispiele ausprobieren

Neben Schere, Stein, Papier gibt es fünf Spiele um Punkte. Anna ist im normalen Fenster angemeldet, Jonas im privaten. Am besten mit frischen Demo-Daten.

**Üben (ohne Einsatz)**

- [ ] Als **Anna** „Duelle“ öffnen (in der schmalen Ansicht: „Mehr“ → „Zu den Duellen“). Unter „Spiele“ ein Foto anklicken. Das solltest du sehen: ein Fenster mit Regeln, „Üben“ und „Herausfordern“.
- [ ] „Üben“ anklicken und spielen. Das solltest du sehen: Das Spiel füllt den Bildschirm, oben stehen der Name, die Punkte und „Beenden“. Am Ende führt „Zum Ergebnis“ zu deinen Punkten mit „Noch einmal“ und „Fertig“. Es wird nichts gespeichert.
- [ ] Beim Üben mitten im Spiel „Beenden“. Das solltest du sehen: Das Spiel schließt sich sofort, ohne Nachfrage.

So spielt man:

| Spiel | Bedienung |
|---|---|
| Setzkasten | Ein Teil aus der Ablage in den Kasten ziehen oder antippen. |
| Endspiel | Eine weiße Figur antippen, dann das Zielfeld, oder die Figur ziehen. |
| Fallobst | Ziehen, um zu zielen, und loslassen, um zu schießen. |
| Überschlag | Halten gibt Gas, in der Luft dreht Halten das Auto. Die Leertaste geht auch. |
| Trödelschlacht | Eine Karte antippen, dann auf den eigenen Tisch tippen. |

**Herausfordern**

- [ ] Als **Anna** „Herausfordern“ → bei „Welches Spiel?“ eines wählen → „Gegen wen?“ Jonas → „Dein Einsatz“ eine Aufgabe → „Spielen“. Das solltest du sehen: Das Spiel beginnt.
- [ ] Zu Ende spielen und „Zum Ergebnis“, oder „Beenden“ und die Nachfrage mit „Beenden“ bestätigen. Das solltest du sehen: Deine Punkte stehen da, sie lassen sich nicht mehr ändern. Mit „An Jonas schicken“ geht die Herausforderung ab. Unten erscheint „Jonas ist herausgefordert. Dein Ergebnis bleibt geheim.“

**Mit dem zweiten Konto annehmen**

- [ ] Als **Jonas** „Mein Plan“ oder „Duelle“ öffnen (Ausweg: neu laden) → bei Annas Herausforderung „Spielen“ → einen Einsatz wählen → „Spielen“. Das solltest du sehen: Du bekommst dieselbe Ausgangslage wie Anna.
- [ ] Zu Ende spielen. Das solltest du sehen: Sofort erscheinen beide Punktestände und wer welche Aufgabe übernimmt.

**Worauf du achten kannst**

- [ ] **Verdeckte Punkte:** Bevor Jonas gespielt hat, sieht er Annas Punkte nirgends.
- [ ] **Gleiche Ausgangslage:** Steine, Stellung, Aufbau, Bahn oder Gegner sind bei beiden gleich.
- [ ] **Nur eine offene Herausforderung je Spiel:** Solange Jonas nicht gespielt hat, kann Anna ihn oder andere nicht noch einmal im selben Spiel herausfordern. Sie liest, dass sie warten oder zurückziehen soll.
- [ ] **Zurückziehen ändert das Ergebnis nicht:** Zieht Anna zurück und fordert im selben Spiel neu heraus, gelten ihre alten Punkte.
- [ ] **Abbruch:** In einem Duell „Beenden“ → „Abbrechen“. Das solltest du sehen: Du spielst weiter (bei der Trödelschlacht nach „Weiter“). Lädst du die Seite mitten in der Partie neu und startest dasselbe Spiel wieder, geht es auf demselben Gerät am alten Stand weiter.
- [ ] **Anhalten:** Überschlag und Trödelschlacht halten an, wenn du „Beenden“ anklickst oder den Tab wechselst.

**Nicht getestet:** Die Minispiele sind nur in Chromium (der Grundlage von Chrome und Edge) automatisch geprüft. Auf echten Handys, in Safari und in Firefox hat sie niemand ausprobiert. Die Klickwege in diesem Abschnitt hat ein Skript mit den Demo-Daten durchgeklickt, kein Mensch.

### Anwesenheit

„Anwesenheit“ zeigt, wer wann nicht da ist. Wer weg ist, bekommt in dieser Zeit keine Aufgaben. Am breiten Bildschirm steht „Anwesenheit“ links in der Navigation, am Handy unter „Mehr“ → „Zur Anwesenheit“. Anna ist im normalen Fenster angemeldet, Jonas im privaten. Am besten mit frischen Demo-Daten.

- [ ] **Ansehen:** als **Anna** „Anwesenheit“ öffnen. Das solltest du sehen: „Die nächsten 3 Wochen“ mit einer Zeile je Person (gestreift heißt weg) und darunter „Eingetragen“ mit Tim (Konferenz), Jonas (Heimfahrt) und Mira (Urlaub). Die Termine zählen ab dem Tag, an dem du die Demo-Daten angelegt hast.

- [ ] **Eintragen:** „Eintragen“ → bei „Wer?“ steht „Anna (du)“ → „Nächste Woche“ → „Urlaub“ → „Eintragen“. Das solltest du sehen: eine Meldung, die mit „Eingetragen.“ beginnt und sagt, wie viele Aufgaben neu verteilt wurden (je nach Wochentag auch „Keine Aufgabe musste neu verteilt werden.“). Dein Urlaub steht jetzt in der Übersicht und unter „Eingetragen“.

<img src="bilder/abwesenheit-eintragen.webp" width="560" alt="Fenster „Abwesenheit eintragen“ mit den Feldern Wer, Von, Bis und Grund, ausgewählt sind „Nächste Woche“ und „Urlaub“">

![Seite „Anwesenheit“: oben die Übersicht der nächsten drei Wochen mit gestreiften Tagen, darunter die eingetragenen Abwesenheiten mit Papierkorb](bilder/anwesenheit.webp)

- [ ] **Auf „Mein Plan“:** „Mein Plan“ öffnen. Das solltest du sehen: unter „Wer ist weg?“ auch deinen Urlaub, wenn er in den nächsten zwei Wochen beginnt.
- [ ] **Löschen:** zurück zu „Anwesenheit“, den Papierkorb bei deinem Urlaub anklicken. Das solltest du sehen: die Frage „Abwesenheit löschen?“. Dann „Löschen“: „Abwesenheit gelöscht.“
- [ ] **Rückgängig:** in dieser Meldung auf „Rückgängig“. Das solltest du sehen: Der Urlaub steht wieder da. Schon neu verteilte Aufgaben bleiben, wo sie sind, auch beim Löschen.
- [ ] **Rechte:** im Fenster von **Jonas** „Anwesenheit“ öffnen. Das solltest du sehen: einen Papierkorb nur bei seinem eigenen Eintrag, und im Fenster „Abwesenheit eintragen“ gibt es kein „Wer?“. Mit „Abbrechen“ schließen.
- [ ] **Weg heißt weg:** als **Anna** „Tausch“ → „Tausch anbieten“. Das solltest du sehen: Unter „An wen?“ steht bei Tim „(gerade weg)“. Dann „Abbrechen“.

### Kosten

Für die Beträge unten brauchst du **frisch angelegte** Demo-Daten ([zurücksetzen](#demo-daten-zurücksetzen)). Anna ist wieder im normalen Fenster angemeldet, Jonas im privaten.

- [ ] **Ansehen:** als **Anna** „Kosten“ anklicken. Das solltest du sehen: oben „… bisher 2.722,51 € ausgegeben“ mit dem Namen des laufenden Monats, darunter die Ausgaben dieses und des letzten Monats, bei jeder „dein Teil …“.
- [ ] **Filtern:** auf „Lebensmittel“ klicken. Das solltest du sehen: nur Einkäufe von Lebensmitteln, beim laufenden Monat die Summe 102,17 €. Dann „Alle“ und ganz unten „Ältere Monate anzeigen (4)“. Das solltest du sehen: Es kommen vier weitere Monate dazu.
- [ ] **Auswertung:** oben „Übersicht“. Das solltest du sehen: „Gesamt“ 2.722,51 €, „Dein Anteil“ 684,15 €, „Ohne Miete“ 322,51 €, dazu Balken nach Kategorie und danach, wer bezahlt hat. Klick auf eine andere Säule unter „Letzte 6 Monate ohne Miete“: Die Zahlen wechseln zu diesem Monat.
- [ ] **Ausgabe erfassen:** oben „Neue Ausgabe“ → Betrag `10,00`, Wofür „Kaffee“, unter „Aufgeteilt auf“ **Tim** abwählen → „Ausgabe speichern“. Das solltest du sehen: „10,00 € für „Kaffee“ erfasst.“ Unter „Ausgaben“ steht „Kaffee“ mit „dein Teil 3,34 €“ (10 € lassen sich nicht glatt durch drei teilen, einer zahlt einen Cent mehr).
- [ ] **Ändern:** die Zeile „Kaffee“ anklicken. Das solltest du sehen: die gespeicherten Anteile 3,34 €, 3,33 €, 3,33 €. Betrag auf `12` ändern → „Speichern“. Das solltest du sehen: „Ausgabe gespeichert.“, dein Teil ist jetzt 4,00 €.
- [ ] **Löschen:** „Kaffee“ anklicken → „Ausgabe löschen“ → „Löschen“. Das solltest du sehen: „Ausgabe gelöscht.“ Mit „Rückgängig“ ist sie wieder da. Danach noch einmal löschen, damit die nächsten Beträge stimmen.

### Ausgleich: wer schuldet wem

![Kosten, Ansicht „Ausgleich“: links die Salden der vier Personen, rechts drei Überweisungen an Mira mit dem Knopf „Bezahlt“](bilder/kosten.webp)

Die App überweist kein Geld. „Bezahlt“ heißt nur: Ihr habt das außerhalb der App erledigt und tragt es ein.

- [ ] **Salden:** als **Anna** „Kosten“ → „Ausgleich“. Das solltest du sehen: „Du schuldest 587,91 €“, Mira bekommt 1.849,78 €, und drei Überweisungen reichen.
- [ ] **Rechte:** als **Jonas** (kein Admin) dieselbe Ansicht öffnen. Das solltest du sehen: Nur bei seiner eigenen Überweisung lässt sich „Bezahlt“ anklicken. Darunter steht, warum.
- [ ] **Bezahlt und zurück:** als **Anna** bei „Tim → Mira“ auf „Bezahlt“. Das solltest du sehen: „Tim an Mira: 642,11 € als bezahlt eingetragen.“ Gleich „Rückgängig“: Die Überweisung steht wieder da.
- [ ] **Alles ausgleichen:** als **Anna** nacheinander alle drei „Bezahlt“. Das solltest du sehen: „Alles ausgeglichen“, alle vier Salden „ausgeglichen“, unter „Bisherige Ausgleiche“ stehen die drei Zahlungen. Unter „Mein Plan“ zeigt „Dein Saldo“ 0,00 €.

### Einkaufsliste

- [ ] **Hinzufügen:** als **Anna** „Einkauf“ → bei „Was fehlt?“ `Milch`, bei „Menge“ `2 l` → „Hinzufügen“. Das solltest du sehen: „Milch“ steht unter „Noch zu kaufen“.
- [ ] **Schnellvorschlag:** eines der vorgeschlagenen Wörter darüber anklicken, zum Beispiel „Eier“. Das solltest du sehen: „Eier steht auf der Liste.“
- [ ] **In den Korb:** den Kreis links neben „Milch“ anklicken. Das solltest du sehen: „Milch“ steht unter „Im Korb“. Jonas sieht das in seinem Fenster unter „Einkauf“ auch.
- [ ] **Entfernen:** das **×** bei „Tomaten“ → „Entfernen“. Das solltest du sehen: „Von der Liste entfernt.“ Mit „Rückgängig“ sind die Tomaten wieder da.
- [ ] **Liste hat sich inzwischen geändert:** als **Anna** „Einkauf abrechnen“ anklicken und das Fenster mit dem Betrag offen lassen. Als **Jonas** „Hafermilch“ in den Korb legen. Zurück zu **Anna**: Betrag `12,50` eintragen → „Abrechnen“. Das solltest du sehen: Es wird noch nichts gebucht. Du liest „Der Korb hat sich geändert. …“, und „Hafermilch“ steht jetzt mit in der Aufzählung.
- [ ] **Abrechnen:** noch einmal „Abrechnen“. Das solltest du sehen: „Einkauf über 12,50 € gespeichert und auf 4 aufgeteilt.“ Die Artikel aus dem Korb sind verschwunden.
- [ ] **Abrechnen zurücknehmen:** gleich auf „Rückgängig“. Das solltest du sehen: Die Artikel liegen wieder im Korb, und unter „Kosten“ gibt es die Ausgabe nicht mehr.
- [ ] **Als Ausgabe ansehen:** noch einmal „Einkauf abrechnen“ → `12,50` → „Abrechnen“, dann „Kosten“ → „Ausgaben“. Das solltest du sehen: eine Ausgabe „Einkauf: …“ mit den Artikelnamen, bezahlt von dir, für alle.

### Eigenes Konto und eigene WG

- [ ] Im Fenster von Jonas: „Mehr“ → „Abmelden“. Dann „Neu hier? Konto anlegen“ mit erfundenen Angaben: Name `Eins`, E-Mail `test@wg.local`, Passwort `Teekanne-am-Fenster` → „Konto anlegen“. (Ein Passwort braucht mindestens 8 Zeichen; häufige wie `test1234` oder `passwort1` lehnt die App ab.) Das solltest du sehen: „Hallo …! Wo wohnst du?“
- [ ] Unter „Neue WG gründen“ den Namen `Test-WG` eintragen → „WG gründen“. Das solltest du sehen: ein Einladungscode und der Knopf „Los geht’s“.
- [ ] „Los geht’s“. Das solltest du sehen: eine leere WG mit „Noch keine Aufgaben“ und „Hol deine WG dazu“. Lass dieses private Fenster so stehen und merke dir den Einladungscode.
- [ ] **Zweite Person tritt bei:** Im normalen Fenster (Anna): „Mehr“ → „Abmelden“, ein weiteres Konto anlegen (Name `Zwei`, E-Mail `test2@wg.local`, Passwort `Teekanne-am-Fenster`), unter „Einer WG beitreten“ den Code eintragen → „Beitreten“. Dann zurück ins private Fenster wechseln, **ohne** neu zu laden. Das solltest du sehen: Nach einem Moment ist auf „Mein Plan“ der Abschnitt „Hol deine WG dazu“ verschwunden, und unter „WG-Plan“ → „Neue Aufgabe“ lässt sich die neue Person bei „Wer fängt an?“ auswählen. (Ausweg: neu laden.) Lass beide Fenster so stehen, der nächste Abschnitt braucht sie.

### Mehr: dein Konto und deine WG

Hier brauchst du die beiden Konten aus dem Abschnitt davor, damit die Demo-WG heil bleibt. Im **privaten** Fenster ist „Eins“ angemeldet (hat die WG gegründet, ist Admin), im **normalen** Fenster „Zwei“ (ist beigetreten). Beide haben das Passwort `Teekanne-am-Fenster`.

- [ ] **Ansehen:** in beiden Fenstern „Mehr“ öffnen. Das solltest du sehen: den Einladungscode, „2 Mitglieder“ und „Dein Konto“. Nur bei Eins gibt es „Neuer Code“, „Zum Admin machen“ und „Entfernen“.

![Seite „Mehr“: Einladungscode und Mitglieder der WG, daneben „Dein Konto“ und „Darstellung“](bilder/mehr.webp)

Das Bild zeigt die Demo-WG mit Anna.

- [ ] **Name ändern:** bei **Eins** „Name ändern“ → unter „Dein Name“ `Eins Neu` → „Speichern“. Das solltest du sehen: „Name geändert.“ und den neuen Namen in der Liste.
- [ ] **Neuer Einladungscode:** bei **Eins** „Neuer Code“ → im Fenster „Neuen Code erstellen?“ noch einmal „Neuer Code“. Das solltest du sehen: „Neuer Einladungscode erstellt.“ Der alte Code gilt nicht mehr.
- [ ] **Mitglied entfernen und zurückholen:** bei **Eins** unter Zwei auf „Entfernen“ → „Entfernen“. Das solltest du sehen: „Zwei wurde entfernt.“ und den Hinweis „Zwei kann mit dem alten Code wieder beitreten.“ Dann gleich „Rückgängig“: Zwei steht wieder in der Liste.
- [ ] **Zum Admin machen:** bei **Eins** unter Zwei „Zum Admin machen“ → „Zum Admin machen“. Das solltest du sehen: „Zwei ist jetzt Admin.“ Das lässt sich nicht zurücknehmen.
- [ ] **WG verlassen und wieder beitreten:** bei **Zwei** „WG verlassen“. Das solltest du sehen: ein Fenster, das die Folgen erklärt. Dann „WG verlassen“: Du landest wieder bei „Hallo Zwei! Wo wohnst du?“. Trage unter „Einer WG beitreten“ den neuen Code aus dem Fenster von Eins ein → „Beitreten“. Zwei ist jetzt wieder Mitglied, ohne Admin-Rechte.
- [ ] **Passwort ändern:** im **normalen** Fenster „Mehr“ → „Abmelden“ und dort als `test@wg.local` anmelden. Nun ist Eins in beiden Fenstern angemeldet. Im **privaten** Fenster „Mehr“ → „Passwort ändern“ → „Bisheriges Passwort“ `Teekanne-am-Fenster`, „Neues Passwort“ `Teekanne-am-Balkon` → „Ändern“. Das solltest du sehen: „Passwort geändert. Andere Geräte wurden abgemeldet.“ Klicke dann im **normalen** Fenster auf „Kosten“: Dort erscheint die Anmeldung mit „Deine Anmeldung ist abgelaufen. Bitte melde dich an.“
- [ ] **Alle Anmeldungen beenden:** im **normalen** Fenster als `test@wg.local` mit `Teekanne-am-Balkon` anmelden → „Mehr“ → „Alle Anmeldungen beenden“ → „Alle beenden“. Das solltest du sehen: „Alle Anmeldungen sind beendet.“ Auch im privaten Fenster bist du abgemeldet, sobald du dort etwas anklickst.

Die App hat keinen Knopf, der nur die anderen Geräte abmeldet. Dafür änderst du das Passwort.

### Datenschutz: Auskunft und Konto löschen

Melde dich jetzt im **privaten** Fenster als Eins (`test@wg.local`, `Teekanne-am-Balkon`) an und im **normalen** Fenster als Zwei (`test2@wg.local`, `Teekanne-am-Fenster`).

- [ ] **Lesen:** bei **Zwei** „Mehr“ → „Datenschutz“. Das solltest du sehen: was gespeichert wird, wer es sieht und wie lange.
- [ ] **Auskunft laden:** „Meine Daten ansehen“. Das solltest du sehen: ein Fenster „Meine Daten“ mit Name, E-Mail, WG und aufklappbaren Listen. Dann „Als Datei laden“: In deinem Download-Ordner liegt eine Datei, deren Name mit `wg-planer-daten-` beginnt. „Kopieren“ legt dieselben Daten in die Zwischenablage. Die Datei enthält persönliche Angaben, gib sie nicht weiter.
- [ ] **Konto löschen, erst mit falschem Passwort:** Fenster schließen → „Konto löschen“ → bei „Dein Passwort“ etwas Falsches → „Konto endgültig löschen“. Das solltest du sehen: „Das Passwort stimmt nicht. Bitte gib es noch einmal ein.“ Nichts ist gelöscht.

<img src="bilder/konto-loeschen.webp" width="560" alt="Fenster „Konto endgültig löschen?“ mit den Folgen und dem Feld „Dein Passwort“ (Bild mit dem Demo-Konto, dort bitte nicht löschen)">

- [ ] **Konto wirklich löschen:** richtiges Passwort → „Konto endgültig löschen“. Das solltest du sehen: die Anmeldeseite mit „Dein Konto ist gelöscht.“ Mit dieser E-Mail kannst du dich nicht mehr anmelden. Das geht nicht rückgängig.
- [ ] **Letztes Mitglied geht:** bei **Eins** „Mehr“ → „WG verlassen“. Das solltest du sehen: „Du bist das letzte Mitglied.“ Dann „WG verlassen“: „Du hast die WG verlassen. Sie wurde gelöscht.“
- [ ] **Konto ohne WG löschen:** unten „Datenschutz und Konto“ → „Konto löschen“ → Passwort → „Konto endgültig löschen“. Das solltest du sehen: wieder „Dein Konto ist gelöscht.“

Zum Schluss meldest du dich im normalen Fenster wieder als Anna an.

### Aussehen

- [ ] **Hell und Dunkel:** „Mehr“ → „Darstellung“ → „Dunkel“, dann „Hell“, dann „System“. Das solltest du sehen: Die Farben wechseln sofort. Die Wahl bleibt nach dem Neuladen.
- [ ] **Handy-Ansicht:** das Browserfenster ganz schmal ziehen, oder F12 drücken und dann Strg+Umschalt+M (Mac, Chrome: Cmd+Option+I, dann Cmd+Umschalt+M). Das solltest du sehen: Die Navigation ist unten mit „Mein Plan“, „WG-Plan“, „Kosten“, „Einkauf“ und „Mehr“. „Anwesenheit“, „Duelle“ und „Tausch“ findest du unter „Mehr“. Nichts ragt seitlich heraus.

<img src="bilder/handy.webp" width="260" alt="Handy-Ansicht von „Mein Plan“ mit Küchenfoto, darunter ein Tauschangebot von Jonas, am unteren Rand die Navigation mit fünf Punkten">

### Das fehlt noch und ist kein Fehler

- Anmeldung mit Apple oder Google (auf der Anmeldeseite siehst du dafür keinen Knopf, solange niemand sie eingerichtet hat)
- Apps für iPhone und Android
- „Passwort vergessen“ und eine Bestätigung der E-Mail-Adresse
- Ein Knopf, der nur die anderen Geräte abmeldet (ändere dafür das Passwort)
- Verschlüsselte Verbindung (HTTPS) und Sicherungskopien. Darum gehört die App noch nicht ins Internet.

## 6 Probleme und Lösungen

| Was du siehst | Was tun |
|---|---|
| Oben steht ein Balken **Restricted Mode**, oder es öffnet sich kein Terminal | Im Balken **Manage** → **Trust**. Ohne Balken: Befehlspalette (Strg+Umschalt+P, Mac Cmd+Umschalt+P) → `Workspaces: Manage Workspace Trust` → **Trust**. |
| Windows: `npm.ps1 kann nicht geladen werden, da die Ausführung von Skripts auf diesem System deaktiviert ist` (englisch: `running scripts is disabled on this system`) | Du bist in PowerShell. Am Terminal den Pfeil neben **+** anklicken, **Command Prompt** wählen und den Befehl dort wiederholen. Du musst **keine** Sicherheitseinstellung ändern. |
| `npm` oder `node` wird nicht gefunden (`not recognized`, `command not found`, „nicht als … erkannt“) | VS Code ganz beenden (alle Fenster) und neu öffnen. Hilft das nicht, Node.js [wie oben](#1-einmalig-einrichten) installieren. |
| `git` wird nicht gefunden, oder `Git: Clone` fehlt in der Befehlspalette | Git installieren und VS Code neu starten. |
| `Node.js … ist zu alt` | Node.js 24 installieren, VS Code neu starten, `npm install` wiederholen. |
| `Port 3000 ist schon belegt` oder `Port 5173 ist schon belegt` | Meist läuft die App noch in einem anderen Terminal oder Fenster: dort **Strg+C**, oder das Terminal mit dem Mülleimer-Symbol schließen. Zur Not den Rechner neu starten. |
| Nur Port 3000 ist belegt, und das andere Programm soll weiterlaufen | Anderen Port nehmen. Command Prompt: erst `set PORT=3001`, dann `npm run dev`. macOS und Linux: `PORT=3001 npm run dev`. Die Adresse im Browser bleibt 5173. |
| `.env not found. Continuing without it.` | Normal. Es gelten die Standardwerte. |
| `Demo-WG ist schon da, nichts geändert` | Normal, die Daten gibt es schon. |
| Die Seite lädt nicht | Läuft `npm run dev` noch? Die Adresse beginnt mit `http://`, nicht `https://`. |
| **Pull** meldet, dass lokale Änderungen im Weg sind (meist `package-lock.json`) | Unter **Source Control** die Datei `package-lock.json` mit der rechten Maustaste anklicken → **Discard Changes**, dann noch einmal **Pull**. Nur verwerfen, wenn du selbst nichts daran geschrieben hast. |

Mehr zum Start und zu den Befehlen steht in [Deployment und lokale Entwicklung](../betrieb/deployment.md).

### Demo-Daten zurücksetzen

Damit ist alles weg, was du in der App angelegt hast, auch eigene Konten.

1. App mit **Strg+C** beenden.
2. Links im Explorer den Ordner `server` aufklappen, den Ordner `data` mit der rechten Maustaste anklicken → **Delete** (bzw. „Move to Recycle Bin“/„Move to Trash“).
3. `npm run db:seed`
4. `npm run dev`, die Seite neu laden und wieder anmelden.

**Geklappt hat es, wenn** `Demo-WG angelegt` erschienen ist.

## 7 Auf dem eigenen Handy im WLAN (wenn du magst)

Nur im eigenen WLAN zu Hause, nicht in öffentlichen Netzen: Jeder im selben Netz kann die Seite dann öffnen, und das Passwort der Demo-Konten steht öffentlich hier. Die Verbindung ist unverschlüsselt (`http`), gib deshalb kein echtes Passwort ein.

1. Läuft `npm run dev`, mit **Strg+C** beenden.
2. `npm run build`, danach `npm start`. Geklappt hat es, wenn `Server läuft` erscheint. (Nach einem Update zuerst wieder `npm run build`.)
3. Die Netzwerkadresse des Rechners herausfinden, in einem zweiten Terminal:
   - Windows: `ipconfig`, Zeile „IPv4-Adresse“ beim WLAN
   - macOS: `ipconfig getifaddr en0` (oder Systemeinstellungen → WLAN → Details)
   - Linux: `hostname -I`, die erste Zahl
4. Am Handy im selben WLAN `http://ADRESSE:3000` öffnen, zum Beispiel `http://192.168.1.20:3000`. Achtung: hier **3000**, nicht 5173.
5. Danach am Rechner mit **Strg+C** beenden.

Fragt Windows nach einer Firewall-Freigabe für Node.js, erlaube sie nur für **private** Netzwerke. Blockiert etwas, liegt es oft an der Firewall oder an einem Gäste-WLAN, das Geräte voneinander trennt.

Ausprobiert wurde dieser Weg unter Linux mit einem nachgestellten Handy-Bildschirm über die Netzwerkadresse, **nicht** mit einem echten Handy und nicht unter Windows oder macOS.

## 8 Einen Fehler melden

**Melde zum Beispiel:**

- Du siehst etwas anderes als unter „Das solltest du sehen“ beschrieben.
- Eine Seite bleibt leer, lädt nicht oder ein Knopf tut nichts.
- Ein Betrag, ein Saldo oder ein Datum ist falsch.
- Du siehst Daten, die dich nichts angehen (zum Beispiel aus einer anderen WG). Solche Sicherheitsfehler gehören **nicht** in eine öffentliche Meldung: Sieh in [SECURITY.md](../../SECURITY.md), wie du sie vertraulich meldest.
- Ein Text ist unverständlich, etwas ragt seitlich heraus oder ist am Handy nicht antippbar.
- Ein Schritt dieser Anleitung stimmt nicht.

So meldest du es. Dafür brauchst du ein kostenloses GitHub-Konto.

1. [Neue Meldung mit der Mangel-Vorlage](https://github.com/philipppppppppppppp/wg-haushaltsplaner/issues/new?template=5-mangel.yml) öffnen. Oder von Hand: auf der Seite des Projekts **Issues → New issue → „5 · Mangel“**.
2. In der Titelzeile hinter `[Mangel]` kurz schreiben, was los ist.
3. Ausfüllen:
   - **Wo ist der Mangel aufgefallen?** „Nach dem Merge, in der laufenden App“
   - **Was ist falsch?** Was du gesehen hast, dazu dein System (Windows, macOS, Linux) und der Browser
   - **Was wird erwartet?** Was stattdessen passieren sollte
   - **So lässt es sich nachstellen:** die Klicks nacheinander
4. Ein Bildschirmfoto kannst du einfach in ein Textfeld ziehen.
5. Unten auf **Create** (bzw. „Submit new issue“) klicken.

**Geklappt hat es, wenn** deine Meldung eine Nummer hat. Das Projekt ist öffentlich: keine echten Namen, Passwörter oder Adressen hineinschreiben, auch nicht in Bildschirmfotos.

---

*Stand 28.12.2026. Die Klickwege zu Anwesenheit, „Mehr“ und Datenschutz sowie die wichtigsten älteren Schritte der Testliste liefen per Skript in Google Chrome unter Linux gegen den gebauten Server. Die Befehle wurden in einer frischen Kopie ausgeführt, siehe [Protokoll](../qa/integrationstests/m4.md#anleitung-im-frischen-klon). Unter Windows und macOS prüft ein automatischer Lauf auf GitHub `npm install`, `npm run db:seed` und `npm run dev`. Nicht von Hand ausprobiert: die Installationsprogramme, die Klickwege in VS Code, Safari, Firefox und echte Handys.*
