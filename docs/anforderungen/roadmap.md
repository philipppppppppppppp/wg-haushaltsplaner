# Roadmap (PM)

Stand: 26.12.2026 · Philipp hat M0 bis M4 in einem Lauf freigegeben ([Entscheidung 0001](../entscheidungen/0001-komplettlauf-ein-sammel-pr.md)). Die Meilensteine ordnen weiterhin die Reihenfolge.

| Meilenstein | Aufgabe | Rolle | Stories | Braucht vorher |
|---|---|---|---|---|
| M0 | Grundgerüst (Monorepo, `/api/health`, Startseite, Lint, Tests) | OPS | | |
| M0 | Automatische Prüfungen ausbauen (#3) | OPS | | Grundgerüst |
| M0 | Design-Tokens und Komponenten-Styles | UX | US-M-1, US-M-2 | Stories |
| M0 | Bedrohungsmodell, Login- und Datenschutzkonzept | SEC | US-A, US-D | Stories |
| M0 | Vertrag `openapi.yaml` (F1–F7, Anmeldung) | API | alle | Stories |
| M1 | Datenmodell, WG, Haushaltsplan, Tausch | BE | US-A-4 bis 6, F1, F2 | Grundgerüst, Vertrag |
| M1 | Anmeldung, Sitzungen, Prüf-Middleware | SEC | US-A-1 bis 3 | Konzept, Vertrag |
| M1 | Routen und Vertragstests für alle Funktionen | API | alle | Vertrag, Services der jeweiligen Funktion |
| M1 | App-Rahmen, Anmeldung, Onboarding | FE | US-A-1 bis 4, US-M-1, 2 | Styles, Vertrag |
| M1 | Mein Plan, WG-Plan, Tausch | FE | F1, F2 | App-Rahmen |
| M2 | Duell (Server) | BE | F3 | M1 BE |
| M2 | Duell (Oberfläche) | FE | F3 | M1 FE |
| M3 | Kosten, Ausgleich, Einkauf (Server) | BE | F4–F6 | M1 BE |
| M3 | Kosten, Ausgleich, Einkauf (Oberfläche) | FE | F4–F6 | M1 FE |
| M4 | Anwesenheit und Datenschutz (Server) | BE | F7, US-D | M1 bis M3 BE |
| M4 | Anwesenheit, WG- und Kontoverwaltung, Datenschutz (Oberfläche) | FE | F7, US-A-5, 6, US-D | M1 FE |
| M4 | Native App-Funktionen (Capacitor, Apple/Google) | FE | US-A-2, US-M-3 | App-Rahmen |
| M4 | Docker, Capacitor-Projekte, Android-Testversion in der CI | OPS | US-M-3 | FE |
| M4 | Logging, Backup, Wiederherstellung, Runbooks, Dependabot | MAINT | | BE, OPS |
| M4 | Teststrategie, Ende-zu-Ende-Tests, Qualitätsbericht | QA | alle | BE, FE, API |
| M4 | Sicherheitsprüfung nach OWASP ASVS Level 1 | SEC | | BE, FE, API |
| M4 | Abschlussdokumentation und Learnings | PM | | alles |

**Kritischer Pfad:** Stories → Vertrag → Services (BE) → Routen (API) → Oberfläche (FE) → Tests und Prüfungen (QA, SEC).

Die Rollen UX, SEC, BE, API und FE können nach dem Vertrag weitgehend parallel arbeiten. Abwesenheiten werden in M1 schon gelesen (Rotation R1, R2, R4), Eintragen und Verteilen (R3) folgt in M4.

**Nur Philipp kann:** abnehmen und mergen, Client-IDs für Apple und Google anlegen, ein Apple-Entwicklerkonto beschaffen, auf echten Geräten testen.
