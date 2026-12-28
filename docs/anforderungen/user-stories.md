# User Stories (PM)

Stand: 26.12.2026 · Zielbild: Klickprototyp · Q-FE-1: jede Story hat Given/When/Then-Kriterien · Q-FE-2: jedes Kriterium (AK-ID) braucht mindestens einen automatischen Test. Testnamen nennen die AK-ID.

## Gemeinsame Regeln (gelten für alle Stories)

| Regel | Inhalt |
|---|---|
| Rollen | **Admin** und **Mitglied**. Wer eine WG gründet, ist Admin. Was nicht ausdrücklich Admins vorbehalten ist, darf jedes Mitglied. |
| Fehler | 400 ungültige Eingabe (mit `fields`), 401 nicht angemeldet, 403 nicht erlaubt, 404 gibt es nicht **oder gehört einer anderen WG**, 409 Zustand passt nicht, 429 zu viele Versuche. Nie 500 bei Eingaben (Q-ZU-1). Meldungen sind deutsch und sagen, was zu tun ist (Q-IA-4). Die genauen Fehlercodes legt `docs/api/openapi.yaml` fest. |
| Daten | Geld in ganzen Cent. Datum `JJJJ-MM-TT`. „Heute“ ist der Kalendertag in Europe/Berlin. |
| „Abwesend am Tag X“ | Es gibt eine Abwesenheit der Person mit `von ≤ X ≤ bis` (beide Grenzen zählen). |
| „Offene Aufgabe“ | Aufgabe, die der Person zugewiesen und nicht pausiert ist. |
| Mitgliederreihenfolge | Aufsteigend nach Beitritt zur WG. Ehemalige behalten ihren Platz (wichtig für die Restcents, R7); wer wieder beitritt, bekommt seinen alten Platz. |
| Ändernde Anfragen | Jede ändernde Anfrage ohne Bearer-Token braucht den Header `X-WG-Client` (Sicherheitskonzept), sonst 403. |
| App-Name | Sichtbar ist „WG-Planer“. Projekt und Repository heißen „WG-Haushaltsplaner“. |

## Fachregeln

| Nr. | Thema | Regel |
|---|---|---|
| R1 | Rotation | Nach dem Abhaken: neue Fälligkeit = **heute** + Intervall. Zuständig wird die nächste Person in Mitgliederreihenfolge nach der bisherigen (im Kreis), die am neuen Fälligkeitstag nicht abwesend ist. Sind alle abwesend: die regulär nächste Person. Sind außer der bisherigen Person alle abwesend, bleibt sie zuständig. |
| R2 | Automatische Zuteilung („wer am wenigsten hat“) | Unter allen, die am Fälligkeitstag da sind (bei überfälligen Aufgaben ist das heute): wer die wenigsten offenen Aufgaben hat; bei Gleichstand die frühere in der Mitgliederreihenfolge. Ist niemand da, gilt dieselbe Regel für alle. Wird eine Person ausgeschlossen (abwesend, entfernt, ausgetreten), zählt sie nicht mit. |
| R3 | Verteilung bei Abwesenheit | Beim Eintragen gehen alle offenen Aufgaben der Person mit Fälligkeit im Zeitraum nach R2 (ohne diese Person) weiter, in der Reihenfolge ihres Anlegens; die Zahl der offenen Aufgaben wird nach jeder Zuteilung neu gezählt. Pausierte Aufgaben und Fälligkeiten außerhalb bleiben. Gibt es niemanden sonst, bleibt alles. |
| R4 | Abwesende bei Tausch und Duell (Q-SA-2) | Eine Person kann eine Aufgabe nicht erhalten, wenn sie **heute** oder am Tag **max(heute, Fälligkeit der Aufgabe)** abwesend ist. Geprüft wird beim Anbieten bzw. Herausfordern **und** beim Annehmen. |
| R5 | Verfall | Sobald eine Aufgabe erledigt, gelöscht, pausiert oder anders neu zugewiesen wird (Bearbeiten, Tausch, Duell, Abwesenheit, Austritt), verfallen alle **offenen** Tauschangebote, die sie enthalten (als Angebot oder Gegenaufgabe), und alle offenen Duelle mit ihr als Einsatz. Das angenommene Angebot bzw. gespielte Duell selbst verfällt nicht. Verlässt eine der beiden beteiligten Personen (anbietende oder angesprochene, herausfordernde oder herausgeforderte) die WG oder wird entfernt, verfällt das offene Angebot bzw. Duell **sofort**, auch ohne Gegenaufgabe. |
| R6 | Duell | Schere schlägt Papier, Papier schlägt Stein, Stein schlägt Schere. 3 Runden mit verdeckt vorab gewählten Zügen; gleiche Züge = Runde unentschieden. Wer mehr Runden gewinnt, gewinnt (auch 1:0). Gleich viele = Unentschieden, alles bleibt. Sonst geht der **Einsatz des Gewinners** an den Verlierer. Nach jeder Auswertung (auch unentschieden) verfallen andere offene Angebote und Duelle zu beiden Einsätzen. Bei einem Minispiel (US-F3-5) entscheiden statt der Runden die Punkte: mehr Punkte gewinnt, bei Gleichstand bleibt alles. |
| R7 | Cent-Aufteilung (Q-SA-3) | Grundanteil = abgerundet (Betrag / Anzahl). Die Restcents (höchstens Anzahl − 1) gehen je 1 Cent an die ersten Beteiligten in Mitgliederreihenfolge (Ehemalige behalten ihren Platz). Die Summe der Anteile ist exakt der Betrag. Die Anteile werden angezeigt. Beispiel: 10,00 € auf 3 = 3,34 / 3,33 / 3,33 €. |
| R8 | Saldo | Bezahlte Ausgaben − eigene Anteile + geleistete Zahlungen − erhaltene Zahlungen. Positiv = bekommt Geld. Die Summe aller Salden ist 0. Ehemalige mit Saldo ≠ 0 bleiben als „Ehemaliges Mitglied“ enthalten; beim Bearbeiten alter Ausgaben dürfen sie beteiligt bleiben (AK-F4-1e). |
| R9 | Ausgleichsvorschlag | Gläubiger und Schuldner je nach Betrag absteigend (Gleichstand: Mitgliederreihenfolge). Wiederholt zahlt der größte Schuldner an den größten Gläubiger den kleineren der beiden Beträge. Ergebnis: höchstens n−1 Überweisungen (n = Personen mit Saldo ≠ 0). |
| R10 | Löschen und Rückgängig (Q-SA-1) | Jedes Löschen braucht eine Bestätigung. Danach bietet eine Meldung „Rückgängig“ an (mindestens 6 Sekunden sichtbar). Der Server erlaubt das Wiederherstellen 10 Minuten lang, der Person, die gelöscht hat, oder einem Admin; danach 409. Ausnahme: Konto löschen und WG verlassen sind endgültig und sagen das vorher. |

