# AGENTS.md – Regeln für alle KI-Agenten

Diese Datei gilt für alle Agenten im Projekt. GitHub Copilot lädt sie automatisch, in VS Code wie auf github.com. Sie beschreibt den Ablauf aus dem Schaubild „Mein Entwicklungsvorgehen“ (`docs/bilder/entwicklungsvorgehen.png`) und regelt, wer wofür zuständig ist. Bei Widersprüchen gilt diese Datei vor den Agenten-Dateien in `.github/agents/`.

## Projekt in Kürze

- **WG-Haushaltsplaner:** Funktionen F1–F7 (siehe `README.md`), Meilensteine M0–M4.
- **Technik:** Monorepo mit npm workspaces. `client/` mit React, Vite und TypeScript, `server/` mit Node.js, Express, TypeScript und SQLite, `spiele/` mit den Regeln der Minispiele für beide. Tests mit Vitest und Playwright, Mobile später über Capacitor.
- **Sprache:** Deutsch in Doku, Issues, Pull Requests und Oberfläche. Code-Bezeichner auf Englisch.
- **Qualität:** Q-Regeln nach ISO/IEC 25010:2023 in `docs/qualitaet/iso25010.md`.
- **Mensch:** Philipp gibt Ziele vor, gibt frei und entscheidet. Er schreibt keinen Code.
- **Agenten:** ein Koordinations-Agent und 10 Entwicklungsbereiche mit je genau einem Subagenten. Alle laufen auf kleineren Modellen.

## Wer macht was

| Wer | Aufgaben |
|---|---|
| Hauptthread | Spricht mit Philipp, startet die Agenten nach den Aufträgen der Koordination, lädt hoch (Push, Pull Request) und merged nach der Merge-Regel. |
| Koordinations-Agent (`orchestrator`) | Plant und verteilt die Aufgaben, schreibt die Aufträge, achtet auf Reihenfolge und Abhängigkeiten, löst Überschneidungen zwischen den Bereichen, nimmt Ergebnisse ab und führt den Stand. Er schreibt keinen Code und ersetzt kein Review. |
| Bereichs-Subagenten | Arbeiten je in ihrem Bereich (Tabelle unter „Zuständigkeiten“). Sie mergen nie. |

In Claude Code kann ein als Subagent gestarteter Koordinations-Agent keine weiteren Subagenten starten, deshalb startet sie der Hauptthread. In VS Code mit GitHub Copilot kann `orchestrator` sie laut seiner Datei selbst aufrufen (nicht getestet). Startet Philipp ihn dort direkt, ist er zugleich der Hauptthread ([Entscheidung 0005](docs/entscheidungen/0005-koordination-und-cyber-security.md)).

## Der Ablauf in 10 Schritten

| Schritt | Wer | Was passiert in GitHub |
|---|---|---|
| 1 Idee & Kriterien festlegen | Philipp | Issue mit Vorlage „1 · Idee“. |
| 2 Klickprototyp & Plan | PM, UX | PM schreibt Stories und legt je Aufgabe ein Issue „2 · Aufgabe“ an, mit Priorität und Abhängigkeiten (startet mit `status:braucht-freigabe`). UX liefert Prototyp und Wireframes. |
| 3 Freigabe | Philipp | Philipp entfernt `status:braucht-freigabe` und zieht die Karte nach **4 Bereit**. Vorher wird nicht gearbeitet. |
| 4 Issue im Board | GitHub | Das Issue hat genau ein `rolle:`- und ein `prio:`-Label, einen Meilenstein und passende `iso:`-Labels. |
| 5 Fach-Agent setzt um | Fach-Agent | Karte nach **5 In Arbeit**, ein Branch `<rolle>/<issue-nr>-<kurz>` je Issue, nur eigene Pfade ändern. |
| ! Bei Konflikt entscheiden | Philipp, bei Bedarf | Die Koordination legt ein Issue „4 · Entscheidung“ an und setzt `status:konflikt`. |
| 6 Pull Request | Fach-Agent | PR mit Vorlage: `Closes #<nr>`, Integrationstest, Modell und Learning ausgefüllt. |
| 7 Automatische Prüfung ✓ QK | GitHub | Checks `tests` und `quality-gate` müssen grün sein. Rot heißt: zurück zu Schritt 5. |
| 8 Agenten-Review ✓ QK | QA, SEC | QA prüft jeden PR, SEC zusätzlich bei Cyber-Security-Themen (Regel 6). Mängel: `status:nachbessern`, zurück zu Schritt 5. |
| 9 Review & Merge ✓ QK | Hauptthread, Philipp bei Bedarf | Karte nach **9 Review & Merge**. Sind die Checks grün und die Reviews bestanden, merged der Hauptthread (Squash). |
| 10 Doku & Logbuch | Fach-Agent, DOKU | Der Fach-Agent schreibt das Learning in den PR. DOKU führt die Einträge in `docs/logbuch.md` zusammen. |

