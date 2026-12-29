<!--
Schritt 6 im Schaubild: Ein Fach-Agent reicht seine Änderung zur Prüfung ein.
Bitte jeden Abschnitt ausfüllen. Das Quality-Gate prüft automatisch, ob "Closes #…", "Modell" und "Learning" ausgefüllt sind.
-->

## Worum geht es?

Closes #

- **Rolle:** <!-- z. B. rolle:fe -->
- **Kurz:** <!-- 1 bis 3 Sätze: Was ändert sich für Mitbewohner oder Entwickler? -->

## Was wurde geändert?

- 

## Betroffene Q-Regeln (ISO 25010)

<!-- Nur abhaken, was ein Test oder Check belegt. Die Regeln stehen in docs/qualitaet/iso25010.md. -->
- [ ] Q-… , Nachweis: …

## Integrationstest

<!-- Was wurde zusammen mit den anderen Teilen wirklich ausgeführt, mit welchem Ergebnis? Geht noch nichts: warum? -->
- 

## Schritt 7 · Automatische Prüfung ✓ QK

Läuft von selbst: Die Checks `tests` und `quality-gate` erscheinen unten im Pull Request. Rot heißt: Der Agent bessert nach (zurück zu Schritt 5).

## Schritt 8 · Agenten-Review ✓ QK

- [ ] QA-Agent hat geprüft (Kommentar „✓ bestanden“ im PR)
- [ ] SEC-Agent hat geprüft, nötig bei Änderungen an Server, Anmeldung, Berechtigungen, persönlichen Daten, Daten auf dem Gerät (localStorage, Zwischenspeicher) oder Abhängigkeiten und bei `iso:security`

## Schritt 10 · Doku & Logbuch (wird hier vorbereitet)

- **Modell:** <!-- Welches KI-Modell hat gearbeitet? -->
- **Learning:** <!-- Ein Satz: Was lief gut, wo musste eingegriffen werden? -->
- [ ] Angaben vollständig, DOKU überträgt sie nach `docs/logbuch.md`

## Schritt 9 · Review & Merge ✓ QK

Der Hauptthread merged (Erlaubnis von Philipp, siehe `AGENTS.md`). Philipp kann jederzeit eingreifen.

- [ ] Die Änderung passt zum Issue, die Abnahmekriterien sind erfüllt
- [ ] Checks sind grün, die Reviews haben keine offenen Punkte

Dann: **Squash and merge**. Das Issue schließt sich, die Karte springt auf „10 Fertig & dokumentiert“.
