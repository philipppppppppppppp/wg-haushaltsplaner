# GitHub-Struktur des WG-Haushaltsplaners

Diese Seite zeigt, wie mein Entwicklungsvorgehen in GitHub umgesetzt ist. Jeder der 10 Schritte aus dem Schaubild „Mein Entwicklungsvorgehen“ hat in GitHub einen festen Ort: eine Spalte im Board, eine Vorlage, ein Label, eine Datei oder eine automatische Prüfung. Wer neu dazukommt, Mensch oder Agent, findet hier alles auf einer Seite. „Ich“ bin Philipp: Ich gebe Ziele vor, gebe frei und entscheide. Das Mergen habe ich dem Hauptthread erlaubt, ich kann jederzeit eingreifen. Wer koordiniert, steht in `AGENTS.md` unter „Wer macht was“.

**Inhalt:** [1 Schaubild](#1-schaubild) · [2 Die 10 Schritte in GitHub](#2-die-10-schritte-in-github) · [3 Strukturkarte](#3-strukturkarte) · [4 Dateien](#4-dateien-im-repository) · [5 Board](#5-projekt-board) · [6 Labels](#6-labels) · [7 Meilensteine](#7-meilensteine) · [8 Vorlagen](#8-vorlagen) · [9 Prüfungen](#9-automatische-prüfungen) · [10 Schutzregel und Einstellungen](#10-schutzregel-und-einstellungen) · [11 Beispiel](#11-ein-beispiel-von-anfang-bis-ende) · [12 Warum so](#12-warum-so-und-wo-die-grenzen-sind) · [13 Pflege](#13-pflege-dieser-seite)

## 1. Schaubild

![GitHub-Struktur zu meinem Entwicklungsvorgehen](bilder/github-struktur.png)

**So liest du das Schaubild:** Oben stehen dieselben 10 Schritte wie in „Mein Entwicklungsvorgehen“ ([Original](bilder/entwicklungsvorgehen.png)), in denselben Farben und an derselben Stelle. Darunter zeigt der Streifen „Projekt-Board“, welche Spalte zu welchem Schritt gehört. Ganz unten steht unter jedem Schritt, welche GitHub-Bausteine ihn tragen.

Die Farben ziehen sich durch alle Bausteine. Wer ein violettes Label sieht, weiß, dass ein Agent zuständig ist. Ein dunkelblaues heißt, dass ich gefragt bin.

| Farbe im Schaubild | Bedeutung | Wo sie in GitHub wieder auftaucht |
|---|---|---|
| Dunkelblau | Ich muss eingreifen | Label `status:braucht-freigabe`, Board-Spalte „1-3“ |
| Blau gestrichelt | Ich soll bei Bedarf eingreifen | Label `status:konflikt`, Vorlage „4 · Entscheidung“ |
| Violett | Ein KI-Agent arbeitet | Labels `rolle:*`, Board-Spalten „5“, „8“ und „10“ |
| Grau | GitHub arbeitet automatisch | Labels `typ:*`, Board-Spalten „4“ und „6-7“ |
| Grüner Rahmen, ✓ QK | Qualitätskontrolle | Labels `iso:*`, Checks `tests` und `quality-gate`, Schutzregel `main-schutz` |
| Rot gestrichelt | Rücksprung bei Mängeln | Label `status:nachbessern`, Vorlage „5 · Mangel“ |

## 2. Die 10 Schritte in GitHub

| Schritt im Schaubild | Wer | Board-Spalte | Vorlage, Label, Check | Datei oder Einstellung |
|---|---|---|---|---|
| **1** Idee & Kriterien festlegen | ich | 1-3 Idee & Freigabe | Vorlage „1 · Idee“, `typ:idee` | `docs/anforderungen/`, `docs/qualitaet/iso25010.md` |
| **2** Klickprototyp & Plan | PM, UX | 1-3 Idee & Freigabe | Vorlage „2 · Aufgabe“, startet mit `status:braucht-freigabe` | `docs/prototyp/`, `docs/anforderungen/` |
| **3** Freigabe | ich | von 1-3 nach 4 | Label `status:braucht-freigabe` entfernen | Board-Ansicht „Wartet auf mich“ |
| **4** Issue im Board | GitHub | 4 Bereit | `rolle:*`, `iso:*`, Meilenstein | Labels, Meilensteine |
| **5** Fach-Agent setzt um | Fach-Agent, Koordination | 5 In Arbeit | Vorlage „3 · Übergabe“ | `.github/agents/`, `AGENTS.md`, Branch `<rolle>/<nr>-<kurz>` |
| **!** Bei Konflikt entscheiden | ich, bei Bedarf | Karte bleibt stehen | Vorlage „4 · Entscheidung“, `status:konflikt` | `docs/entscheidungen/` |
| **6** Pull Request | GitHub | 6-7 PR & Prüfung | PR-Vorlage mit `Closes #<nr>` | `.github/pull_request_template.md` |
| **7** Automatische Prüfung ✓ QK | GitHub | 6-7 PR & Prüfung | Checks `tests` und `quality-gate` | `.github/workflows/`, Dependabot, CodeQL, Secret Scanning |
| **8** Agenten-Review ✓ QK | QA, SEC | 8 Agenten-Review | PR-Kommentar „✓ bestanden“ oder „✗ nachbessern“ | `docs/qa/`, `docs/sicherheit/` |
| **9** Review & Merge ✓ QK | Hauptthread, ich bei Bedarf | 9 Review & Merge | Checks grün und Reviews bestanden, „Squash and merge“ | Schutzregel `main-schutz` |
| **10** Doku & Logbuch | Fach-Agent, DOKU | 10 Fertig & dokumentiert | Board-Feld „Modell“ | `docs/logbuch.md` |
| ✗ nicht bestanden | Fach-Agent | zurück auf 5 | `status:nachbessern`, Vorlage „5 · Mangel“ | |
| ↻ nächstes Issue | Koordination | nächste Karte aus 4 | | |

**Schritt 10 im Detail:** Jeder Agent schreibt Modell und Learning in seinen Pull Request. Der DOKU-Agent führt die Einträge in `docs/logbuch.md` zusammen. So stören sich die Branches nicht gegenseitig.

**Abweichung vom Original-Schaubild:** Schritt 9 ist dort und in der Farbe unten „ich“. Ich habe am 26.12.2026 erlaubt, dass selbstständig gemergt wird; das macht der Hauptthread ([Entscheidung 0001](entscheidungen/0001-ein-branch-und-pr-je-issue.md)). Das Original nennt außerdem noch 9 Agenten und den Orchestrator. Heute sind es 10 Bereiche und der Koordinations-Agent ([Entscheidung 0005](entscheidungen/0005-koordination-und-cyber-security.md)).

### Integrationstests

Jeder Pull Request beschreibt, was im Zusammenspiel mit den anderen Teilen geprüft wurde. QA führt je Meilenstein ein Protokoll in `docs/qa/integrationstests/`.

## 3. Strukturkarte

Die Karte zeigt, wo die Bausteine liegen und wer sie benutzt. Die Farben sind dieselben wie im Schaubild. GitHub zeichnet die Karte direkt aus dem Text unten, Agenten können sie also selbst ändern.

```mermaid
flowchart LR
  classDef mensch fill:#1e3a8a,stroke:#1e3a8a,color:#ffffff
  classDef menschsoll fill:#ffffff,stroke:#1e3a8a,stroke-width:2px,stroke-dasharray:6 4,color:#1e3a8a
  classDef ki fill:#f1ecff,stroke:#7c3aed,color:#1e1b4b
  classDef gh fill:#f1f5f9,stroke:#64748b,color:#0f172a
  classDef ghqk fill:#f1f5f9,stroke:#16a34a,stroke-width:4px,color:#0f172a
  classDef kiqk fill:#f1ecff,stroke:#16a34a,stroke-width:4px,color:#1e1b4b
  classDef menschqk fill:#1e3a8a,stroke:#16a34a,stroke-width:4px,color:#ffffff
  classDef rot fill:#fef2f2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:6 4,color:#7f1d1d

  subgraph BOARD["📋 Projekt-Board"]
    direction TB
    B13["1-3 Idee & Freigabe"]:::mensch --> B4["4 Bereit"]:::gh --> B5["5 In Arbeit"]:::ki --> B67["6-7 PR & Prüfung"]:::ghqk --> B8["8 Agenten-Review"]:::kiqk --> B9["9 Review & Merge"]:::menschqk --> B10["10 Fertig & dokumentiert"]:::ki
  end

  subgraph VORLAGEN["📝 Issue-Vorlagen"]
    direction LR
    V1["1 · Idee<br/>Schritt 1"]:::mensch
    V2["2 · Aufgabe<br/>Schritt 4"]:::gh
    V3["3 · Übergabe<br/>Schritt 5"]:::ki
    V4["4 · Entscheidung<br/>Schritt !"]:::menschsoll
    V5["5 · Mangel<br/>Rücksprung"]:::rot
  end

  subgraph DATEIEN["📁 Dateien im Repository"]
    direction LR
    AM["AGENTS.md<br/>Regeln für alle Agenten"]:::ki
    AG[".github/agents/<br/>Koordination + 10 Agenten"]:::ki
    PRT["PR-Vorlage<br/>Schritte 6 bis 10"]:::gh
    WF[".github/workflows/<br/>tests + quality-gate"]:::ghqk
    ISO["docs/qualitaet/iso25010.md<br/>Q-Regeln"]:::ghqk
    LOG["docs/logbuch.md<br/>Schritt 10"]:::ki
  end

  subgraph EINST["⚙️ Einstellungen"]
    direction LR
    LB["30 Labels<br/>rolle · prio · iso · typ · status"]:::gh
    MS["Meilensteine<br/>M0 bis M4"]:::gh
    SEC["Dependabot, CodeQL,<br/>Secret Scanning"]:::ghqk
    RS["Schutzregel main-schutz<br/>Schritt 9"]:::menschqk
  end

  BOARD ~~~ VORLAGEN ~~~ DATEIEN ~~~ EINST
  linkStyle 0,1,2,3,4,5 stroke:#334155,stroke-width:2px

  style BOARD fill:#ffffff,stroke:#cbd5e1,color:#0f172a
  style VORLAGEN fill:#ffffff,stroke:#cbd5e1,color:#0f172a
  style DATEIEN fill:#ffffff,stroke:#cbd5e1,color:#0f172a
  style EINST fill:#ffffff,stroke:#cbd5e1,color:#0f172a
```

## 4. Dateien im Repository

```
wg-haushaltsplaner/
├── README.md                     Startseite: Projekt, Schaubild, Wegweiser
├── AGENTS.md                     Regeln für alle Agenten: Ablauf, Zuständigkeiten, Koordination
├── SECURITY.md                   So meldet man Sicherheitslücken vertraulich
├── LICENSE                       MIT-Lizenz
├── .gitignore                    Welche Dateien nie ins Repository gehören (Vorlage Node)
├── .github/
│   ├── agents/                   Koordinations-Agent und 10 Bereichs-Agenten (pm, ux, fe, be, api, qa, sec, ops, maint, doku)
│   ├── ISSUE_TEMPLATE/           5 Vorlagen (1-idee … 5-mangel) und config.yml
│   ├── pull_request_template.md  PR-Vorlage, gegliedert nach den Schritten 6 bis 10
│   ├── workflows/                tests.yml und quality-gate.yml (Schritt 7)
│   └── dependabot.yml            automatische Update-Pull-Requests
├── .vscode/
│   └── extensions.json           empfohlene VS-Code-Erweiterungen
└── docs/
    ├── README.md                 Wegweiser durch alle Dokumente
    ├── github-struktur.md        diese Seite
    ├── anforderungen/            Schritte 1–2 · PM
    ├── qualitaet/iso25010.md     Schritte 1 und 7–9 · PM und QA
    ├── prototyp/                 Schritt 2 · UX
    ├── design/                   Schritte 2 und 5 · UX
    ├── api/                      Schritt 5 · API
    ├── datenmodell/              Schritt 5 · BE
    ├── entscheidungen/           Schritt ! · PM schreibt, ich entscheide
    ├── qa/                       Schritt 8 · QA
    ├── sicherheit/               Schritt 8 · SEC
    ├── betrieb/                  nach Schritt 9 · OPS und MAINT
    ├── anleitung/                Schritt 10 · DOKU
    ├── kursdokumentation.md      Schritt 10 · DOKU
    ├── logbuch.md                Schritt 10 · DOKU
    └── bilder/                   Schaubilder als PNG und HTML-Quelle
```

**Warum `.github/`?** GitHub und Copilot suchen Vorlagen, Workflows und Agenten genau dort. **Warum `docs/` statt Wiki?** Dokumente im Repository ändern sich per Pull Request, werden also geprüft wie Code, und die Agenten können sie lesen. **Was noch entsteht:** `client/`, `server/` und `e2e/` kommen mit dem Grundgerüst (M0), Anleitung und Kursdokumentation am Ende (M4).

**Ein Kürzel überall:** Jede Rolle hat ein Kürzel, das an vier Stellen gleich ist: Agenten-Datei `.github/agents/fe.agent.md`, Label `rolle:fe`, Branch `fe/12-aufgabenliste`, Commit `fe: Aufgabenliste anzeigen (#12)`.

## 5. Projekt-Board

Das Board „WG-Haushaltsplaner · Entwicklung“ (Reiter **Projects**) ist das Schaubild zum Anfassen: Jede Spalte ist ein Schritt, jede Karte ein Issue.

| Spalte | Schritt | Farbe | Was hier passiert | Wer verschiebt die Karte |
|---|---|---|---|---|
| 1-3 Idee & Freigabe | 1–3 | blau | Ideen und neue Aufgaben warten auf meine Freigabe | automatisch beim Anlegen |
| 4 Bereit | 4 | grau | Freigegeben, mit Rolle, Meilenstein und ISO-Labels | ich (das ist die Freigabe) |
| 5 In Arbeit | 5 | violett | Ein Fach-Agent arbeitet, höchstens eine Karte pro Rolle | Koordination |
| 6-7 PR & Prüfung | 6–7 | grau | Pull Request offen, Tests und Quality-Gate laufen | automatisch, wenn ein PR das Issue verlinkt |
| 8 Agenten-Review | 8 | violett | QA und bei Bedarf SEC prüfen | Koordination |
| 9 Review & Merge | 9 | blau | Der Hauptthread merged, ich kann eingreifen | Koordination |
| 10 Fertig & dokumentiert | 10 | violett | Gemergt, Logbuch-Eintrag ist drin | automatisch beim Schließen |

**Felder:** `Status` (die Spalten oben) und `Modell` (Text: welches KI-Modell die Aufgabe umgesetzt hat, für die Kursdokumentation). Rolle und Qualitätsmerkmale stehen bewusst nur in den Labels, damit nichts doppelt gepflegt wird.

**Ansichten:**

| Ansicht | Art | Wofür |
|---|---|---|
| Ablauf | Board nach Status | Der tägliche Blick: Wo steht welche Aufgabe? |
| Wartet auf mich | Tabelle, Filter `label:"status:braucht-freigabe","status:konflikt"` | Alles, wo ich freigeben oder entscheiden muss |
| Übersicht | Tabelle, gruppiert nach Meilenstein | Fortschritt je Meilenstein und welches Modell gearbeitet hat |

**Automatiken** (im Board unter „Workflows“):

| Automatik | Wirkung |
|---|---|
| Auto-add to project | Jedes neue Issue im Repository kommt aufs Board |
| Item added to project | Neue Karten landen in „1-3 Idee & Freigabe“ |
| Pull request linked to issue | Karte springt auf „6-7 PR & Prüfung“ |
| Item closed | Karte springt auf „10 Fertig & dokumentiert“ |
| Item reopened | Karte springt zurück auf „5 In Arbeit“ |
| Auto-archive items | Erledigte Karten verschwinden nach 14 Tagen vom Board (bleiben aber erhalten) |

Bietet GitHub eine dieser Automatiken nicht an, verschiebt die Koordination die Karte. Was beim Setup abweichend eingerichtet wurde, steht im ersten Eintrag von `docs/logbuch.md`.

## 6. Labels

30 Labels in fünf Gruppen: 10 Rollen, 3 Prioritäten, 9 Qualitätsmerkmale, 5 Typen, 3 Status. Jede Gruppe hat eine Aufgabe.

**Rolle (violett, „KI-Agent arbeitet“):** Wer ist zuständig? Genau ein Label pro Issue.

| Label | Bedeutung |
|---|---|
| `rolle:pm` | Produkt & Projekt: Ideen in Stories, Aufgaben und Meilensteine übersetzen |
| `rolle:ux` | UI/UX-Design: Abläufe, Wireframes, Prototyp und Design-Tokens |
| `rolle:fe` | Frontend & Mobile: Bildschirme und Bedienung im Client |
| `rolle:be` | Backend & Datenbank: Logik und Daten im Server |
| `rolle:api` | API & Schnittstellen: Vertrag `openapi.yaml` und Routen |
| `rolle:qa` | Qualität & Tests: Tests, Berichte und Review jedes PR |
| `rolle:sec` | Cyber Security & Datenschutz: Bedrohungen, Login, Daten, Review bei Bedarf |
| `rolle:ops` | DevOps & Release: Prüfungen, Build, Deployment, App-Store |
| `rolle:maint` | Wartung & Monitoring: Updates, Backups, Logging |
| `rolle:doku` | Dokumentation: Logbuch, Anleitung, Kursdoku (Schritt 10) |

**Priorität:** Wie wichtig ist die Aufgabe? Genau ein Label pro Aufgaben-Issue.

| Label | Farbe | Bedeutung |
|---|---|---|
| `prio:muss` | rot | Ohne das ist die App nicht fertig |
| `prio:soll` | orange | Wichtig, die App läuft aber auch ohne |
| `prio:kann` | türkis | Schöner Zusatz, wenn Zeit bleibt |

Jedes Aufgaben-Issue nennt außerdem seine Abhängigkeiten („Braucht zuerst“, „Wird gebraucht von“), Abnahmekriterien, Soll-Kriterien, den Integrationstest und seinen Branch.

**Qualität (grün, „QK“):** Welche Merkmale nach ISO 25010 sind betroffen? Mehrere möglich.

| Label | Merkmal | Q-Regeln |
|---|---|---|
| `iso:funktional` | Funktionale Eignung | Q-FE |
| `iso:performance` | Leistungseffizienz | Q-LE |
| `iso:kompatibilitaet` | Kompatibilität | Q-KO |
| `iso:interaktion` | Interaktionsfähigkeit | Q-IA |
| `iso:zuverlaessigkeit` | Zuverlässigkeit | Q-ZU |
| `iso:security` | Security | Q-SE |
| `iso:wartbarkeit` | Wartbarkeit | Q-WA |
| `iso:flexibilitaet` | Flexibilität | Q-FL |
| `iso:safety` | Safety | Q-SA |

**Typ (grau, „GitHub“):** Welche Art Issue? Wird von der Vorlage automatisch gesetzt.

| Label | Bedeutung |
|---|---|
| `typ:idee` | Schritt 1: Idee oder Feature mit Kriterien |
| `typ:aufgabe` | Schritt 4: Aufgabe für genau einen Fach-Agenten |
| `typ:uebergabe` | Schritt 5: Übergabe an eine andere Rolle |
| `typ:entscheidung` | Schritt !: Konflikt, ich entscheide |
| `typ:mangel` | Rücksprung: Fehler oder nicht erfüllte Q-Regel |

**Status (Farbe je nach Bedeutung):** Wer ist gerade gefragt?

| Label | Farbe | Bedeutung |
|---|---|---|
| `status:braucht-freigabe` | dunkelblau | Ich muss freigeben (Schritt 3) |
| `status:konflikt` | hellblau | Agenten widersprechen sich, ich entscheide bei Bedarf (Schritt !) |
| `status:nachbessern` | rot | Prüfung nicht bestanden, zurück zu Schritt 5 |

Die GitHub-Standard-Labels (`bug`, `enhancement` …) gibt es nicht mehr. Sie wurden beim Setup in die Rollen-Labels umbenannt, damit es keine doppelten Bedeutungen gibt.

## 7. Meilensteine

| Meilenstein | Inhalt |
|---|---|
| M0 · Setup & Grundgerüst | Repository, Agenten, Prüfungen und lauffähiges Grundgerüst. Der Ablauf wird einmal komplett durchlaufen. |
| M1 · Haushaltsplan & Tausch | F1 persönlicher Haushaltsplan, F2 Aufgaben tauschen |
| M2 · Duell | F3 Duell-Minispiel |
| M3 · Kosten & Einkauf | F4 Kosten-Monitoring, F5 Kostenaufteilung, F6 Einkaufsliste |
| M4 · Anwesenheit & Release | F7 Anwesenheitsplan, App-Store-Version, Abschlussbericht |

Die Termine trage ich passend zu den Kursterminen ein. Am Ende jedes Meilensteins schreibt QA einen Qualitätsbericht.

## 8. Vorlagen

**Issue-Vorlagen** (Reiter **Issues** → **New issue**). Leere Issues sind abgeschaltet, damit jedes Issue zu einem Schritt passt.

| Vorlage | Schritt | Setzt automatisch | Wer nutzt sie |
|---|---|---|---|
| 1 · Idee | 1 | `typ:idee`, `rolle:pm` | ich |
| 2 · Aufgabe | 4 | `typ:aufgabe`, `status:braucht-freigabe` | PM-Agent |
| 3 · Übergabe | 5 | `typ:uebergabe` | jeder Fach-Agent |
| 4 · Entscheidung | ! | `typ:entscheidung`, `status:konflikt` | Orchestrator, PM |
| 5 · Mangel | Rücksprung | `typ:mangel`, `status:nachbessern` | QA, SEC, ich |

**PR-Vorlage:** Jeder Pull Request ist nach den Schritten gegliedert: worum es geht (`Closes #<nr>`), was geändert wurde, betroffene Q-Regeln, Integrationstest, Schritt 7 (Checks), Schritt 8 (Reviews), Schritt 10 (Modell, Learning) und zuletzt Schritt 9, der Merge. So sehe ich auf einen Blick, ob alles für den Merge bereit ist.

## 9. Automatische Prüfungen

| Prüfung | Was sie macht | Wann | Wer pflegt sie |
|---|---|---|---|
| `tests` | Lint, Typprüfung und Tests. Bis zum Grundgerüst grün mit Hinweis „noch kein Code“. | jeder PR und jeder Merge | OPS |
| `quality-gate` | Q-Regeln, die sich automatisieren lassen, und Pflichtangaben im PR: `Closes #<nr>`, Modell, Learning | jeder PR und jeder Merge | OPS |
| Dependabot alerts und security updates | Warnt vor bekannten Lücken in verwendeten Paketen und schlägt Updates vor | laufend | MAINT, SEC |
| Dependabot version updates | Öffnet wöchentlich Update-PRs, die durch Schritt 7 bis 9 laufen | wöchentlich | MAINT |
| CodeQL | Sucht im Code nach typischen Sicherheitsfehlern (Q-SE-2) | jeder PR und wöchentlich | SEC |
| Secret Scanning mit Push Protection | Blockiert, wenn versehentlich ein Passwort oder Schlüssel hochgeladen wird | jeder Push | SEC |
| Private vulnerability reporting | Andere können Lücken vertraulich melden (siehe `SECURITY.md`) | bei Bedarf | SEC |

Welche Q-Regeln schon automatisch geprüft werden, steht in `docs/qualitaet/iso25010.md` unter „Ausbaustand“.

## 10. Schutzregel und Einstellungen

**Schutzregel `main-schutz`** (Settings → Rules → Rulesets). Sie sorgt dafür, dass Schritt 7 bis 9 nicht übersprungen werden können, auch nicht aus Versehen.

| Regel | Warum |
|---|---|
| Änderungen an `main` nur per Pull Request | Jede Änderung läuft durch den Ablauf |
| Checks `tests` und `quality-gate` müssen grün sein | Schritt 7 ist Pflicht |
| Offene Kommentare müssen erledigt sein | Hinweise aus Schritt 8 gehen nicht verloren |
| Nur „Squash and merge“, lineare Historie | Ein Eintrag pro Aufgabe, die Geschichte bleibt lesbar |
| `main` nicht löschbar, kein Überschreiben (force push) | Nichts geht unbemerkt verloren |
| Erforderliche Freigaben: 0 | GitHub lässt niemanden den eigenen PR freigeben. Gemergt wird nach grünen Checks und bestandenem Review durch den Hauptthread. |

**Weitere Einstellungen:**

| Einstellung | Wert | Warum |
|---|---|---|
| Sichtbarkeit | öffentlich empfohlen | Bei öffentlichen Repositories sind CodeQL und Secret Scanning kostenlos, bei privaten fallen sie weg |
| Issues, Projects | an | Herzstück des Ablaufs |
| Wiki, Discussions | aus | Ein Ort für Doku (`docs/`) und einer für Aufgaben (Issues) reicht |
| Merge-Arten | nur Squash | siehe Schutzregel |
| Branches nach dem Merge löschen | an | Das Repository bleibt aufgeräumt |
| Rechte der Workflows | nur lesen | Automatische Abläufe dürfen standardmäßig nichts verändern |

## 11. Ein Beispiel von Anfang bis Ende

1. **Schritt 1:** Ich lege mit der Vorlage „1 · Idee“ das Issue „[Idee] Persönlicher Haushaltsplan“ an und kreuze Interaktionsfähigkeit an. Die Karte erscheint in „1-3 Idee & Freigabe“.
2. **Schritt 2:** Der PM-Agent schreibt die Stories und legt unter anderem #12 „[Aufgabe] Aufgabenliste anzeigen“ an, mit `rolle:fe`, `prio:muss`, `iso:interaktion`, Meilenstein M1 und `status:braucht-freigabe`.
3. **Schritt 3:** In der Ansicht „Wartet auf mich“ sehe ich #12, lese die Kriterien, entferne das Label und ziehe die Karte nach „4 Bereit“.
4. **Schritte 4–5:** Die Koordination nimmt #12, prüft, dass kein anderer PR dieselben Dateien ändert, und gibt den Auftrag an den Agenten `fe`. Der arbeitet im Branch `fe/12-aufgabenliste`. Die Karte steht in „5 In Arbeit“.
5. **Schritt 6:** Der Agent öffnet einen Pull Request mit `Closes #12`, Modell und Learning. Die Karte springt auf „6-7 PR & Prüfung“.
6. **Schritt 7:** `tests` und `quality-gate` laufen. Ist etwas rot, bessert der Agent nach.
7. **Schritt 8:** Die Koordination gibt den Review-Auftrag an `qa`. QA schreibt „✓ bestanden“ in den PR. Wäre es „✗ nachbessern“, ginge die Karte mit `status:nachbessern` zurück auf 5.
8. **Schritt 9:** Die Koordination schiebt die Karte auf „9 Review & Merge“, und der Hauptthread merged, weil Checks und Review bestanden sind. Hätte ich etwas kommentiert, würde er warten.
9. **Schritt 10:** Das Issue schließt sich, die Karte springt auf „10 Fertig & dokumentiert“, DOKU übernimmt das Learning nach `docs/logbuch.md`. Die Koordination nimmt das nächste Issue.

## 12. Warum so, und wo die Grenzen sind

**Was die Struktur leistet:**

- **Board gleich Schaubild.** Die Spalten heißen wie die Schritte und tragen ihre Nummern. Was im Schaubild steht, sieht man im Board wieder.
- **Ein Farbcode für alles.** Labels, Spalten und Schaubild nutzen dieselben Farben für Mensch, KI, GitHub und QK.
- **Freigaben sind sichtbar und filterbar.** Eine Ansicht zeigt alles, wo ich gefragt bin.
- **Qualität hängt nicht am Gedächtnis.** Die Schutzregel macht Schritt 7 zur Pflicht, die PR-Vorlage erinnert an Integrationstest und Schritt 8 bis 10.
- **Koordination ohne Absprachen im Chat.** Zuständigkeiten, Übergaben und Konflikte sind Issues und damit nachvollziehbar.

**Wo die Grenzen liegen:**

- **Ich arbeite allein.** GitHub erlaubt keine Freigabe des eigenen Pull Requests. Deshalb verlangt die Schutzregel 0 Freigaben. Weil ich das Mergen erlaubt habe, sichern nur Checks und Agenten-Reviews den Merge ab.
- **Agenten arbeiten unter meinem Konto.** GitHub zeigt mich als Autor. Welche Rolle gearbeitet hat, steht deshalb im Label, im Branch-Namen und in der PR-Vorlage.
- **Das Modell ist nicht immer wählbar.** Copilot Student wählt das Modell teilweise selbst. Deshalb nennt jeder PR das Modell, und das Board hat ein Feld dafür.
- **Nicht jede Kartenbewegung ist automatisch.** Die Schritte 4 → 5, 7 → 8 und 8 → 9 verschiebt die Koordination. Klappt das nicht, ziehe ich die Karte selbst.
- **Das Quality-Gate wächst erst mit dem Code.** Zu Beginn prüft es Pflichtangaben und Q-SE-1. Die übrigen automatischen Prüfungen kommen in M0.
- **30 Labels wirken viel.** Jede Gruppe hat aber nur eine Aufgabe, und die Vorlagen setzen die meisten automatisch.

## 13. Pflege dieser Seite

Diese Seite gehört dem PM-Agenten. Ändert sich der Ablauf oder die Struktur, werden im selben Pull Request angepasst: diese Seite, `AGENTS.md`, die Schaubilder in `docs/bilder/` (über ihre HTML-Quelle) und bei Bedarf die Vorlagen. So passen Schaubild, Doku und GitHub immer zusammen.
