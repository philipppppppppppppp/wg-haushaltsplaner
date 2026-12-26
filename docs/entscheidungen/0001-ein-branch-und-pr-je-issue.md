# 0001 · Ein Branch und ein Pull Request je Issue, Merge durch den Koordinator

- **Datum:** 2026-12-26
- **Status:** entschieden
- **Issue:** #2
- **Entschieden von:** Philipp

## Worum ging es?

Philipp hat am 26.12.2026 die komplette Entwicklung mit 10 Agenten beauftragt. Zu klären war, wie die Arbeit nach GitHub kommt und wer sie übernimmt.

## Optionen

- **A:** Ein Sammel-Pull-Request für alles, mit dem Orchestrator als zehntem Agenten. Das war der erste Plan des Koordinators: nur eine Abnahme, aber ein sehr großer, schwer prüfbarer Pull Request.
- **B:** Ein Branch und ein Pull Request je Issue, 9 Fach-Agenten plus ein DOKU-Agent, Merge durch den Koordinator.

## Entscheidung

Gewählt wurde **B**. Philipp hat den ersten Plan korrigiert: „Gut dann starte die Entwicklung mit den 10 Agenten (also 9 für jeden Bereich und Agent 10 soll die Doku machen). Unterteile die notwendigen Schritte in Issues und Kategorsiere diese in Muss, Soll und Kann. […] Nachdem du alle Issues erstellt hast beginne dieses step by step abzuarbeiten und die Sachen gleich in die branches zu unterteilen. Du darfst alles selbständig mergen. Denk dran immer Integrationstest zu machen und dieses zu dokumentieren“

## Folgen

- Jedes Issue bekommt Priorität, Abhängigkeiten, Abnahme- und Soll-Kriterien und einen eigenen Branch `<rolle>/<nr>-<kurz>`.
- Der Koordinator startet die Agenten, legt die Pull Requests an und merged, wenn die Checks grün sind und QA (bei Bedarf auch SEC) „✓ bestanden“ geschrieben hat. Er schreibt keinen Code.
- Philipps Auftrag ist die Freigabe (Schritt 3) für alle Aufgaben M0 bis M4. Er kann jederzeit eingreifen.
- Die Abnahme in Schritt 9 macht damit nicht mehr Philipp selbst. Das Schaubild „Mein Entwicklungsvorgehen“ bleibt unverändert, die Abweichung steht hier und in `AGENTS.md`.
- Integrationstests sind Pflicht und werden in `docs/qa/integrationstests/` protokolliert.
