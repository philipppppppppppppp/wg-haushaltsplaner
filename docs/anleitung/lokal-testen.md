# WG-Planer auf dem eigenen Rechner starten und testen

Diese Anleitung ist für Leute, die noch nie mit Git oder der Kommandozeile gearbeitet haben. Sie gilt für Windows, macOS und Linux. Für das erste Mal solltest du etwa eine halbe Stunde einplanen, das meiste davon für das Installieren der Programme.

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

![Anmeldeseite des WG-Planers mit den Feldern E-Mail und Passwort und dem Knopf „Anmelden“](bilder/anmelden.png)

Melde dich mit einem der Demo-Konten an. Die Personen sind erfunden.

| Person | E-Mail | Passwort | Rolle |
|---|---|---|---|
| Anna | `anna@wg.local` | `passwort123` | Admin |
| Jonas | `jonas@wg.local` | `passwort123` | Mitglied |

**Geklappt hat es, wenn** du „Hallo Anna“ und ihre Aufgaben siehst:

![„Mein Plan“ von Anna: links die Navigation, in der Mitte die Zahlen zu offenen Aufgaben und ein Tauschangebot von Jonas, rechts „Zuletzt erledigt“](bilder/mein-plan.png)

### App beenden

Ins Terminal klicken und **Strg+C** drücken (auf dem Mac ebenfalls **Control+C**, nicht Cmd). Fragt Windows „Batchvorgang abbrechen (J/N)?“, tippe `J` und Enter.

**Geklappt hat es, wenn** die Eingabezeile wieder da ist und die Seite im Browser nach dem Neuladen nicht mehr lädt.

## 4 Später wieder starten und aktualisieren

### An einem anderen Tag

1. VS Code öffnen, dann **File → Open Recent → wg-haushaltsplaner**.
2. **Terminal → New Terminal** (Windows: wieder **Command Prompt**).
3. `npm run dev` eingeben.

