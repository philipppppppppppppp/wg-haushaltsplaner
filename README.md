# WG-Haushaltsplaner

Eine App, mit der Wohngemeinschaften (3 bis 6 Personen) ihren Haushalt organisieren: Aufgaben, Kosten, Einkauf und Anwesenheit. Entwickelt im Uni-Kurs „Agentische Systementwicklung“, fast vollständig von 10 KI-Agenten (9 Fach-Agenten und ein Doku-Agent). Ein Koordinator startet sie und führt ihre Arbeit zusammen. Philipp gibt die Ziele vor, gibt frei und entscheidet.

![Mein Entwicklungsvorgehen](docs/bilder/entwicklungsvorgehen.png)

> **Noch nicht bereit fürs Internet.** Es gibt weder eine verschlüsselte Verbindung (HTTPS) noch ein Backup. Starte die App nur auf dem eigenen Rechner oder im Heimnetz, mit erfundenen Daten. Mehr im [Qualitätsbericht](docs/qa/berichte/2026-12-28-gesamtpruefung.md) und im [Sicherheitsbericht](docs/sicherheit/reviews/2026-12-28-asvs-level-1.md).

## App lokal starten

Du brauchst Git und Node.js 24 oder neuer. Im Projektordner:

```bash
npm install
npm run db:seed
npm run dev
```