**Bewusste Abweichungen vom Prototyp:** Bestätigung auch beim Löschen von Ausgabe, Artikel und Abwesenheit (Q-SA-1); Abwesende können keine Tausch-Aufgaben erhalten (R4); Pausieren lässt Angebote verfallen (R5); Ehemalige mit offenem Saldo bleiben in der Abrechnung (R8). „Rückgängig“ gibt es für Löschen, Abhaken, „Bezahlt“ und Einkauf abrechnen, nicht für die übrigen Aktionen. Der Zweck einer Ausgabe darf 60 statt 50 Zeichen lang sein.

## A · Anmeldung, Onboarding, WG und Konto

### US-A-1 Registrieren und anmelden mit E-Mail
Als Person ohne Apple- oder Google-Konto möchte ich mich mit E-Mail und Passwort anmelden.
- **AK-A-1a** Given eine neue E-Mail, ein Name (1–30 Zeichen) und ein Passwort (mindestens 8 Zeichen), When ich „Konto anlegen“ wähle, Then entsteht ein Konto, ich bin angemeldet und komme ins Onboarding.
- **AK-A-1b** Given ungültige E-Mail, leerer Name oder Passwort unter 8 Zeichen, When ich absende, Then 400 mit Meldung am Feld, kein Konto.
- **AK-A-1c** Given die E-Mail ist vergeben (Groß/Klein egal), When ich registriere, Then 409 „Für diese E-Mail gibt es schon ein Konto.“
- **AK-A-1d** Given richtige Zugangsdaten, When ich „Anmelden“ wähle, Then bin ich angemeldet und sehe „Mein Plan“ (ohne WG: Onboarding).
- **AK-A-1e** Given falsches Passwort oder unbekannte E-Mail, Then 401 mit derselben Meldung „E-Mail oder Passwort stimmt nicht.“
- **AK-A-1f** Given wiederholte Fehlversuche, When die Grenze aus dem Sicherheitskonzept (`docs/sicherheit/`) erreicht ist, Then 429 mit Hinweis, wann ich es erneut versuchen kann.

### US-A-2 Anmelden mit Apple oder Google
- **AK-A-2a** Given ein Anbieter ist konfiguriert, When der Anmeldebildschirm erscheint, Then zeigt er dessen Knopf; Given er ist nicht konfiguriert, Then fehlt der Knopf (`GET /api/auth/providers`).
- **AK-A-2b** Given ein gültiges ID-Token, When die App es sendet, Then bin ich angemeldet; beim ersten Mal entsteht ein Konto, und das Onboarding fragt den Anzeigenamen (vorbelegt, falls der Anbieter einen liefert).
- **AK-A-2c** Given ein Token mit falscher Signatur, falschem `iss` oder `aud`, abgelaufen oder mit falschem/fehlendem `nonce` (wo verlangt), Then 401, kein Konto.
- **AK-A-2d** Given es gibt schon ein Passwort-Konto mit derselben E-Mail, When ich mich sozial anmelde, Then wird **nicht** automatisch verknüpft (E-Mails sind unbestätigt), sondern 409 „Melde dich mit E-Mail und Passwort an.“

