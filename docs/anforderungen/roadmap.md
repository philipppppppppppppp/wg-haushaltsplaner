# Roadmap (PM)

Stand: 26.12.2026 · Philipp hat alle Aufgaben M0 bis M4 freigegeben. Jedes Issue hat einen eigenen Branch und Pull Request ([Entscheidung 0001](../entscheidungen/0001-ein-branch-und-pr-je-issue.md)).

**Projektstand 28.12.2026:** M0 bis M3 und die Minispiele sind fertig. In M4 sind die Muss-Aufgaben #17, #31, #18, #23, #22 und #24 fertig. Offen sind die Soll- und Kann-Aufgaben #19, #20, #21, #32, #33, #34 und #35. Die App ist noch nicht bereit fürs Internet (kein HTTPS, kein Backup), siehe [Qualitätsbericht](../qa/berichte/2026-12-28-gesamtpruefung.md).

**Priorität:** **Muss** = ohne das ist die App nicht fertig · **Soll** = wichtig, die App läuft aber auch ohne · **Kann** = Zusatz, wenn Zeit bleibt.

Die Tabellen stehen in der Reihenfolge der Abarbeitung. „Braucht zuerst“ nennt, was vorher fertig sein muss.

## M0 · Setup und Grundgerüst

| Issue | Rolle | Aufgabe | Priorität | Braucht zuerst |
|---|---|---|---|---|
| #2 | PM | Anforderungen, Roadmap und Aufgaben-Issues aus Idee #1 | Muss | keine |
| #4 | OPS | Grundgerüst: Monorepo, /api/health, Startseite, Lint, Tests | Muss | keine |
| #3 | OPS | Automatische Prüfungen für das Grundgerüst ausbauen | Muss | #4 |
| #5 | UX | Design-Tokens und Komponenten-Styles | Muss | #2 |
| #6 | SEC | Bedrohungsmodell, Login- und Datenschutzkonzept, Tabellen für Nutzer und Sitzungen | Muss | #2, #4 |
| #7 | API | Vertrag openapi.yaml für F1 bis F7 und Anmeldung | Muss | #2, #4, #6 |

## M1 · Haushaltsplan und Tausch

| Issue | Rolle | Aufgabe | Priorität | Braucht zuerst |
|---|---|---|---|---|
| #8 | BE | Datenmodell, WG, Haushaltsplan und Tausch (F1, F2) | Muss | #4, #6, #7 |
| #9 | SEC | Anmeldung, Sitzungen und Prüf-Middleware | Muss | #4, #6, #7 |
| #10 | API | Routen und Vertragstests für Anmeldung, WG, Haushaltsplan und Tausch | Muss | #7, #8, #9 |
| #11 | FE | App-Rahmen, Anmeldung und Onboarding | Muss | #5, #7 |
| #12 | FE | Mein Plan, WG-Plan und Tausch (F1, F2) | Muss | #11 |
| #26 | QA | Integrationstest M1 (Anmeldung, Haushaltsplan, Tausch) | Muss | #10, #11, #12 |

## M2 · Duell

| Issue | Rolle | Aufgabe | Priorität | Braucht zuerst |
|---|---|---|---|---|
| #13 | BE | Duell (F3) | Muss | #8 |
| #27 | API | Routen und Vertragstests Duell | Muss | #10, #13 |
| #14 | FE | Duell (F3) | Muss | #11 |
| #28 | QA | Integrationstest M2 (Duell) | Muss | #14, #26, #27 |

## Minispiele im Duell (Nachtrag vom 28.12.2026, nach M3)

Erweitert F3 um fünf Spiele um Punkte, [Entscheidung 0004](../entscheidungen/0004-minispiele-im-duell.md). Das Bild unten zeigt diesen Nachtrag nicht.