Dann [http://localhost:5173](http://localhost:5173) öffnen und mit dem erfundenen Demo-Konto `anna@wg.local` / `passwort123` anmelden.

**Noch nie mit Git oder VS Code gearbeitet?** Die [Anleitung zum lokalen Testen](docs/anleitung/lokal-testen.md) führt Schritt für Schritt durch, mit Testliste und Hilfe bei Fehlern. Für Entwickler: [Deployment und lokale Entwicklung](docs/betrieb/deployment.md).

## Projektstand

Stand 28.12.2026, M4:

- **M0 (Planung und Grundgerüst): fertig.** Anforderungen, Design, Sicherheitskonzept, API-Vertrag, Monorepo und automatische Prüfungen.
- **M1 (Anmeldung, Haushaltsplan, Tausch): fertig.** Konto anlegen, WG gründen oder beitreten, Aufgaben anlegen, abhaken, pausieren, löschen, Aufgaben tauschen. [Integrationstest](docs/qa/integrationstests/m1.md).
- **M2 (Duell-Minispiel): fertig.** Schere, Stein, Papier um Aufgaben, mit verdeckten Zügen. [Integrationstest](docs/qa/integrationstests/m2.md).
- **M3 (Kosten, Ausgleich, Einkaufsliste): fertig.** Ausgaben erfassen, ändern, löschen und je Monat auswerten; Salden und Vorschläge, wer wem wie viel überweist; gemeinsame Einkaufsliste, die sich als Ausgabe abrechnen lässt. [Integrationstest](docs/qa/integrationstests/m3.md).
- **Neues Erscheinungsbild (Meilenstein 7):** „Zuhause“ mit Küchenfoto, neuer Schrift und ruhigen Listen ([Beschreibung](docs/design/erscheinungsbild.md), [Entscheidung 0003](docs/entscheidungen/0003-erscheinungsbild-zuhause.md)).
- **Minispiele im Duell:** Setzkasten, Endspiel, Fallobst, Überschlag und Trödelschlacht ([Anleitung](docs/anleitung/lokal-testen.md#minispiele-ausprobieren), [Entscheidung 0004](docs/entscheidungen/0004-minispiele-im-duell.md), [Bildquellen](docs/design/spiele/quellen.md)). Geprüft und bestanden, mit Vorbehalt zur Ladezeit ([Integrationstest](docs/qa/integrationstests/minispiele.md)).
- **M4 (Anwesenheit, Konto, Datenschutz): Muss-Aufgaben fertig** (#17, #31, #18, #23, #22, #24). Anwesenheit eintragen, WG und Konto verwalten, Datenauskunft, Konto löschen, Gesamttest, Sicherheitsprüfung, Doku. [Integrationstest](docs/qa/integrationstests/m4.md).
- **Offen (Soll und Kann):** native App und Anmeldung mit Apple oder Google (#19), Docker und Android (#20), Logging und Backup (#21), Lasttest und Lighthouse (#32), App auf dem Startbildschirm (#33), Ausprobieren ohne Installation (#34), CSV-Export (#35).

Noch nicht geprüft: Safari/WebKit, Firefox, echte Handys, native App und Vorleseprogramme.

## So wird hier entwickelt

Jede Aufgabe durchläuft die 10 Schritte aus dem Schaubild oben:

1. **Idee, Plan, Freigabe (Schritte 1–3):** Philipp legt Idee und Kriterien fest, der PM-Agent plant daraus Aufgaben, Philipp gibt sie frei.
2. **Umsetzung (Schritte 4–5):** Ein Fach-Agent übernimmt ein Issue aus dem Board und arbeitet in einem eigenen Branch. Der Koordinator (Orchestrator) stimmt die Agenten ab; er zählt nicht zu den 10 und schreibt keinen Code.
3. **Drei Qualitätskontrollen (Schritte 6–9):** automatische Tests und ISO-25010-Quality-Gate, Review durch QA- und Sicherheits-Agent, Merge durch den Koordinator (mit Philipps Erlaubnis, er kann jederzeit eingreifen).
4. **Doku & Logbuch (Schritt 10):** Ergebnis und Learnings landen in `docs/logbuch.md`.

Wie diese Schritte in GitHub umgesetzt sind (Vorlagen, Labels, Board-Spalten, Prüfungen), erklärt [docs/github-struktur.md](docs/github-struktur.md).

## Funktionen

| Nr | Funktion | Kurz erklärt | Meilenstein |
|---|---|---|---|
| F1 | Persönlicher Haushaltsplan | Jeder sieht seine Aufgaben mit Fälligkeit und Status | M1 |
| F2 | Aufgaben tauschen | Tausch anbieten, annehmen oder ablehnen | M1 |
| F3 | Duell mit Minispielen | Wer gewinnt, gibt eine Aufgabe an den Verlierer ab | M2, Minispiele danach |
| F4 | Kosten-Monitoring | Alle WG-Ausgaben erfassen und auswerten | M3 |
| F5 | Kostenaufteilung | Wer schuldet wem wie viel | M3 |
| F6 | Einkaufsliste | Gemeinsame Liste, Einkauf als Ausgabe übernehmen | M3 |
| F7 | Anwesenheitsplan | Wer ist wann nicht da; Abwesende bekommen keine Aufgaben | M4 |

Im Duell kann man zwischen diesen Spielen wählen:

- **Setzkasten:** Steine in einen Holzkasten legen und volle Reihen räumen.
- **Endspiel:** Schach gegen den Rechner, matt in höchstens zwölf Zügen.
- **Fallobst:** mit einer Steinschleuder Obst auf Gartenzwerge schießen.
- **Überschlag:** mit einem Holzauto über eine Bahn fahren und in der Luft Überschläge drehen.
- **Trödelschlacht:** Trödelfiguren losschicken, die die Uhren des Gegners umwerfen.
- **Schere, Stein, Papier:** drei Züge, verdeckt gewählt.

Bei den ersten fünf spielen beide nacheinander dieselbe Ausgangslage. Mehr Punkte gewinnt. Jedes davon lässt sich auch ohne Einsatz üben. Die Bilder sind aus freien Vorlagen berechnet, siehe [Bildquellen](docs/design/spiele/quellen.md).

## Wo finde ich was?

| Ich möchte … | Dann schaue ich in … |
|---|---|
| die App ausprobieren | [docs/anleitung/lokal-testen.md](docs/anleitung/lokal-testen.md) |
| sehen, woran gerade gearbeitet wird | **Projects** → Board „WG-Haushaltsplaner · Entwicklung“ |
| wissen, was ich freigeben oder entscheiden muss | Board-Ansicht **„Wartet auf mich“** |
| eine neue Idee festhalten | **Issues** → New issue → **„1 · Idee“** |
| die Regeln für die Agenten lesen | [AGENTS.md](AGENTS.md) |
| die Qualitätskriterien nach ISO 25010 sehen | [docs/qualitaet/iso25010.md](docs/qualitaet/iso25010.md) |
| nachlesen, was gut lief und wo eingegriffen wurde | [docs/logbuch.md](docs/logbuch.md) |
| nachlesen, wie mit KI-Agenten gearbeitet wurde | [docs/kursdokumentation.md](docs/kursdokumentation.md) |
| Wörter wie Pull Request oder Terminal nachschlagen | [docs/anleitung/woerterverzeichnis.md](docs/anleitung/woerterverzeichnis.md) |
| wissen, wie sicher die App ist | [Sicherheitsbericht](docs/sicherheit/reviews/2026-12-28-asvs-level-1.md) |
| alle Dokumente überblicken | [docs/README.md](docs/README.md) |

## Technik

Client mit React, Vite und TypeScript; Server mit Node.js, Express und SQLite; die Regeln der Minispiele für beide in `spiele/`; Tests mit Vitest und Playwright. Die Apps für iOS und Android über Capacitor sind noch nicht gebaut (#19, #20).

## Kursregeln

- Philipp schreibt keinen Code selbst. Die Agenten liefern vollständige Dateien.
- Vorgabe: Es arbeiten kleinere KI-Modelle (kein Claude Opus/Fable, kein GPT Astra/Sol). Code, Tests und Doku schreiben Agenten mit Claude Sonnet 5.6; eine kleine Folgekorrektur in M4 (#18) schrieb ein Claude-Haiku-Modell. Offen gesagt: Die Koordination von M3, M4 und der Minispiele lief mit Claude Opus 5.6, das Einrichten des Repositorys mit Claude Opus 5.5 (siehe [Logbuch](docs/logbuch.md) und [Kursdokumentation](docs/kursdokumentation.md#welche-modelle)). Jeder Pull Request nennt das genutzte Modell.
- Kein Agent prüft seine eigene Arbeit.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