### US-A-3 Angemeldet bleiben und abmelden
- **AK-A-3a** Given ich bin angemeldet, When ich Browser oder App neu öffne (Sitzung nicht abgelaufen), Then bin ich noch angemeldet.
- **AK-A-3b** When ich „Abmelden“ wähle, Then ist die Sitzung auf dem Server ungültig (alter Cookie bzw. Token ergibt 401), und die App zeigt die Anmeldung.
- **AK-A-3c** Given keine oder abgelaufene Sitzung, When ich eine geschützte Funktion aufrufe, Then 401 und die App zeigt die Anmeldung.
- **AK-A-3d** Given eine Anmeldung per Cookie, When eine ändernde Anfrage ohne Bearer-Token und ohne Header `X-WG-Client` (CSRF-Schutz) kommt, Then wird sie abgelehnt (403).

### US-A-4 WG gründen oder beitreten
- **AK-A-4a** Given ich bin angemeldet ohne WG, When ich eine WG mit Namen (1–40 Zeichen) gründe, Then bin ich Admin, die WG ist leer, und ich sehe den Einladungscode mit „Kopieren“.
- **AK-A-4b** Der Code hat die Form `NAME-XXXXXX` (Buchstaben des WG-Namens, höchstens 8, sonst `WG`; 6 Zufallszeichen ohne 0, O, 1, I; Sicherheitskonzept Abschnitt 7 „Versuchsgrenzen“ und 8 „Einladungscode“) und ist eindeutig. Die Demo-WG aus `npm run db:seed` hat den Code `KASTANIE-7K2QXM`.
- **AK-A-4c** Given ein gültiger Code (Groß/Klein und Leerzeichen am Rand egal), When ich beitrete, Then bin ich Mitglied und sehe die Daten der WG.
- **AK-A-4d** Given ein unbekannter oder alter Code, Then 404 „Diesen Einladungscode kennen wir nicht.“ Zu viele Fehlversuche: 429.
- **AK-A-4e** Given ich bin schon in einer WG, When ich gründe oder beitrete, Then 409.
- **AK-A-4f** Given ich habe keine WG, When ich eine WG-Funktion aufrufe, Then 409 mit Hinweis aufs Onboarding, und keine WG-Daten.
- **AK-A-4g** Given ich bin in WG 1, When ich eine Ressource aus WG 2 lese oder ändere, Then 404 und nichts ändert sich (Q-SE-3).

### US-A-5 WG verwalten
- **AK-A-5a** Given „Mehr“, Then sehe ich WG-Name, Code, Mitglieder mit Rolle (Admin/Mitglied) und „gerade weg“.
- **AK-A-5b** Given ich bin Admin, When ich „Neuer Code“ wähle, Then gilt nur noch der neue; Mitglieder erhalten 403.
- **AK-A-5c** Given ich bin Admin, When ich ein Mitglied „Zum Admin“ mache, Then hat es Adminrechte; Mitglieder erhalten 403.
- **AK-A-5d** Given ich bin Admin, When ich ein anderes Mitglied nach Bestätigung entferne, Then verliert es sofort den Zugriff, seine Aufgaben werden nach R2 verteilt (R5 gilt, offene Tausch-Angebote und Duelle mit ihm verfallen sofort), Ausgaben und Salden bleiben (R8). Mitglieder erhalten 403; mich selbst kann ich so nicht entfernen (409).
- **AK-A-5e** Given ich habe gerade ein Mitglied entfernt, When ich „Rückgängig“ wähle (R10), Then ist es wieder Mitglied und bekommt seine seitdem unveränderten Aufgaben zurück.

### US-A-6 WG verlassen
- **AK-A-6a** When ich nach Bestätigung die WG verlasse, Then werden meine Aufgaben nach R2 ohne mich verteilt, offene Tausch-Angebote und Duelle mit mir verfallen sofort (R5), ich komme ins Onboarding, und mein Konto bleibt bestehen.
- **AK-A-6b** Given ich bin der letzte Admin und es gibt weitere Mitglieder, When ich gehe, Then wird das am längsten beigetretene Mitglied Admin.
- **AK-A-6c** Given ich bin das letzte Mitglied, When ich nach Bestätigung gehe, Then werden die WG und ihre Daten gelöscht, und der Code gilt nicht mehr.
- **AK-A-6d** Given ich war ausgetreten, When ich mit gültigem Code erneut beitrete, Then bin ich wieder Mitglied (nicht Admin).

### US-A-7 Passwort ändern
Als Person mit Passwort-Konto möchte ich mein Passwort ändern, damit niemand mit dem alten weiter Zugriff hat.
- **AK-A-7a** Given ich bin angemeldet, When ich unter „Mehr“ mein altes und ein neues Passwort sende, Then gilt nur noch das neue, ich bleibe auf diesem Gerät angemeldet, und die App bestätigt das.
- **AK-A-7b** Given das alte Passwort ist falsch, Then 403 mit Meldung am Feld, nichts ändert sich. Zu viele Fehlversuche: 429 (Grenze im Sicherheitskonzept).
- **AK-A-7c** Given das neue Passwort erfüllt die Regeln für neue Passwörter nicht (8 bis 128 Zeichen, nicht zu häufig; Sicherheitskonzept), Then 400 mit Meldung am Feld, nichts ändert sich.
- **AK-A-7d** Given ich war auf anderen Geräten angemeldet, When das Ändern gelingt, Then sind alle anderen Sitzungen (Cookie und Token) ungültig (401).
- **AK-A-7e** Given ein Konto ohne Passwort (nur Apple/Google), Then zeigt die App „Passwort ändern“ nicht, und der Server lehnt den Aufruf ab (409).

