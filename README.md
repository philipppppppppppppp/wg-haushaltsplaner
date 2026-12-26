# WG-Haushaltsplaner

Eine App, mit der Wohngemeinschaften (3 bis 6 Personen) ihren Haushalt organisieren: Aufgaben, Kosten, Einkauf und Anwesenheit. Entwickelt im Uni-Kurs „Agentische Systementwicklung“, fast vollständig von 10 KI-Agenten (9 Fach-Agenten und ein Doku-Agent). Philipp gibt die Ziele vor, gibt frei und entscheidet.

![Mein Entwicklungsvorgehen](docs/bilder/entwicklungsvorgehen.png)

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

Stand 26.12.2026:

- **M0 (Planung und Grundgerüst): fertig.** Anforderungen, Design, Sicherheitskonzept, API-Vertrag, Monorepo und automatische Prüfungen.
- **M1 (Anmeldung, Haushaltsplan, Tausch): fertig.** Konto anlegen, WG gründen oder beitreten, Aufgaben anlegen, abhaken, pausieren, löschen, Aufgaben tauschen. Der [Integrationstest ist protokolliert](docs/qa/integrationstests/m1.md).
- **Als Nächstes M2:** das Duell-Minispiel.
- **M3 und M4: offen.** Kosten, Einkauf, Anwesenheit, Datenschutz, Anmeldung mit Apple und Google, Apps für iOS und Android.

## So wird hier entwickelt

Jede Aufgabe durchläuft die 10 Schritte aus dem Schaubild oben:

1. **Idee, Plan, Freigabe (Schritte 1–3):** Philipp legt Idee und Kriterien fest, der PM-Agent plant daraus Aufgaben, Philipp gibt sie frei.
2. **Umsetzung (Schritte 4–5):** Ein Fach-Agent übernimmt ein Issue aus dem Board und arbeitet in einem eigenen Branch. Der Koordinator (Orchestrator) stimmt die Agenten ab.
3. **Drei Qualitätskontrollen (Schritte 6–9):** automatische Tests und ISO-25010-Quality-Gate, Review durch QA- und Sicherheits-Agent, Merge durch den Koordinator (mit Philipps Erlaubnis, er kann jederzeit eingreifen).
4. **Doku & Logbuch (Schritt 10):** Ergebnis und Learnings landen in `docs/logbuch.md`.

Wie diese Schritte in GitHub umgesetzt sind (Vorlagen, Labels, Board-Spalten, Prüfungen), erklärt [docs/github-struktur.md](docs/github-struktur.md).

## Funktionen

| Nr | Funktion | Kurz erklärt | Meilenstein |
|---|---|---|---|
| F1 | Persönlicher Haushaltsplan | Jeder sieht seine Aufgaben mit Fälligkeit und Status | M1 |
| F2 | Aufgaben tauschen | Tausch anbieten, annehmen oder ablehnen | M1 |
| F3 | Duell-Minispiel | Wer gewinnt, gibt eine Aufgabe an den Verlierer ab | M2 |
| F4 | Kosten-Monitoring | Alle WG-Ausgaben erfassen und auswerten | M3 |
| F5 | Kostenaufteilung | Wer schuldet wem wie viel | M3 |
| F6 | Einkaufsliste | Gemeinsame Liste, Einkauf als Ausgabe übernehmen | M3 |
| F7 | Anwesenheitsplan | Wer ist wann nicht da; Abwesende bekommen keine Aufgaben | M4 |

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
| alle Dokumente überblicken | [docs/README.md](docs/README.md) |

## Technik

Client mit React, Vite und TypeScript; Server mit Node.js, Express und SQLite; Tests mit Vitest und Playwright. Die App-Store-Version über Capacitor folgt in Meilenstein M4.

## Kursregeln

- Philipp schreibt keinen Code selbst. Die Agenten liefern vollständige Dateien.
- Es arbeiten kleinere KI-Modelle (kein Claude Opus/Fable, kein GPT Astra/Sol). Jeder Pull Request nennt das genutzte Modell.
- Kein Agent prüft seine eigene Arbeit.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
