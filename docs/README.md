# Dokumentation: Wegweiser

Alle Dokumente liegen hier, damit Menschen und Agenten sie an einem Ort finden. Jeder Ordner gehört zu einem Schritt im Schaubild „Mein Entwicklungsvorgehen“ und hat eine verantwortliche Rolle. Jeder Ordner erklärt sich in seiner eigenen `README.md`.

**Einstieg:** [github-struktur.md](github-struktur.md) zeigt im Schaubild, wie der Ablauf in GitHub umgesetzt ist.

| Ordner / Datei | Schritt | Verantwortlich | Inhalt |
|---|---|---|---|
| [github-struktur.md](github-struktur.md) | alle | PM | Wie das Vorgehen in GitHub umgesetzt ist, mit Schaubild |
| [anforderungen/](anforderungen/) | 1–2 | PM | Vision, User Stories, Roadmap |
| [qualitaet/iso25010.md](qualitaet/iso25010.md) | 1 und 7–9 | PM (Schwellenwerte), QA (Prüfung) | Q-Regeln nach ISO/IEC 25010:2023 |
| [prototyp/](prototyp/) | 2 | UX | Klickprototyp; gilt nur noch für Funktionen und Abläufe, das Aussehen steht in [design/erscheinungsbild.md](design/erscheinungsbild.md) ([Entscheidung 0003](entscheidungen/0003-erscheinungsbild-zuhause.md)) |
| [design/](design/) | 2 und 5 | UX | Abläufe, Wireframes, Design-Tokens |
| [api/](api/) | 5 | API | `openapi.yaml`, der Vertrag zwischen Client und Server |
| [datenmodell/](datenmodell/) | 5 | BE | Tabellen, Beziehungen, Migrationen |
| [entscheidungen/](entscheidungen/) | ! | PM schreibt, Philipp entscheidet | Entscheidungen bei Konflikten |
| [qa/](qa/) | 8 | QA | Teststrategie, Testfälle, Qualitätsberichte je Meilenstein |
| [sicherheit/](sicherheit/) | 8 | SEC | Bedrohungsmodell, Datenschutz, Sicherheitsreviews |
| [anleitung/](anleitung/) | 10 | DOKU | Die App auf dem eigenen Rechner starten, aktualisieren und testen, mit Bildern |
| [betrieb/](betrieb/) | nach 9 | OPS, MAINT | Deployment, Backup, Monitoring, Runbooks |
| [logbuch.md](logbuch.md) | 10 | DOKU | Je Aufgabe: Modell, Ergebnis, Eingriffe und Learning |
| [kursdokumentation.md](kursdokumentation.md) | 10 | DOKU | Zusammenfassung für Kursleitung und Philipp: Vorgehen, Modelle, Ergebnisse, Probleme |
| [anleitung/woerterverzeichnis.md](anleitung/woerterverzeichnis.md) | 10 | DOKU | Begriffe wie Pull Request oder Terminal kurz erklärt |
| [bilder/](bilder/) | alle | PM | Schaubilder als PNG und HTML-Quelle |
