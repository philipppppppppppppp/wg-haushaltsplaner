# Logbuch: Was lief gut, wo musste eingegriffen werden?

**Schritt 10 im Schaubild · Alle Agenten schreiben, Philipp liest**

Jeder Pull Request ergänzt hier einen Eintrag, der neueste steht oben. Das Logbuch ist das Rohmaterial für die Kursdokumentation: welches Modell gearbeitet hat, was funktioniert hat und wo ein Mensch eingreifen musste.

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

### 2026-12-19 · Setup des Repositorys
- Rolle und Modell: Claude in Chrome nach der Setup-Anleitung, Modell: Claude Opus 5.5 (Abweichung von der Kursvorgabe „kein Opus“, von Philipp vor dem Start bewusst so entschieden)
- Ergebnis: Repository, Labels, Meilensteine, Board, Vorlagen, Prüfungen und Schutzregel angelegt.
- Lief gut: Alle 38 Dateien kamen unverändert an (Zeichen für Zeichen mit der Anleitung verglichen), die Checks tests und quality-gate waren beim ersten Lauf grün, und die Issues landeten über die Board-Automatiken sofort in der richtigen Spalte.
- Eingriff nötig (was, warum, wie gelöst): Philipp musste dreimal eingreifen. Er entschied, trotz der Modellvorgabe mit Opus weiterzumachen, wählte „öffentlich“ als Sichtbarkeit und lud die vier Schaubilder hoch, weil Claude keinen Zugriff auf seine lokalen Ordner hat. Die Abnahme des Abschlussberichts steht beim Schreiben dieses Eintrags noch aus. Abweichungen von der Anleitung: GitHub legte 10 statt 9 Standard-Labels an, das zusätzliche Label „accessibility“ wurde zu iso:interaktion umbenannt statt gelöscht. Der Copilot-Plan ist Copilot Free, und eine Repository-Liste für den Cloud-Agenten gibt es nicht mehr („Copilot in the cloud“ ist an). Auto-archive ergänzte den Filter selbst um is:issue,pr.
- Learning: Die GitHub-Oberfläche ändert sich schneller als jede Anleitung. Deshalb lohnt es sich, am Ende das Ergebnis zu prüfen (Dateiinhalt, Labels, Spalten) statt nur die Klickschritte abzuhaken.