„Passwort vergessen“ gehört nicht dazu (kein Mail-Versand, siehe Nicht-Ziele in [vision.md](vision.md)).

## F1 · Haushaltsplan

### US-F1-1 Aufgabe anlegen und bearbeiten
- **AK-F1-1a** Given Titel (1–60 Zeichen), Intervall (1, 2, 3, 7, 14 oder 30 Tage) und erste Fälligkeit, When ich ohne Person anlege, Then wird nach R2 zugeteilt, und ich sehe, wer anfängt.
- **AK-F1-1b** Given ich wähle eine Person (auch eine gerade abwesende, mit Hinweis „gerade weg“), Then ist sie zuständig. Person aus anderer WG: 400 oder 404.
- **AK-F1-1c** Given leerer oder zu langer Titel, anderes Intervall oder ungültiges Datum, Then 400, nichts wird gespeichert.
- **AK-F1-1d** When ein Mitglied Titel, Intervall, Fälligkeit oder Person ändert, Then ist das gespeichert; ein Personenwechsel löst R5 aus.

### US-F1-2 Meine Aufgaben sehen
- **AK-F1-2a** Given mir sind Aufgaben zugewiesen, Then zeigt „Mein Plan“ nur meine offenen, nach Fälligkeit sortiert, mit: „heute“, „morgen“, „seit gestern fällig“, „seit N Tagen fällig“, „in N Tagen“ (2–6), ab 7 Tagen das Datum. Pausierte fehlen.
- **AK-F1-2b** Die Überschrift nennt zuerst Überfällige, sonst heute Fällige, sonst „Heute ist nichts fällig“; Kennzahlen: offen, überfällig, von mir erledigt in den letzten 7 Tagen (heute und die 6 Tage davor).
- **AK-F1-2c** Given keine eigene Aufgabe, Then Leerzustand „Alles erledigt“; Given die WG hat gar keine, Then „Noch keine Aufgaben“ mit Knopf „Erste Aufgabe anlegen“.
- **AK-F1-2d** „Mein Plan“ zeigt außerdem offene Anfragen (Tausch, Duell) an mich, „Wer ist weg?“ (jetzt und die nächsten 14 Tage), meinen Saldo, bis zu 6 offene Einkaufsartikel und die letzten 5 erledigten Aufgaben, sobald die jeweilige Funktion gebaut ist.

### US-F1-3 Aufgabe erledigen
- **AK-F1-3a** Given meine offene Aufgabe, When ich sie abhake, Then entsteht ein Eintrag „erledigt“ (Titel, Person, heute), und Fälligkeit und Person ändern sich nach R1. Die Meldung nennt, wer wann dran ist.
- **AK-F1-3b** Given die nächste Person ist am neuen Fälligkeitstag abwesend, Then wird sie übersprungen (R1).
- **AK-F1-3c** Given die Aufgabe gehört jemand anderem, When ich sie abhake, Then 403 (auch für Admins).
- **AK-F1-3d** Given die Aufgabe ist pausiert, Then 409. Das Abhaken schickt die angezeigte Fälligkeit mit (`dueDate`); passt sie nicht mehr: 409, nichts ändert sich. Given zweimal dasselbe Abhaken (Doppeltipp), Then rotiert sie nur einmal und der nächste Termin wird nicht mit abgehakt, der zweite Aufruf ergibt 403 oder 409 (auch in einer Ein-Personen-WG).
- **AK-F1-3e** Given gerade abgehakt und die Aufgabe seitdem unverändert, When ich „Rückgängig“ wähle (höchstens 10 Minuten), Then sind Fälligkeit, Person, Erledigt-Liste und die dadurch verfallenen Angebote wie vorher; sonst 409.
- **AK-F1-3f** Abhaken braucht vom Start der App höchstens 3 Taps (Q-IA-3).

### US-F1-4 WG-Plan ansehen, pausieren
- **AK-F1-4a** Der WG-Plan zeigt alle Aufgaben (pausierte zuletzt, sonst nach Fälligkeit) mit Intervall, Person, Fälligkeit und „Danach: …“ (bis zu 3 folgende Personen in Mitgliederreihenfolge).
- **AK-F1-4b** Filter: Alle, Meine, Aktiv, Pausiert; ein leerer Filter sagt „Nichts in diesem Filter“.
- **AK-F1-4c** When ein Mitglied pausiert, Then ist die Aufgabe nicht mehr offen (R5), rotiert nicht und zählt nicht; fortsetzen macht sie mit unveränderter Person und Fälligkeit wieder offen.

### US-F1-5 Aufgabe löschen
- **AK-F1-5a** Given ich bin Mitglied ohne Adminrecht, Then ist „Löschen“ deaktiviert mit Hinweis, und der Server antwortet 403.
- **AK-F1-5b** Given Admin, When ich lösche, Then erst Bestätigung; danach ist die Aufgabe weg (R5), Erledigt-Einträge behalten den Titel.
- **AK-F1-5c** Given gerade gelöscht, When „Rückgängig“ (R10), Then ist sie mit allen Werten wieder da.