| Issue | Rolle | Aufgabe | Braucht zuerst |
|---|---|---|---|
| #64 | BE | Grundlage: Paket `spiele/`, Punkte-Duell, Regeln für Setzkasten | #14 |
| #65 | FE | Spielauswahl, Spielrahmen, Setzkasten | #64 |
| #66 | FE | Endspiel (Schach) | #65 |
| #67 | FE | Fallobst | #65 |
| #68 | FE | Überschlag | #65 |
| #69 | FE | Trödelschlacht | #65 |
| #70 | QA | Integrationstest der Minispiele | #66 bis #69 |
| #71 | DOKU | Dokumentation der Minispiele | #66 bis #69 |

## M3 · Kosten und Einkauf

| Issue | Rolle | Aufgabe | Priorität | Braucht zuerst |
|---|---|---|---|---|
| #15 | BE | Kosten, Ausgleich und Einkauf (F4 bis F6) | Muss | #8 |
| #29 | API | Routen und Vertragstests Kosten, Ausgleich, Einkauf | Muss | #10, #15 |
| #16 | FE | Kosten, Ausgleich und Einkauf (F4 bis F6) | Muss | #11 |
| #30 | QA | Integrationstest M3 (Kosten und Einkauf) | Muss | #16, #26, #29 |

## M4 · Anwesenheit und Release

| Issue | Rolle | Aufgabe | Priorität | Braucht zuerst |
|---|---|---|---|---|
| #17 | BE | Anwesenheit und Datenschutz (F7) | Muss | #8, #9, #13, #15 |
| #31 | API | Routen und Vertragstests Anwesenheit, Datenschutz | Muss | #10, #17 |
| #18 | FE | Anwesenheit, WG- und Kontoverwaltung, Datenschutz (F7) | Muss | #11 |
| #19 | FE | Native App-Funktionen und Anmeldung mit Apple/Google | Soll | #9, #11 |
| #20 | OPS | Docker, Capacitor-Projekte, Android-Testversion | Soll | #4, #19 |
| #21 | MAINT | Logging, Backup, Wiederherstellung, Runbooks, Dependabot | Soll | #8, #20 |
| #22 | QA | Gesamt-Integrationstest, Testdokumentation und Qualitätsbericht | Muss | #18, #26, #28, #30, #31 |
| #23 | SEC | Sicherheitsprüfung nach OWASP ASVS Level 1 | Muss | #9, #18, #27, #29, #31 |
| #32 | QA | Lasttest und Lighthouse | Soll | #22 |
| #24 | DOKU | README, Anleitung, Logbuch und Kursdokumentation | Muss | #22, #23 |
| #33 | FE | Als Web-App auf den Startbildschirm legen (PWA) mit Offline-Hinweis | Kann | #11 |
| #34 | OPS | App im Browser ausprobieren mit GitHub Codespaces | Kann | #4, #8 |
| #35 | FE | Ausgaben als CSV exportieren | Kann | #16 |

## Abhängigkeiten als Bild

Ein Pfeil heißt: erst das eine, dann das andere. Dicker Rahmen = Muss, gestrichelt = Soll, gepunktet = Kann.

