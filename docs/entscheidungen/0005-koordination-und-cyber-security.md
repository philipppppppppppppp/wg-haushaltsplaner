# 0005 · Koordinations-Agent, Cyber Security und ein Subagent je Bereich

- **Datum:** 2026-12-29
- **Status:** entschieden
- **Issue:** #101
- **Entschieden von:** Philipp

## Worum ging es?

Wie die Agenten zusammenarbeiten. Philipps Vorgabe im Wortlaut: „Wichtig ist das du einen Agenten für die Projekt Koordination unter den Entwicklungsbereichen einsetzt und einen für die Cyber Security. Außerdem einen Subagenten für jeden Entwicklungsbereich.“

## Optionen

Die Vorgabe steht fest. Offen war nur, wer die Subagenten startet.

- **A:** Der Koordinations-Agent läuft als Subagent und startet die Bereichs-Agenten selbst. Am 29.12.2026 in Claude Code ausprobiert: Er hatte kein Werkzeug dafür (auch die Werkzeugsuche fand keines) und brach ab, ohne die Arbeit selbst zu machen. Kein Code, keine Commits.
- **B:** Der Koordinations-Agent plant und nimmt ab, der Hauptthread startet die Agenten nach seinen Aufträgen.

## Entscheidung

Es gibt einen Koordinations-Agenten (`orchestrator`), SEC fest für Cyber Security und je Entwicklungsbereich genau einen Subagenten. Für den Start gilt in Claude Code B, weil A dort nicht geht.

- **Koordination:** plant, schreibt die Aufträge, prüft Abhängigkeiten und Überschneidungen, nimmt Ergebnisse ab, führt den Stand. Kein Code.
- **Hauptthread:** startet die Agenten, spricht mit Philipp, lädt hoch, merged.
- **SEC:** prüft jede Änderung an Server, Anmeldung, Berechtigungen, persönlichen Daten, Daten auf dem Gerät (localStorage, Zwischenspeicher) und Abhängigkeiten.

In VS Code mit GitHub Copilot kann `orchestrator` die Agenten laut seiner Datei (`agents:`) selbst aufrufen. Das ist nicht getestet.

## Folgen

- `AGENTS.md`, `.github/agents/` (`orchestrator`, `sec`, `maint`), PR-Vorlage, `docs/github-struktur.md` und die Quelle des GitHub-Schaubilds sind angepasst.
- Die Merge-Regel aus [0001](0001-ein-branch-und-pr-je-issue.md) bleibt. Wo bisher „Koordinator“ mergte, steht jetzt „Hauptthread“.
- Die drei offenen CodeQL-Meldungen entscheidet weiterhin Philipp.
