# Produktvision (PM)

Stand: 26.12.2026 · Grundlage: Idee #1 und der Klickprototyp · Stories: [user-stories.md](user-stories.md) · Reihenfolge: [roadmap.md](roadmap.md)

## Zielgruppe

Wohngemeinschaften mit 3 bis 6 Personen, die Putzplan, Kosten und Einkauf heute mit Zettel, Chat und Tabelle organisieren.

## Nutzen

Eine App („WG-Planer“) statt vieler Behelfe: Aufgaben rotieren fair von selbst, Kosten sind nachvollziehbar, Streit wird getauscht oder ausgespielt, und wer nicht da ist, wird übersprungen.

## Umfang

| Nr. | Funktion |
|---|---|
| F1 | Persönlicher Haushaltsplan und WG-Plan |
| F2 | Aufgaben tauschen |
| F3 | Duell (Schere, Stein, Papier) um Aufgaben |
| F4 | Kosten erfassen und auswerten |
| F5 | Kostenaufteilung und Ausgleich |
| F6 | Gemeinsame Einkaufsliste mit Abrechnung |
| F7 | Anwesenheitsplan |

Dazu: Anmeldung (E-Mail/Passwort, Apple, Google), Onboarding (WG gründen oder per Code beitreten), WG- und Kontoverwaltung (einschließlich Passwort ändern), Datenauskunft und Konto löschen, Hell/Dunkel/System, Handy/Tablet/PC, native Hülle für iOS und Android (Capacitor).

## Nicht-Ziele

- Keine Veröffentlichung im App Store oder bei Google Play.
- Kein Betrieb eines öffentlichen Servers; kein Hosting, keine Domain.
- Keine Push-Benachrichtigungen, kein Offline-Modus, kein Echtzeit-Abgleich (Daten werden beim Öffnen und nach Aktionen geladen).
- Keine Überweisungen oder Zahlungsanbieter: „Bezahlt“ ist nur ein Vermerk. Nur Euro.
- Keine Mitgliedschaft in mehreren WGs gleichzeitig.
- Kein „Passwort vergessen“ und keine E-Mail-Bestätigung: Beides braucht einen Mail-Versand, den es nicht gibt. Passwort ändern (mit dem alten Passwort) gehört dazu (US-A-7).
- Keine Prototyp-Werkzeuge (Person wechseln, Beispieldaten zurücksetzen) in der App. Testdaten kommen aus `npm run db:seed`.
- Kein Firebase, keine Werbung, kein Tracking.

## Erfolgskriterien (aus Issue #1)

| Kriterium aus #1 | Belegt durch |
|---|---|
| F1: Jeder sieht seine Aufgaben mit Fälligkeit und Status. | US-F1-1 bis US-F1-5 |
| F2: Aufgaben anbieten, annehmen, ablehnen. | US-F2-1, US-F2-2 |
| F3: Der Gewinner des Duells gibt eine Aufgabe an den Verlierer ab. | US-F3-1, US-F3-2 |
| F4: Alle WG-Ausgaben sind erfasst und ausgewertet. | US-F4-1 bis US-F4-3 |
| F5: Die App zeigt, wer wem wie viel schuldet, und schlägt einen Ausgleich vor. | US-F5-1, US-F5-2 |
| F6: Gemeinsame Einkaufsliste, Einkauf wird als Ausgabe übernommen. | US-F6-1, US-F6-2 |
| F7: Wer abwesend ist, bekommt in der Zeit keine Aufgaben. | US-F7-1, US-F7-2 |

In #1 als besonders wichtig angekreuzt: Funktionale Eignung, Interaktionsfähigkeit, Zuverlässigkeit, Security, Wartbarkeit. Schwellenwerte: [../qualitaet/iso25010.md](../qualitaet/iso25010.md).