## F2 · Tauschen

### US-F2-1 Tausch anbieten
- **AK-F2-1a** Given meine offene Aufgabe, When ich sie einem anderen Mitglied anbiete (mit oder ohne eine seiner offenen Aufgaben als Gegenleistung), Then ist das Angebot „offen“, beide sehen es, der Plan ist unverändert.
- **AK-F2-1b** Given die Aufgabe ist nicht meine oder pausiert, die Gegenaufgabe nicht die der anderen Person, oder das Ziel bin ich selbst, Then 409 (bzw. 400) und kein Angebot.
- **AK-F2-1c** Given die andere Person ist nach R4 abwesend (oder ich für die Gegenaufgabe), Then 409 mit Meldung, wer weg ist.
- **AK-F2-1d** Given es gibt keine Mitbewohner oder ich habe keine offene Aufgabe, Then erklärt die App, was zu tun ist.

### US-F2-2 Annehmen, ablehnen, zurückziehen
- **AK-F2-2a** Given ein offenes Angebot an mich, When ich annehme, Then gehört die Aufgabe mir (und die Gegenaufgabe der anbietenden Person), Status „angenommen“, Fälligkeiten bleiben, andere Angebote und Duelle dazu verfallen (R5).
- **AK-F2-2b** When ich ablehne, Then „abgelehnt“, der Plan bleibt. When die anbietende Person zurückzieht, Then „zurückgezogen“.
- **AK-F2-2c** Rechte: nur die angesprochene Person nimmt an oder lehnt ab, nur die anbietende zieht zurück, sonst 403 (auch Admins).
- **AK-F2-2d** Given das Angebot ist nicht mehr offen, Then 409 „Dieses Angebot gilt nicht mehr.“
- **AK-F2-2e** Given inzwischen ist eine beteiligte Person nach R4 abwesend, When angenommen wird, Then 409, das Angebot bleibt offen, nichts ändert sich.
- **AK-F2-2f** Die Liste zeigt „Für dich“, „Von dir“ und die letzten 10 abgeschlossenen der WG mit Status; die Zahl offener Angebote an mich steht in der Navigation.

## F3 · Duell

### US-F3-1 Herausfordern
- **AK-F3-1a** Given ein anderes Mitglied, eine eigene offene Aufgabe als Einsatz und 3 Züge, When ich herausfordere, Then ist das Duell „offen“; „Zufällig wählen“ füllt alle 3 Züge.
- **AK-F3-1b** Given fremde oder pausierte Einsatz-Aufgabe, ich selbst als Gegner, weniger/mehr als 3 oder ungültige Züge, Then 400 bzw. 409, kein Duell.
- **AK-F3-1c** Given die Gegenperson ist nach R4 für meinen Einsatz abwesend, Then 409; in der Auswahl ist sie als „gerade weg“ deaktiviert.
- **AK-F3-1d** Solange das Duell offen ist, enthält **keine** API-Antwort meine Züge (auch nicht für Gegner, Admins oder die Datenauskunft anderer).
- **AK-F3-1e** When ich mein offenes Duell zurückziehe, Then „zurückgezogen“; nur die herausfordernde Person darf das (sonst 403).

### US-F3-2 Annehmen, spielen, ablehnen
- **AK-F3-2a** Given ein offenes Duell an mich, When ich eine eigene offene Aufgabe als Einsatz und 3 Züge sende, Then wird sofort nach R6 ausgewertet; ich sehe Runde für Runde beide Züge und das Ergebnis.
- **AK-F3-2b** Given ich gewinne, Then geht mein Einsatz an die herausfordernde Person; Given sie gewinnt, geht ihr Einsatz an mich; Given Unentschieden, ändert sich keine Zuweisung. Fälligkeiten bleiben.
- **AK-F3-2c** Given alle 27 × 27 Zugkombinationen, Then stimmt das Ergebnis mit R6 (z. B. eine gewonnene und zwei unentschiedene Runden = Sieg 1:0).
- **AK-F3-2d** When ich ablehne, Then „abgelehnt“, nichts ändert sich. Nur die herausgeforderte Person darf spielen oder ablehnen (403).
- **AK-F3-2e** Given ich habe keine offene Aufgabe, Then kann ich nur ablehnen oder warten.
- **AK-F3-2f** Given eine der beiden ist nach R4 für den Einsatz abwesend, den sie bekommen könnte, When gespielt wird, Then 409, das Duell bleibt offen, keine Züge werden gespeichert.
- **AK-F3-2g** Given das Duell ist nicht mehr offen (auch verfallen nach R5), Then 409; zwei gleichzeitige Annahmen werten nur einmal aus.

### US-F3-3 Duelle ansehen
- **AK-F3-3a** Die Seite zeigt Regeln, „Für dich offen“, „Du wartest auf“ und die letzten 10 abgeschlossenen der WG mit Ergebnis (z. B. „2:1“); beendete lassen sich mit allen Zügen ansehen. Offene Duelle sehen nur die zwei Beteiligten.
- **AK-F3-3b** Die Auswertung ist animiert, ohne Animation bei „Bewegung reduzieren“; das Ergebnis ist auch als Text lesbar (Q-IA-1).

