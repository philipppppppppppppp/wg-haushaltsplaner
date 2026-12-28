# Sicherheitslücke melden

Bitte melde Sicherheitslücken **nicht** als öffentliches Issue. Nutze stattdessen den Reiter **Security** → **Report a vulnerability**. Die Meldung ist dann nur für die Verantwortlichen sichtbar. Fehlt der Knopf, schreibe ein Issue **ohne Einzelheiten** und bitte um einen vertraulichen Weg.

Hilfreich sind: was du gesehen hast, mit welchem Stand (Commit), und wie man es nachstellen kann. Bitte teste nur mit einem eigenen, lokal gestarteten Server und erfundenen Daten.

## Welcher Stand wird betreut

Nur der aktuelle Stand des Zweigs `main`. Es gibt noch keine veröffentlichte Version und keinen öffentlich betriebenen Server.

Letzte Prüfung: 28.12.2026, OWASP ASVS 5.0.0 Level 1 ([Bericht](docs/sicherheit/reviews/2026-12-28-asvs-level-1.md)).

## Zuständig

- **Wer kümmert sich:** Der SEC-Agent bewertet die Meldung und legt eine Aufgabe an, Philipp entscheidet über die Behebung.
- **Was hier nie liegt:** echte Zugangsdaten, Passwörter oder persönliche Daten. Alle Testdaten sind erfunden.
- **Automatische Hilfe:** Dependabot, CodeQL und Secret Scanning prüfen das Repository laufend (siehe `docs/github-struktur.md`, Abschnitt „Automatische Prüfungen“).
