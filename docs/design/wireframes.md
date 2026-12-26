# Wireframes

Stand: 26.12.2026 · Kurze Skizzen je Bildschirm. Das verbindliche Bild ist der [Klickprototyp](../prototyp/wg-haushaltsplaner-prototyp.html) (im Browser öffnen, Fenster schmal und breit ziehen); Funktionsname in Klammern = Funktion im Skript des Prototyps.

## Rahmen

```
Handy (< 760)        Tablet (760–1119)          PC (>= 1120)
+--------------+     +----+-----------------+   +-----------+-----------------------+
| Kopf         |     |Logo| Kopf            |   | Logo, WG  | Kopf                  |
| Inhalt       |     | 8  | Inhalt          |   | 8 Links   | Inhalt (max. 1180 px) |
| [5 Tabs]     |     |    |                 |   | mit Text  |                       |
+--------------+     +----+-----------------+   +-----------+-----------------------+
Dialog: Bottom-Sheet Dialog: mittig (580 px)    Dialog: mittig (580 px)
```

## Bildschirme

| Bildschirm | Handy | Tablet | PC |
|---|---|---|---|
| Anmeldung (`vLogin`) | Markenfläche oben, darunter Apple, Google, E-Mail | wie Handy; ab 900 px zwei Hälften | zwei Hälften, mit Funktionsliste |
| Onboarding (`vOnb`) | eine Spalte | „beitreten“ und „gründen“ nebeneinander | wie Tablet |
| Mein Plan (`vPlan`) | Kopfkarte, Anfragen, Aufgaben, Wer ist weg, Saldo, Einkauf, Zuletzt erledigt | Zusatzkarten zu zweit unter den Aufgaben | zweispaltig: Aufgaben links, Karten rechts |
| WG-Plan (`vWg`) | Kopf, Hinweis „weg“, Filter, Karten einspaltig | 2 Spalten | 2 bis 3 Spalten |
| Kosten: Ausgaben (`kList`) | Umschalter, Kategorie-Chips (scrollen), Monatslisten | wie Handy, breiter | wie Tablet |
| Kosten: Übersicht (`kOver`) | Kennzahlen und Balkenkarten untereinander | 2 Spalten | 2 Spalten, ab breit 3 |
| Kosten: Ausgleich (`kSettle`) | Salden, Vorschläge, bisherige Zahlungen | 2 Spalten | 2 bis 3 Spalten |
| Einkauf (`vEinkauf`) | Eingabezeile, Vorschläge, „Noch zu kaufen“, „Im Korb“ | schmale Spalte (760 px) | wie Tablet |
| Anwesenheit (`vAnw`) | Raster scrollt im Kasten, Liste darunter | Raster mit mehr Tagen sichtbar | alle 21 Tage sichtbar |
| Duelle (`vDuelle`) | Regeln, „Für dich offen“, „Du wartest auf“, Verlauf | schmale Spalte | wie Tablet |
| Tausch (`vTausch`) | „Für dich“, „Von dir“, Verlauf | schmale Spalte | wie Tablet |
| Mehr (`vMehr`) | Menü zu Anwesenheit, Duelle, Tausch; WG, Konto, Datenschutz | Karten in 2 Spalten, ohne Menü | wie Tablet |
| Datenschutz (`vDs`) | „Was gespeichert wird“, „Deine Rechte“ | schmale Spalte | wie Tablet |

## Mein Plan am Handy

```
[Logo] WG-Name                 (Thema) (A)
+----------------------------------------+
| Hallo Anna · Samstag, 26. Dezember     |
| Heute ist eine Aufgabe dran            |
| [4 offen] [0 überfällig] [3 erledigt]  |
+----------------------------------------+
Offene Anfragen
| Ben bietet dir „…“   [Annehmen][Ablehnen]
Meine Aufgaben              Ganzer WG-Plan
| ( ) Bad putzen · heute        (T) (D)  |
| ( ) Müll · morgen             (T) (D)  |
[Mein Plan] [WG-Plan] [Kosten] [Einkauf] [Mehr]
```

## Abweichungen vom Prototyp

- Keine externe Schrift, sondern die Systemschrift (Datenschutz, Ladezeit). Ohne die Prototyp-Elemente (Personenwechsel, Demo-Kasten, „Prototyp“-Schild).
- Kräftigere Ränder an Feldern, Haken und Umrissknöpfen (Kontrast 3:1); ausgewählte Elemente zusätzlich mit Rahmen oder ✓, nicht nur mit Farbe.
- Pausierte Aufgaben: gestrichelter Rahmen statt halber Deckkraft (Text bleibt lesbar).
- Raster der Anwesenheit als Tabelle; Dialog als natives `<dialog>`, Bottom-Sheet unter 760 px (Prototyp: 700 px).
- „Mein Plan“ erst ab 1120 px zweispaltig (AK-M-1a; Prototyp: 1000 px).