### US-F3-4 Spiel wählen und üben
- **AK-F3-4a** When ich herausfordere, Then wähle ich zuerst das Spiel: Schere, Stein, Papier oder ein Minispiel („Setzkasten“, „Endspiel“, „Fallobst“, „Überschlag“, „Trödelschlacht“).
- **AK-F3-4b** When ich ein Minispiel für ein Duell starte, Then bekomme ich vom Server eine Startlage. Sie gehört zu mir, meiner WG und dem Spiel und bleibt dieselbe, bis jemand dagegen gespielt oder das Duell abgelehnt hat.
- **AK-F3-4c** When ich ein Spiel übe, Then ohne Einsatz, mit zufälliger Startlage, und nichts wird gespeichert.
- **AK-F3-4d** Given meine Herausforderung in einem Spiel ist offen, When ich dieses Spiel neu starte oder erneut herausfordere, Then 409 `DUELL_LAEUFT` mit dem Hinweis, zu warten oder zurückzuziehen. Je Person und Spiel ist höchstens ein Minispiel-Duell offen.
- **AK-F3-4e** Given ein Minispiel im Duell, When ich „Beenden“ wähle, Then fragt die App nach und nennt den Stand, der abgeschickt würde. Beim Üben schließt sich das Spiel ohne Nachfrage.
- **AK-F3-4f** Given eine unterbrochene, noch nicht beendete Partie, When ich sie auf demselben Gerät wieder öffne, Then geht sie am gespeicherten Stand weiter. Überschlag und Trödelschlacht halten bei „Beenden“ und beim Wechsel in den Hintergrund an.

### US-F3-5 Punkte-Duell
- **AK-F3-5a** Given ein Minispiel, When ich herausfordere oder annehme, Then schickt die App nur das Protokoll meiner Eingaben und der Server rechnet die Punkte selbst. Falsch geformte, zu lange, unmögliche oder nicht zum Spiel passende Eingaben ergeben 400; eine fremde oder freigegebene Startlage ergibt 404. Bei jedem Fehler (auch 409 `PERSON_ABWESEND` oder ein unpassender Einsatz) wird nichts gespeichert, dasselbe Protokoll lässt sich erneut schicken.
- **AK-F3-5b** Solange das Duell offen ist, enthält **keine** API-Antwort mein Protokoll oder meine Punkte.
- **AK-F3-5c** When die herausgeforderte Person dieselbe Startlage gespielt hat, Then wird sofort ausgewertet: mehr Punkte gewinnt und gibt den eigenen Einsatz ab (R6), bei Gleichstand bleibt alles. Ergebnis und Verlauf zeigen beide Punktestände.
- **AK-F3-5d** R4 und R5 gelten wie bei Schere, Stein, Papier. Wird ein Duell abgelehnt, zurückgezogen oder verfällt es, werden Protokoll und Punkte im Duell gelöscht.
- **AK-F3-5e** When ich abschicke, Then gilt mein Ergebnis endgültig. Wird das Duell zurückgezogen oder verfällt es (R5, Austritt), bleiben Startlage und Ergebnis: Ich sehe meine Punkte beim nächsten Start (nur ich), und die nächste Herausforderung in diesem Spiel setzt genau dieses Ergebnis ein. Ein neues Protokoll ergibt 400 am Feld `log`.
- **AK-F3-5f** When jemand gegen meine Startlage gespielt oder das Duell abgelehnt hat, Then bekomme ich beim nächsten Start eine neue.

## F4 · Kosten

### US-F4-1 Ausgabe erfassen und bearbeiten
- **AK-F4-1a** Given Betrag (1 bis 10.000.000 Cent), Kategorie (Miete, Nebenkosten, Lebensmittel, Haushalt, Freizeit, Sonstiges), Datum, Zahler und mindestens eine beteiligte Person, When ich speichere, Then ist die Ausgabe in Liste und Salden.
- **AK-F4-1b** Eingabe „12,50“, „12.50“ und „1.234,56“ ergeben 1250, 1250 und 123456 Cent; leer, 0, negativ, mehr als 2 Nachkommastellen oder Text ergeben eine Meldung mit Beispiel, nie stilles Runden.
- **AK-F4-1c** Ohne Zweck wird der Kategoriename gespeichert (höchstens 60 Zeichen). Beim Erfassen Zahler oder Beteiligte, die keine aktuellen Mitglieder sind, sowie leere Beteiligtenliste oder unbekannte Kategorie: 400.
- **AK-F4-1d** Die Anteile werden nach R7 berechnet und je Person angezeigt.
- **AK-F4-1e** Jedes Mitglied darf jede Ausgabe der WG bearbeiten; Salden rechnen neu. Ehemalige, die schon Zahler oder beteiligt waren, dürfen es bleiben; neu hinzufügen (als Zahler oder Beteiligte) geht nur mit aktuellen Mitgliedern, sonst 400.

### US-F4-2 Ausgabe löschen
- **AK-F4-2a** When ich „Löschen“ wähle, Then erst Bestätigung; danach fehlt die Ausgabe in Liste, Auswertung und Salden.
- **AK-F4-2b** When „Rückgängig“ (R10), Then ist sie unverändert wieder da.