Deine Testdaten sind noch da. Die Termine der Demo-WG zählen ab dem Tag, an dem du sie angelegt hast. Nach ein paar Tagen ist also einiges überfällig oder eine Person „weg“. Für einen sauberen Stand siehe [Demo-Daten zurücksetzen](#demo-daten-zurücksetzen).

### Neuen Stand von GitHub holen

1. Läuft die App, zuerst mit **Strg+C** beenden.
2. Links auf das Symbol **Source Control** klicken (drei verbundene Punkte).
3. Oben in dieser Ansicht auf **…** und dann **Pull** klicken. (Steht dort ein Knopf **Sync Changes**, tut er hier dasselbe.)
4. Im Terminal `npm install`, danach `npm run dev`.

**Geklappt hat es, wenn** keine Fehlermeldung erscheint und die App wie gewohnt startet.

## 5 Testliste

Am besten beginnst du mit frischen Demo-Daten. Hake ab, was so passiert wie beschrieben. Passiert etwas anderes, [melde es](#8-einen-fehler-melden). Die Meldungen unten im Bild verschwinden nach einigen Sekunden, „Rückgängig“ also gleich anklicken (du hast etwa 8 Sekunden).

### Vorbereitung für zwei Personen

Anna bleibt in deinem normalen Browserfenster. Für Jonas öffnest du ein **privates Fenster** (Chrome und Edge: Strg+Umschalt+N, Firefox: Strg+Umschalt+P, auf dem Mac Cmd statt Strg; Safari: Cmd+Umschalt+N). Dort wieder [http://localhost:5173](http://localhost:5173) öffnen und als Jonas anmelden.

### Anmelden und Aufgaben

- [ ] **Anmelden** als Anna. Erwartet: „Hallo Anna“, ihre Aufgaben und bei „Mein Plan“ und „Tausch“ eine `1` (Jonas hat ihr etwas angeboten).
- [ ] **Abhaken:** bei „Bad putzen“ auf den Kreis links klicken. Erwartet: „Erledigt! Nächste Runde: …“, die Aufgabe verschwindet, unter „Zuletzt erledigt“ steht sie mit Anna.
- [ ] **Rückgängig** in dieser Meldung anklicken. Erwartet: „Bad putzen“ steht wieder unter „Heute“.
- [ ] **Anlegen:** „WG-Plan“ → „Neue Aufgabe“ → „Fenster putzen“ eintragen → „Aufgabe anlegen“. Erwartet: Die Meldung nennt, wer zuerst dran ist, und die Aufgabe steht in der Liste.
- [ ] **Pausieren:** bei „Fenster putzen“ das Pause-Zeichen anklicken. Erwartet: Sie ist als „pausiert“ markiert. Ein Klick auf das Abspiel-Zeichen setzt sie fort.
- [ ] **Löschen und wiederherstellen:** Papierkorb bei „Fenster putzen“ → „Löschen“. Erwartet: „Aufgabe gelöscht.“ Dann „Rückgängig“: Sie ist wieder da.
- [ ] **Rechte:** im Fenster von Jonas den „WG-Plan“ ansehen. Erwartet: Der Papierkorb ist ausgegraut, oben steht „Löschen dürfen nur Admins.“

### Tausch mit zwei Personen

- [ ] Als **Anna**: „Tausch“ → „Tausch anbieten“ → Deine Aufgabe „Bad putzen“, An wen „Jonas“, Im Gegenzug „Nichts, einfach abgeben“ → „Angebot senden“. Erwartet: „Angebot an Jonas geschickt.“, unter „Von dir“ steht es.
- [ ] Als **Jonas**: in sein Fenster wechseln und „Mein Plan“ öffnen. Die App lädt beim Zurückkehren selbst nach (höchstens alle 5 Sekunden). Fehlt das Angebot, die Seite neu laden (F5, Mac: Cmd+R). Erwartet: Unter „Offene Anfragen“ bietet Anna „Bad putzen“ an.
- [ ] Als **Jonas**: „Annehmen“. Erwartet: „Du übernimmst „Bad putzen“.“, die Aufgabe steht bei seinen Aufgaben.
- [ ] Als **Anna**: zurück in ihr Fenster wechseln und „Tausch“ öffnen (Ausweg auch hier: neu laden). Erwartet: Unter „Verlauf“ steht „Du an Jonas: „Bad putzen““ mit „Angenommen“.

Steht bei Jonas „(gerade weg)“, lässt sich nichts an ihn anbieten. Das ist Absicht und passiert ein paar Tage nach dem Anlegen der Demo-Daten. Dann [zurücksetzen](#demo-daten-zurücksetzen).

### Duell mit zwei Personen

Schere, Stein, Papier um Aufgaben: Wer mehr von drei Runden gewinnt, gibt den eigenen Einsatz an die andere Person ab. Die Punkte bauen aufeinander auf.

- [ ] **Herausfordern:** als **Anna** „Duelle“ → „Herausfordern“ → Gegen wen „Jonas“, Dein Einsatz „Müll rausbringen“, in allen drei Runden „Stein“ → „Herausfordern“. Erwartet: „Jonas ist herausgefordert. Deine Züge bleiben geheim.“, unter „Du wartest auf“ steht Jonas.
- [ ] **Spielen:** als **Jonas** „Mein Plan“ öffnen (Ausweg: neu laden) → bei Annas Herausforderung „Spielen“ → Dein Einsatz „Küche wischen“, in allen drei Runden „Papier“ → „Spielen“. Erwartet: Runde für Runde beide Züge, „Gewonnen!“ und „3:0. „Küche wischen“ geht an Anna.“ Nach „Fertig“ gehört die Aufgabe Anna (bei Anna unter „WG-Plan“: „Du“).
- [ ] **Verlauf ansehen:** als **Anna** „Duelle“ → unter „Verlauf“ bei „Jonas gewinnt 3:0“ auf „Ansehen“. Erwartet: dieselben drei Runden, „Knapp verloren“.
- [ ] **Ablehnen:** Anna fordert Jonas noch einmal heraus, Einsatz „Kühlschrank ausmisten“. Jonas öffnet „Duelle“ (in der schmalen Ansicht: „Mehr“ → „Zu den Duellen“) → „Ablehnen“. Erwartet: „Duell abgelehnt. Alles bleibt, wie es ist.“, bei Anna steht im Verlauf „Abgelehnt“.
- [ ] **Zurückziehen:** Anna fordert Jonas ein drittes Mal heraus, diesmal mit „Zufällig wählen“, und klickt dann unter „Du wartest auf“ auf „Zurückziehen“. Erwartet: „Duell zurückgezogen.“, im Verlauf steht „Zurückgezogen“.

Die Demo-WG bringt ein offenes Duell mit: Jonas hat Mira um „Pflanzen gießen“ herausgefordert, bei Jonas steht es unter „Du wartest auf“. Hast du deine Demo-WG angelegt, bevor es die Duelle gab, fehlt es, bis du die [Demo-Daten zurücksetzt](#demo-daten-zurücksetzen).

### Eigenes Konto und eigene WG

- [ ] Im Fenster von Jonas: „Mehr“ → „Abmelden“. Dann „Neu hier? Konto anlegen“ mit erfundenen Angaben (zum Beispiel `test@wg.local`, Passwort mit mindestens 8 Zeichen; häufige wie `test1234` oder `passwort1` lehnt die App ab). Erwartet: „Hallo …! Wo wohnst du?“
- [ ] Unter „Neue WG gründen“ einen Namen eintragen → „WG gründen“. Erwartet: ein Einladungscode und der Knopf „Los geht’s“.
- [ ] „Los geht’s“. Erwartet: eine leere WG mit „Noch keine Aufgaben“ und „Hol deine WG dazu“. Lass dieses private Fenster so stehen und merke dir den Einladungscode.
- [ ] **Zweite Person tritt bei:** Im normalen Fenster (Anna): „Mehr“ → „Abmelden“, ein weiteres Konto anlegen (zum Beispiel `test2@wg.local`), unter „Einer WG beitreten“ den Code eintragen → „Beitreten“. Dann zurück ins private Fenster wechseln, **ohne** neu zu laden. Erwartet: Nach einem Moment ist auf „Mein Plan“ die Karte „Hol deine WG dazu“ verschwunden, und unter „WG-Plan“ → „Neue Aufgabe“ lässt sich die neue Person bei „Wer fängt an?“ auswählen. (Ausweg: neu laden.) Danach kannst du dich im normalen Fenster wieder als Anna anmelden.

### Aussehen

- [ ] **Hell und Dunkel:** „Mehr“ → „Darstellung“ → „Dunkel“, dann „Hell“, dann „System“. Erwartet: Die Farben wechseln sofort. Die Wahl bleibt nach dem Neuladen.
- [ ] **Handy-Ansicht:** das Browserfenster ganz schmal ziehen, oder F12 drücken und dann Strg+Umschalt+M (Mac, Chrome: Cmd+Option+I, dann Cmd+Umschalt+M). Erwartet: Die Navigation ist unten mit „Mein Plan“, „WG-Plan“ und „Mehr“. „Duelle“ und „Tausch“ findest du unter „Mehr“. Nichts ragt seitlich heraus.

<img src="bilder/handy.png" width="260" alt="Handy-Ansicht von „Mein Plan“ mit Tauschangebot und der Navigation am unteren Rand">

### Das fehlt noch und ist kein Fehler

Diese Teile kommen in späteren Schritten:

- Kosten und wer wem etwas schuldet
- Einkaufsliste
- Anwesenheit eintragen (die Demo zeigt nur, wer „weg“ ist)
- Datenschutz-Seite und Datenexport
- Anmeldung mit Apple oder Google
- Verwaltung von WG und Konto unter „Mehr“ (dort gibt es bisher Duelle, Tausch, Abmelden und Darstellung)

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

Dafür brauchst du ein kostenloses GitHub-Konto.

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

*Stand 26.12.2026. Die Befehle wurden in einem frischen Klon unter Linux ausgeführt und die Testliste in Chrome per Skript durchgeklickt (der Fensterwechsel wurde dabei nachgestellt). Unter Windows und macOS prüft ein automatischer Lauf auf GitHub `npm install`, `npm run db:seed` und `npm run dev`. Die Installationsprogramme und die Klickwege in VS Code wurden nicht an einem echten Rechner nachgespielt.*