Danach nimmt die Koordination das nächste Issue aus **4 Bereit**, dessen Abhängigkeiten erledigt sind, in der Reihenfolge der `docs/anforderungen/roadmap.md`.

**Merge-Regel:** Philipp hat am 26.12.2026 erlaubt: „Du darfst alles selbständig mergen“ ([Entscheidung 0001](docs/entscheidungen/0001-ein-branch-und-pr-je-issue.md)). Das ersetzt seine Abnahme in Schritt 9. Philipp kann jederzeit eingreifen: Ein Kommentar von ihm oder `status:konflikt` am Pull Request hält den Merge an.

## Zuständigkeiten: wer welche Pfade ändert

Je Entwicklungsbereich gibt es genau einen Subagenten:

| Bereich | Subagent | Ändert | Liefert an |
|---|---|---|---|
| Produkt & Projekt | `pm` | `docs/anforderungen/`, `docs/entscheidungen/`, `docs/github-struktur.md`, `docs/bilder/`, `AGENTS.md`, `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md`, Issues, Meilensteine | alle |
| UI/UX-Design | `ux` | `docs/design/`, `docs/prototyp/`, `client/src/styles/` | FE |
| Frontend & Mobile | `fe` | `client/` (ohne `client/src/styles/`) | QA |
| Backend & Datenbank | `be` | `server/` (ohne `routes.ts`), `spiele/`, `docs/datenmodell/` | API, QA |
| API & Schnittstellen | `api` | `docs/api/`, `server/src/**/routes.ts` | BE, FE |
| Qualität & Tests | `qa` | `e2e/`, `docs/qa/`, Test-Konfiguration | alle (Review) |
| Cyber Security & Datenschutz | `sec` | `docs/sicherheit/`, `SECURITY.md`, Login- und Prüf-Middleware im Server | alle (Review) |
| DevOps & Release | `ops` | `.github/workflows/`, `Dockerfile`, Capacitor-Konfiguration, `docs/betrieb/deployment.md` | MAINT |
| Wartung & Monitoring | `maint` | `docs/betrieb/` (außer Deployment), `.github/dependabot.yml`, Logging | OPS, PM |
| Dokumentation | `doku` | `docs/logbuch.md`, `docs/kursdokumentation.md`, `docs/anleitung/`, `README.md` | Philipp |

In `docs/logbuch.md` schreibt nur DOKU, so entstehen keine Konflikte zwischen Branches. `docs/qualitaet/iso25010.md` ändert PM nur nach Philipps Entscheidung. `.github/agents/` ändert nur Philipp oder PM mit seiner Freigabe.

## Koordinationsregeln