### US-F4-3 Liste und Auswertung
- **AK-F4-3a** Die Liste ist nach Datum absteigend, je Monat mit Summe, je Eintrag Zahler, Beteiligte, Betrag und „dein Teil“ bzw. „ohne dich“; filterbar nach Kategorie. Zuerst die 2 neuesten Monate, „Ältere Monate anzeigen“ zeigt alle.
- **AK-F4-3b** Die Übersicht bietet die letzten 6 Monate zur Wahl (Vorgabe: aktueller) mit Gesamt, meinem Anteil, „ohne Miete“, Summen je Kategorie und je Zahler sowie einem 6-Monats-Balken ohne Miete.
- **AK-F4-3c** Summen sind centgenau; die Summe der Kategorien ist gleich der Gesamtsumme. Balken haben Text mit Betrag (Q-IA-1).
- **AK-F4-3d** Ohne Ausgaben erscheint ein Leerzustand mit „Ausgabe erfassen“.

## F5 · Aufteilung und Ausgleich

### US-F5-1 Salden
- **AK-F5-1a** Given Ausgaben und Zahlungen, Then zeigt „Ausgleich“ je Person „bekommt X“, „schuldet X“ oder „ausgeglichen“ nach R8; die Summe ist 0.
- **AK-F5-1b** Given eine ausgetretene oder gelöschte Person mit Saldo ≠ 0, Then steht sie als „Ehemaliges Mitglied“ dabei.

### US-F5-2 Ausgleichen
- **AK-F5-2a** Then schlägt die App nach R9 höchstens n−1 Überweisungen vor; nach allen ist jeder Saldo 0. Bei 0: „Alles ausgeglichen“.
- **AK-F5-2b** Given ich bin beteiligt oder Admin, When ich bei einem Vorschlag „Bezahlt“ wähle, Then entsteht eine Zahlung mit heutigem Datum, und Salden und Vorschläge rechnen neu. Andere: Knopf deaktiviert, Server 403. (Bei Ehemaligen darf die verbleibende Seite oder ein Admin.)
- **AK-F5-2c** Given der Vorschlag passt nicht mehr (Daten geändert, Doppeltipp), Then 409 und keine Zahlung. „Bezahlt“ schickt dafür den gesehenen Stand mit (`lastPaymentId`); 409 gibt es auch, wenn sich die neueste gültige Zahlung seither geändert hat oder dieselbe Überweisung in den letzten 60 Sekunden gebucht wurde.
- **AK-F5-2d** Given gerade „Bezahlt“, When „Rückgängig“ (R10), Then ist die Zahlung entfernt.
- **AK-F5-2e** Die letzten 8 Zahlungen werden mit Datum angezeigt.

## F6 · Einkaufsliste

### US-F6-1 Liste pflegen
- **AK-F6-1a** When ich einen Artikel (1–40 Zeichen, Menge 0–12 Zeichen) hinzufüge, Then sehen ihn alle Mitglieder mit meinem Namen; leer oder zu lang: 400.
- **AK-F6-1b** Schnellvorschläge (Milch, Brot, Eier, Spülmittel, Klopapier, Kaffee, Nudeln, Butter; höchstens 6, ohne bereits gelistete) fügen mit einem Tap hinzu.
- **AK-F6-1c** Jedes Mitglied kann Artikel in den Korb legen und zurücknehmen; „offen“ und „im Korb“ werden gezählt.
- **AK-F6-1d** When ich einen Artikel entferne, Then erst Bestätigung, danach „Rückgängig“ (R10).

### US-F6-2 Einkauf abrechnen
- **AK-F6-2a** Given Artikel im Korb und ein Betrag > 0, When ich abrechne, Then entsteht eine Ausgabe „Einkauf: <Artikel>“ (Artikelnamen nach 40 Zeichen mit „ …“ gekürzt), Kategorie Lebensmittel, heute, von mir bezahlt, auf **alle** Mitglieder; diese Artikel verschwinden, offene bleiben.
- **AK-F6-2b** Given nichts im Korb (auch: jemand anderes hat schon abgerechnet), Then 409 und keine Ausgabe; ungültiger Betrag: 400. Beides ändert nichts (alles oder nichts). Das Abrechnen schickt die angezeigten Artikel im Korb mit (`itemIds`); passt der Korb nicht genau dazu, Then ebenfalls 409 und keine Ausgabe.
- **AK-F6-2c** When ich „Rückgängig“ wähle (R10), Then ist die Ausgabe weg und die Artikel sind wieder im Korb.

## F7 · Anwesenheit

### US-F7-1 Abwesenheit eintragen und löschen
- **AK-F7-1a** Given Von, Bis (Bis ≥ Von, höchstens 366 Tage) und Grund (bis 40 Zeichen, leer = „Abwesend“), When ich eintrage, Then ist sie für die WG sichtbar. Ungültig: 400.
- **AK-F7-1b** Given Mitglied, When ich für jemand anderen eintrage, Then 403; Admins dürfen das.
- **AK-F7-1c** Löschen darf die betroffene Person oder ein Admin (sonst 403), mit Bestätigung und „Rückgängig“ (R10). Löschen verteilt Aufgaben nicht zurück.
- **AK-F7-1d** Die Seite zeigt eine 3-Wochen-Übersicht ab heute je Mitglied (abwesend gestreift und als Text erkennbar) und die Liste laufender und künftiger Abwesenheiten.

