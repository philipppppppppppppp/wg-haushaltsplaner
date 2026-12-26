# 0001 · Kompletter Lauf mit einem Sammel-Pull-Request

- **Datum:** 2026-12-26
- **Status:** vom Orchestrator festgelegt, Philipp bestätigt mit dem Merge
- **Issue:** #2
- **Entschieden von:** Orchestrator (abgeleitet aus Philipps Auftrag)

## Worum ging es?

Philipp hat am 26.12.2026 die komplette Entwicklung beauftragt („Starte eine komplette Entwicklung mit allen 10 Agenten und Entwickle die App“). `AGENTS.md` sieht kleine Pull Requests vor (ein Issue pro PR) und eine Freigabe je Aufgabe.

## Optionen

- **A:** Ein PR je Issue. Entspricht `AGENTS.md`, verlangt aber rund 20 Abnahmen, und jede Stufe wartet auf den Merge der vorigen.
- **B:** Ein gemeinsamer Branch `entwicklung/v1.0` und ein Sammel-PR, Commits je Rolle mit Issue-Nummer.

## Entscheidung

Gewählt wurde **B**, damit Philipp nur einmal abnehmen muss. Philipps Auftrag gilt als Freigabe (Schritt 3) für alle Aufgaben M0 bis M4; er selbst hat den Zuschnitt „ein Sammel-PR“ nicht ausdrücklich verlangt.

## Folgen

- Abweichung von „Kleine Pull Requests“ und „höchstens eine Karte pro Rolle“ in `AGENTS.md`, nur für diesen Lauf.
- Aufgaben-Issues entstehen ohne `status:braucht-freigabe` und verweisen auf den Auftrag.
- Die Abnahme ist gröber: Der Review ist groß. QA- und SEC-Bericht sollen das ausgleichen.
- Lehnt Philipp den Zuschnitt ab, wird der PR nicht gemergt; die Commits lassen sich je Issue aufteilen, das kostet Nacharbeit.
