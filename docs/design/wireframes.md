# Wireframes

Stand: 28.12.2026 · Kurze Skizzen je Bildschirm. Für das **Aussehen** gilt das [Erscheinungsbild](erscheinungsbild.md). Der [Klickprototyp](../prototyp/wg-haushaltsplaner-prototyp.html) gilt nur noch für die **Funktionen**; Funktionsname in Klammern = Funktion in seinem Skript.

## Rahmen

```
Handy (< 760)        Tablet (760–1119)          PC (>= 1120)
+--------------+     +----+------------------+   +-----------+-----------------------+
| WG-Name  (T) |     |Logo| WG-Name      (T) |   | WG-Planer | Inhalt (max. 1120 px) |
| Titel [Knopf]|     |Icon| Titel    [Knopf] |   | Icon Wort | Titel         [Knopf] |
| Inhalt       |     |Wort| Inhalt           |   | …         |                       |
| [5 Reiter]   |     |…   |                  |   | WG    (T) |                       |
+--------------+     +----+------------------+   +-----------+-----------------------+
Dialog: von unten    Dialog: mittig (520 px)     Dialog: mittig (520 px)
```

(T) = Darstellung wechseln. Die Leiste ist am Tablet 96 px, am PC 240 px breit.

## Bildschirme

| Bildschirm | Handy | Tablet | PC |
|---|---|---|---|
| Anmeldung (`vLogin`) | Küchenfoto mit Name und Satz oben, Formular darunter | wie Handy; ab 900 px zwei Spalten | Foto links (56 %), Formular rechts |
| Onboarding (`vOnb`) | eine Spalte | eine Spalte, 480 px | wie Tablet |
| Mein Plan (`vPlan`) | Fotokopf, Anfragen, Aufgaben, Saldo, Einkauf, Zuletzt erledigt | Foto als Fläche mit Initialen; die letzten drei zu zweit unter den Aufgaben | Foto über die Breite, darunter Aufgaben links und rechte Spalte (320 px) |
| WG-Plan (`vWg`) | Zeilen gestapelt | gestapelt, ab 1000 px vier Spalten je Zeile | vier Spalten je Zeile |
| Kosten: Ausgaben (`kList`) | Reiter, Filter (scrollen), Kontoauszug je Monat | wie Handy, breiter | wie Tablet |
| Kosten: Übersicht (`kOver`) | große Summe, zwei Zahlen, Flächen untereinander | 1 bis 2 Spalten | 3 Spalten |
| Kosten: Ausgleich (`kSettle`) | Salden, Überweisungen, bisherige Zahlungen | 1 bis 2 Spalten | 3 Spalten |
| Einkauf (`vEinkauf`) | Eingabezeile, Vorschläge, „Noch zu kaufen“, „Im Korb“ | schmale Spalte (720 px) | wie Tablet |
| Anwesenheit (`vAnw`, M4) | Raster scrollt im Kasten, Liste darunter | Raster mit mehr Tagen sichtbar | alle 21 Tage sichtbar |
| Duelle (`vDuelle`) | Regeln, „Für dich offen“, „Du wartest auf“, Verlauf | schmale Spalte | wie Tablet |
| Tausch (`vTausch`) | „Für dich“, „Von dir“, Verlauf | schmale Spalte | wie Tablet |
| Mehr (`vMehr`) | Zeilen zu Anwesenheit, Duellen, Tausch, Datenschutz; WG, Konto, Darstellung | Zeile Datenschutz, WG, Konto, Darstellung untereinander; ab 1000 px zwei Spalten | zwei Spalten |
| Datenschutz (`vDs`) | „Was gespeichert wird“, „Deine Rechte“ | schmale Spalte | wie Tablet |

## Mein Plan am Handy

```
 [ Küchenfoto
 WG-Name                            (T)
 Heute ist eine Aufgabe dran
 Hallo Anna, heute ist Montag, 28. Dezember.
 3 offen   0 überfällig   1 in 7 Tagen erledigt  ]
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
- Pausierte Aufgaben: gedämpfter Titel und graue Initiale statt halber Deckkraft (Text bleibt lesbar).
- Raster der Anwesenheit als Tabelle; Dialog als natives `<dialog>`, von unten unter 760 px.
- „Mein Plan“ erst ab 1120 px zweispaltig (AK-M-1a).
