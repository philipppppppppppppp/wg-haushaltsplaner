# Berechtigungen (SEC)

Stand: 28.12.2026 · Wer darf was. Der Server prüft jede Zeile; ausgeblendete Knöpfe sind nur Komfort.

## Grundregeln

1. **Q-SE-3:** Alles, was einer anderen WG gehört, ergibt **404**, als gäbe es das nicht (AK-A-4g). Das gilt auch für IDs im Body (Person, Aufgabe): 404 oder 400.
2. `wgId` und Rolle kommen nur aus der Datenbank, nie aus der Anfrage.
3. Reihenfolge: angemeldet (401) → in einer WG (409) → gehört zur eigenen WG (404) → Recht (403) → Zustand (409).
4. „Beteiligt“ heißt: die in der Zeile genannte Person. Admin zu sein ersetzt das nur, wo es dasteht.

## Eingaben, die für alle gelten

- Datumsangaben nur von 2000-01-01 bis 2099-12-31 (`calendarDay` in `server/src/http/routes.ts`), sonst 400.
- Freitexte verlieren Steuerzeichen und Zeichen, die die Schreibrichtung umdrehen. Text nur aus unsichtbaren Zeichen gilt als leer (`server/src/lib/text.ts`).
- E-Mail-Adressen mit unsichtbaren Zeichen, Steuer- oder Richtungszeichen werden abgewiesen (400 am Feld `email`, `server/src/lib/email.ts`).

## Kurz: Admin und Mitglied

| Darf … | Mitglied | Admin |
|---|---|---|
| WG-Daten sehen, Aufgaben, Ausgaben, Einkauf pflegen | ja | ja |
| Aufgabe löschen | nein | ja |
| Einladungscode erneuern, Mitglied entfernen oder zum Admin machen | nein | ja |
| Abwesenheit für andere eintragen oder löschen | nein | ja |
| „Bezahlt“ für fremde Überweisungen | nein | ja |
| Fremde Löschung rückgängig machen | nein | ja |
| Fremde Aufgabe abhaken, für andere tauschen oder duellieren | nein | **nein** |

## Vollständige Matrix

✓ erlaubt · – nicht erlaubt (Statuscode in Klammern)

| Aktion | Nicht angemeldet | Ohne WG | Mitglied | Admin | Besonderheit |
|---|---|---|---|---|---|
| Anbieter abfragen, registrieren, anmelden | ✓ | ✓ | ✓ | ✓ | |
| Abmelden | ✓ (204) | ✓ | ✓ | ✓ | |
| Überall abmelden, eigenes Profil lesen und Namen ändern | – (401) | ✓ | ✓ | ✓ | nur das eigene |
| Passwort ändern | – (401) | ✓ | ✓ | ✓ | nur das eigene, mit altem Passwort (sonst 403); Konto ohne Passwort: 409 |
| WG gründen, beitreten | – (401) | ✓ | – (409) | – (409) | AK-A-4e |
| **WG** | | | | | |
| WG, Code, Mitglieder sehen | – (401) | – (409) | ✓ | ✓ | |
| Code erneuern | – | – | – (403) | ✓ | |
| Zum Admin machen | – | – | – (403) | ✓ | |
| Anderes Mitglied entfernen | – | – | – (403) | ✓ | sich selbst: 409 |
| Entfernen rückgängig | – | – | – (403) | ✓ | |
| WG verlassen | – | – | ✓ | ✓ | nur sich selbst |
| **Haushaltsplan** | | | | | |
| Plan und Erledigtes sehen, Aufgabe anlegen, bearbeiten, pausieren | – | – | ✓ | ✓ | |
| Aufgabe abhaken | – | – | nur zuständige Person | nur zuständige Person | sonst 403 (AK-F1-3c) |
| Aufgabe löschen | – | – | – (403) | ✓ | AK-F1-5a |
| **Tausch** | | | | | |
| Liste sehen | – | – | ✓ | ✓ | Angebote der eigenen WG wie in AK-F2-2f |
| Anbieten | – | – | ✓ | ✓ | nur eigene Aufgabe |
| Annehmen, ablehnen | – | – | nur angesprochene Person | nur angesprochene Person | sonst 403 |
| Zurückziehen | – | – | nur anbietende Person | nur anbietende Person | sonst 403 |
| **Duell** | | | | | |
| Offenes Duell sehen | – | – | nur die zwei Beteiligten | nur die zwei Beteiligten | Züge nie (AK-F3-1d) |
| Beendetes Duell mit Zügen sehen | – | – | ✓ | ✓ | |
| Herausfordern | – | – | ✓ | ✓ | nur eigener Einsatz |
| Spielen, ablehnen | – | – | nur herausgeforderte Person | nur herausgeforderte Person | sonst 403 |
| Zurückziehen | – | – | nur herausfordernde Person | nur herausfordernde Person | sonst 403 |
| **Kosten und Ausgleich** | | | | | |
| Ausgaben, Auswertung, Salden, Zahlungen sehen | – | – | ✓ | ✓ | |
| Ausgabe erfassen, bearbeiten, löschen | – | – | ✓ | ✓ | auch fremde (AK-F4-1e) |
| „Bezahlt“ | – | – | nur Zahler oder Empfänger | ✓ | bei Ehemaligen: verbleibende Seite oder Admin |
| **Einkauf** | | | | | |
| Sehen, hinzufügen, in den Korb, entfernen, abrechnen | – | – | ✓ | ✓ | |
| **Anwesenheit** | | | | | |
| Sehen | – | – | ✓ | ✓ | |
| Eintragen, löschen | – | – | nur für sich | ✓ | sonst 403 |
| **Rückgängig** (R10, 10 Minuten) | | | | | |
| Löschen, Abhaken, „Bezahlt“, Einkauf abrechnen | – | – | nur wer es getan hat | ✓ | danach 409 |
| **Datenschutz** | | | | | |
| Datenauskunft | – (401) | ✓ | ✓ | ✓ | nur eigene Daten |
| Konto löschen | – (401) | ✓ | ✓ | ✓ | nur das eigene, mit Bestätigung |

„Ehemalige“ (ausgetreten oder entfernt) zählen wie **Ohne WG**: kein Zugriff auf Daten der früheren WG, auch nicht auf selbst angelegte.

## Tests (BE, API, QA)

`server/src/test/integration.zweiwgs.test.ts` prüft jede Operation des Vertrags mit Mitgliedern einer zweiten WG; ein neuer Endpunkt braucht dort einen Eintrag.

Je Endpunkt mindestens: ohne Anmeldung, ohne WG, Mitglied einer anderen WG (404 und unverändert), und bei „nur …“-Zeilen eine nicht berechtigte Person, auch als Admin.
