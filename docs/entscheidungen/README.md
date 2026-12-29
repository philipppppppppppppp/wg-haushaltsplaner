# Entscheidungen

**Schritt „Bei Konflikt entscheiden“ (!) im Schaubild · Verantwortlich: PM-Agent schreibt, Philipp entscheidet**

Wenn sich Agenten widersprechen oder ein Vertrag geändert werden soll, legt der Orchestrator ein Issue „4 · Entscheidung“ an. Sobald Philipp entschieden hat, hält der PM-Agent das Ergebnis hier fest. So lässt sich später nachvollziehen, *warum* etwas so gebaut wurde. In der Fachsprache heißen solche Einträge „Architecture Decision Records“ (ADR).

- **Dateiname:** `NNNN-kurzer-titel.md`, fortlaufend nummeriert, zum Beispiel `0001-betraege-in-cent.md`.
- **Vorlage:** [0000-vorlage.md](0000-vorlage.md)
- **Regel:** Eine Entscheidung wird nie gelöscht. Wird sie später geändert, entsteht eine neue Datei, die auf die alte verweist.

## Bisherige Entscheidungen

| Nr. | Entscheidung |
|---|---|
| [0001](0001-ein-branch-und-pr-je-issue.md) | Ein Branch und Pull Request je Issue |
| [0002](0002-technische-grundlagen.md) | Technische Grundlagen |
| [0003](0003-erscheinungsbild-zuhause.md) | Erscheinungsbild „Zuhause“ |
| [0004](0004-minispiele-im-duell.md) | Minispiele im Duell: Punkte mit gleicher Startlage, Server spielt nach |
| [0005](0005-koordination-und-cyber-security.md) | Koordinations-Agent, Cyber Security und ein Subagent je Bereich |