### US-F7-2 Keine Aufgaben während der Abwesenheit
- **AK-F7-2a** Given offene Aufgaben mit Fälligkeit im Zeitraum (Grenztage eingeschlossen), When ich eintrage, Then werden sie nach R3 verteilt, und die Meldung nennt die Anzahl.
- **AK-F7-2b** Aufgaben mit Fälligkeit außerhalb und pausierte bleiben.
- **AK-F7-2c** Rotation (R1), automatische Zuteilung (R2), Tausch und Duell (R4) geben keine Aufgabe an Abwesende; nur wenn **alle** abwesend sind, gelten die Rückfälle aus R1 bis R3.
- **AK-F7-2d** Überlappende Abwesenheiten sind erlaubt und wirken als Vereinigung.

## D · Datenschutz

### US-D-1 Meine Daten ansehen
- **AK-D-1a** When ich die Datenauskunft anfordere, Then erhalte ich JSON (in der App ansehbar, kopierbar, als Datei ladbar) mit Konto (Name, E-Mail, Anmeldeart, Rolle), WG-Name, meinen Aufgaben, Erledigtem, Tausch, Duellen, Ausgaben (bezahlt oder beteiligt), Zahlungen, Abwesenheiten, von mir angelegten Artikeln und Exportdatum.
- **AK-D-1b** Die Auskunft enthält keine Passwort-Hashes, Tokens, E-Mails anderer oder verdeckte Züge anderer.
- **AK-D-1c** Die Seite „Datenschutz“ nennt, was gespeichert wird und dass es weder Werbung noch Tracking gibt.

### US-D-2 Konto löschen
- **AK-D-2a** Given Passwort-Konto, When ich mit richtigem Passwort bestätige, Then sind Konto, Name, E-Mail, Anmeldeverknüpfungen, Abwesenheiten und alle Sitzungen gelöscht; falsches Passwort: 403, nichts gelöscht.
- **AK-D-2b** Given Konto nur mit Apple/Google, Then bestätige ich durch Eintippen von „LÖSCHEN“ (SEC darf strenger verlangen: neues ID-Token).
- **AK-D-2c** Then werden meine Aufgaben wie beim Austritt verteilt (AK-A-6a bis 6c); Ausgaben, Zahlungen, Erledigtes und Duellverlauf bleiben unter „Ehemaliges Mitglied“.
- **AK-D-2d** Die App sagt vorher, dass das nicht rückgängig geht (Ausnahme zu R10). Danach kann ich mich mit den alten Daten nicht anmelden.

## M · Mobile und Darstellung

### US-M-1 Auf Handy, Tablet und PC nutzen
- **AK-M-1a** Unter 760 px: Tab-Leiste unten (Mein Plan, WG-Plan, Kosten, Einkauf, Mehr), Dialoge als Bottom-Sheet. 760–1119 px: schmale Leiste links mit 8 Bereichen. Ab 1120 px: Seitenleiste mit Beschriftung, „Mein Plan“ zweispaltig.
- **AK-M-1b** Bei 320 px Breite kein seitliches Scrollen der Seite; Tippziele mindestens 44 px.
- **AK-M-1c** Alles ist mit Tastatur bedienbar; Dialoge halten den Fokus, schließen mit Escape und geben ihn zurück; axe ohne schwere Befunde (Q-IA-1).
- **AK-M-1d** Lade-, Leer- und Fehlerzustände sind sichtbar; bei nicht erreichbarem Server kommt eine Meldung mit „Erneut versuchen“, Eingaben bleiben erhalten.

### US-M-2 Darstellung wählen
- **AK-M-2a** Ich wähle Hell, Dunkel oder System (Knopf oben oder „Mehr“); die Wahl bleibt nach Neuladen. „System“ folgt der Geräteeinstellung.
- **AK-M-2b** Beide Modi erfüllen die Kontraste nach WCAG 2.2 AA.

### US-M-3 Native App (Capacitor)
- **AK-M-3a** Die App heißt „WG-Planer“ (`de.wgplaner.app`); `cap sync` läuft für Android und iOS, die CI baut eine Android-Testversion.
- **AK-M-3b** Die Server-Adresse kommt aus dem Build (`VITE_API_URL`) und lässt sich auf dem Anmeldebildschirm ändern; sie wird per `/api/health` geprüft, bei Fehlschlag bleibt die alte.
- **AK-M-3c** Native Anmeldungen nutzen ein Bearer-Token, das nach App-Neustart erhalten bleibt und beim Abmelden gelöscht wird.
- **AK-M-3d** Der Android-Zurück-Knopf schließt zuerst offene Dialoge, dann geht er eine Seite zurück.
- Gerätetests auf iPhone und Android kann nur Philipp durchführen (kein Mac, kein Gerät in der Agenten-Umgebung).