```mermaid
flowchart LR
  classDef muss stroke:#b91c1c,stroke-width:2px
  classDef soll stroke:#d97706,stroke-width:2px,stroke-dasharray:8 4
  classDef kann stroke:#0891b2,stroke-width:2px,stroke-dasharray:2 3
  subgraph M0["M0"]
    n2["#2 PM<br/>Anforderungen"]:::muss
    n4["#4 OPS<br/>Grundgerüst"]:::muss
    n3["#3 OPS<br/>Prüfungen"]:::muss
    n5["#5 UX<br/>Design"]:::muss
    n6["#6 SEC<br/>Sicherheitskonzept"]:::muss
    n7["#7 API<br/>Vertrag"]:::muss
  end
  subgraph M1["M1"]
    n8["#8 BE<br/>WG, Plan, Tausch"]:::muss
    n9["#9 SEC<br/>Anmeldung"]:::muss
    n10["#10 API<br/>Routen M1"]:::muss
    n11["#11 FE<br/>App-Rahmen"]:::muss
    n12["#12 FE<br/>Plan und Tausch"]:::muss
    n26["#26 QA<br/>Integrationstest M1"]:::muss
  end
  subgraph M2["M2"]
    n13["#13 BE<br/>Duell"]:::muss
    n27["#27 API<br/>Routen Duell"]:::muss
    n14["#14 FE<br/>Duell"]:::muss
    n28["#28 QA<br/>Integrationstest M2"]:::muss
  end
  subgraph M3["M3"]
    n15["#15 BE<br/>Kosten, Einkauf"]:::muss
    n29["#29 API<br/>Routen Kosten"]:::muss
    n16["#16 FE<br/>Kosten, Einkauf"]:::muss
    n30["#30 QA<br/>Integrationstest M3"]:::muss
  end
  subgraph M4["M4"]
    n17["#17 BE<br/>Anwesenheit, Datenschutz"]:::muss
    n31["#31 API<br/>Routen Anwesenheit"]:::muss
    n18["#18 FE<br/>Anwesenheit, Konto"]:::muss
    n19["#19 FE<br/>Native App"]:::soll
    n20["#20 OPS<br/>Docker, Android"]:::soll
    n21["#21 MAINT<br/>Backup, Logging"]:::soll
    n22["#22 QA<br/>Gesamttest"]:::muss
    n23["#23 SEC<br/>Sicherheitsprüfung"]:::muss
    n32["#32 QA<br/>Lasttest, Lighthouse"]:::soll
    n24["#24 DOKU<br/>Dokumentation"]:::muss
    n33["#33 FE<br/>PWA"]:::kann
    n34["#34 OPS<br/>Codespaces"]:::kann
    n35["#35 FE<br/>CSV-Export"]:::kann
  end
  n4 --> n3
  n2 --> n5
  n2 --> n6
  n4 --> n6
  n2 --> n7
  n4 --> n7
  n6 --> n7
  n4 --> n8
  n6 --> n8
  n7 --> n8
  n4 --> n9
  n6 --> n9
  n7 --> n9
  n7 --> n10
  n8 --> n10
  n9 --> n10
  n5 --> n11
  n7 --> n11
  n11 --> n12
  n10 --> n26
  n11 --> n26
  n12 --> n26
  n8 --> n13
  n10 --> n27
  n13 --> n27
  n11 --> n14
  n14 --> n28
  n27 --> n28
  n26 --> n28
  n8 --> n15
  n10 --> n29
  n15 --> n29
  n11 --> n16
  n16 --> n30
  n29 --> n30
  n26 --> n30
  n8 --> n17
  n9 --> n17
  n13 --> n17
  n15 --> n17
  n10 --> n31
  n17 --> n31
  n11 --> n18
  n9 --> n19
  n11 --> n19
  n4 --> n20
  n19 --> n20
  n8 --> n21
  n20 --> n21
  n26 --> n22
  n28 --> n22
  n30 --> n22
  n18 --> n22
  n31 --> n22
  n9 --> n23
  n18 --> n23
  n27 --> n23
  n29 --> n23
  n31 --> n23
  n22 --> n32
  n22 --> n24
  n23 --> n24
  n11 --> n33
  n4 --> n34
  n8 --> n34
  n16 --> n35
```

**Längste Kette:** Anforderungen → Grundgerüst → Sicherheitskonzept → Vertrag → Server-Logik → Routen → Integrationstests → Gesamttest → Dokumentation.

Abwesenheiten werden in M1 schon gelesen (Rotation R1, R2, R4), Eintragen und Verteilen (R3) folgt in M4.

**Nur Philipp kann:** Client-IDs für Apple und Google anlegen, ein Apple-Entwicklerkonto beschaffen, auf echten Geräten testen.