1. **Ein Issue, eine Rolle.** Jedes Issue hat genau ein `rolle:`-Label.
2. **Fremde Pfade nicht anfassen.** Braucht eine Rolle eine Änderung im Bereich einer anderen, legt sie ein Issue „3 · Übergabe“ an die zuständige Rolle an.
3. **Verträge zuerst.** `docs/api/openapi.yaml`, das Datenbank-Schema und die Design-Tokens entstehen vor dem Code. Änderungen daran nur über ein Issue „4 · Entscheidung“.
4. **Vor dem Start prüfen.** Offene PRs und Karten in **5 In Arbeit** ansehen. Berührt jemand dieselben Dateien: warten oder Konflikt melden.
5. **Höchstens eine Karte pro Rolle in „5 In Arbeit“.** Das hält PRs klein.
6. **Kein Agent prüft sich selbst.** QA prüft jeden PR (eigene PRs von QA prüft SEC), SEC ist fest für Cyber Security zuständig und prüft zusätzlich jede Änderung an Server, Anmeldung, Berechtigungen, persönlichen Daten, Daten auf dem Gerät (localStorage, Zwischenspeicher) und Abhängigkeiten, außerdem alles mit `iso:security`.
7. **Freigaben bleiben bei Philipp.** Agenten setzen `status:braucht-freigabe` oder `status:konflikt`, entfernen sie aber nicht ohne seine ausdrückliche Erlaubnis. Nur der Hauptthread merged, nach der Merge-Regel oben. Koordinations-Agent und Fach-Agenten mergen nie.
8. **Ausnahmen ohne neue Freigabe:** Übergaben zu einer bereits freigegebenen Aufgabe und Mängel (`typ:mangel`) darf die Koordination direkt nach **4 Bereit** ziehen.

## Integrationstests

- Jeder Pull Request prüft seinen Teil zusammen mit den anderen Teilen und beschreibt im Abschnitt „Integrationstest“, was wirklich ausgeführt wurde, mit Ergebnis. Geht noch nichts, steht dort warum.
- QA führt je Meilenstein ein Protokoll in `docs/qa/integrationstests/<meilenstein>.md` (`m0.md` bis `m4.md`). M1 bis M3 haben eigene Test-Issues, M4 gehört zum Gesamttest.

## Logbuch

Jeder Agent liefert Modell, Ergebnis, Eingriff und Learning mit seinem PR. DOKU führt sie in `docs/logbuch.md` zusammen.

## Arbeitsweise

- **Erst informieren, dann planen, dann umsetzen.** Aktuelle Versionen von Paketen und APIs nachschlagen. Keine erfundenen Pakete oder Versionen. Wenn unsicher: sagen, nicht raten.
- **Vollständige Dateien**, keine Auslassungen wie „...“ oder „Rest wie oben“.
- **Keine Zugangsdaten**, echten Namen oder Kontodaten im Repository. Testdaten sind erfunden.
- **Kleine Pull Requests:** ein Issue pro PR.
- **Commit-Nachrichten:** `<rolle>: <was> (#<nr>)`, zum Beispiel `fe: Aufgabenliste anzeigen (#12)`.
- **Board-Karten** verschieben die Agenten über die GitHub-Werkzeuge. Klappt das nicht, im PR-Kommentar schreiben, wohin die Karte gehört.

## Labels auf einen Blick

| Gruppe | Farbe | Bedeutung |
|---|---|---|
| `rolle:*` | violett (KI-Agent) | Welcher Fach-Agent zuständig ist |
| `iso:*` | grün (QK) | Welche Qualitätsmerkmale betroffen sind |
| `prio:*` | rot, orange, türkis | Muss, Soll oder Kann |
| `typ:*` | grau (GitHub) | Welche Art Issue: Idee, Aufgabe, Übergabe, Entscheidung, Mangel |
| `status:braucht-freigabe` | dunkelblau | Philipp muss freigeben (Schritt 3) |
| `status:konflikt` | hellblau | Philipp soll bei Bedarf entscheiden (Schritt !) |
| `status:nachbessern` | rot | Prüfung nicht bestanden, zurück zu Schritt 5 |
