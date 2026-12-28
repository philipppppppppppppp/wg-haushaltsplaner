# Wireframes

Stand: 28.12.2026 · Kurze Skizzen je Bildschirm. Für das **Aussehen** gilt das [Erscheinungsbild](erscheinungsbild.md). Der [Klickprototyp](../prototyp/wg-haushaltsplaner-prototyp.html) gilt nur noch für die **Funktionen**; Funktionsname in Klammern = Funktion in seinem Skript.

## Rahmen

```
Handy (< 760)        Tablet (760–1119)          PC (>= 1120)
+--------------+     +--------+-------------+   +-----------+-----------------------+
| WG-Name  (T) |     |WG-Plan.| Inhalt      |   | WG-Planer | Inhalt (max. 1180 px) |
| Überschrift  |     | Brett  |             |   | Brett mit |                       |
| Inhalt       |     | 8      |             |   | 8 Wörtern |                       |
| [5 Schilder] |     |WG  (T) |             |   | WG    (T) |                       |
+--------------+     +--------+-------------+   +-----------+-----------------------+
Dialog: von unten    Dialog: mittig (560 px)    Dialog: mittig (560 px)
```

(T) = Darstellung wechseln. Die Leiste ist am Tablet 184 px, am PC 256 px breit.

## Bildschirme

| Bildschirm | Handy | Tablet | PC |
|---|---|---|---|
| Anmeldung (`vLogin`) | Fläche mit Name und Satz oben, Formular darunter | wie Handy; ab 900 px zwei Hälften | zwei Hälften, links das große Klingelbrett |
| Onboarding (`vOnb`) | eine Spalte | „beitreten“ und „gründen“ nebeneinander | wie Tablet |
| Mein Plan (`vPlan`) | Kopf, Anfragen, Aufgaben, Saldo, Einkauf, Zuletzt erledigt | die letzten drei zu zweit unter den Aufgaben | Aufgaben links, rechte Spalte; Brett der WG neben der Überschrift |
| WG-Plan (`vWg`) | Zeilen gestapelt | gestapelt, ab 1000 px vier Spalten je Zeile | vier Spalten je Zeile |
| Kosten: Ausgaben (`kList`) | Reiter, Filter (scrollen), Kontoauszug je Monat | wie Handy, breiter | wie Tablet |
| Kosten: Übersicht (`kOver`) | große Summe, zwei Zahlen, Flächen untereinander | 1 bis 2 Spalten | 3 Spalten |
| Kosten: Ausgleich (`kSettle`) | Salden, Überweisungen, bisherige Zahlungen | 1 bis 2 Spalten | 3 Spalten |
| Einkauf (`vEinkauf`) | Eingabezeile, Vorschläge, „Noch zu kaufen“, „Im Korb“ | schmale Spalte (760 px) | wie Tablet |
| Anwesenheit (`vAnw`, M4) | Raster scrollt im Kasten, Liste darunter | Raster mit mehr Tagen sichtbar | alle 21 Tage sichtbar |
| Duelle (`vDuelle`) | Regeln, „Für dich offen“, „Du wartest auf“, Verlauf | schmale Spalte | wie Tablet |
| Tausch (`vTausch`) | „Für dich“, „Von dir“, Verlauf | schmale Spalte | wie Tablet |
| Mehr (`vMehr`) | Zeilen zu Duellen und Tausch; Konto, Darstellung | Flächen in 2 Spalten | wie Tablet |
| Datenschutz (`vDs`) | „Was gespeichert wird“, „Deine Rechte“ | schmale Spalte | wie Tablet |

## Mein Plan am Handy

```
 WG-Name                            (T)
 Heute ist eine Aufgabe dran
 Hallo Anna, heute ist Montag, 28. Dezember.
 3 offen   0 überfällig   1 in 7 Tagen erledigt
Offene Anfragen                        1
| [J] Jonas bietet dir „…“  [Annehmen][Ablehnen] |
Meine Aufgaben              Ganzer WG-Plan
| (o) Bad putzen   heute, wöchentlich  (T)(D) |
| (o) Müll         morgen, alle 3 Tage (T)(D) |
[Mein Plan] [WG-Plan] [Kosten] [Einkauf] [Mehr]
```

## Unterschiede zum Prototyp

- Eigenes Erscheinungsbild mit selbst gehosteter Schrift (Datenschutz: keine fremden Server).
- Ohne die Prototyp-Elemente (Personenwechsel, Demo-Kasten, „Prototyp“-Schild).
- Ränder an Feldern, Haken und Umrissknöpfen mit Kontrast 3:1; Ausgewähltes zusätzlich mit Rahmen oder ✓, nicht nur mit Farbe.
- Pausierte Aufgaben: gestrichelter Rahmen statt halber Deckkraft (Text bleibt lesbar).
- Raster der Anwesenheit als Tabelle; Dialog als natives `<dialog>`, von unten unter 760 px.
- „Mein Plan“ erst ab 1120 px zweispaltig (AK-M-1a).
