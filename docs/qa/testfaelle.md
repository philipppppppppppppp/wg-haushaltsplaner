# Testfälle je Akzeptanzkriterium

Stand: 28.12.2026, #22 · Q-FE-2: Jedes Kriterium aus [`user-stories.md`](../anforderungen/user-stories.md) hat hier mindestens einen automatischen Test oder eine begründete Lücke („Lücke:“).

`npm run test:faelle` meldet Kriterien ohne Test und ohne Begründung, solche, die hier fehlen, und Einträge dieser Tabelle, deren Datei oder Testname es nicht (laufend) gibt. Gezählt werden nur IDs in den Namen laufender Tests, keine Kommentare, `skip` oder `todo`. `npm run test:faelle -- --liste` zeigt alle Fundstellen; die Tabelle nennt je Kriterium höchstens drei (Browser, Server oder Spielregeln, Oberfläche). Das Skript prüft nur, dass die ID im Namen steht, nicht, was der Test prüft. Inhaltlich wurden Stichproben gelesen, nicht alle Tests.


## Anmeldung, WG und Konto

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-A-1a | `server/src/features/auth/routes.test.ts`: AK-A-1a, AK-A-1c, AK-A-3a: Browser bekommt ein Cookie, die App das Token<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-1a legt ein Konto an, meldet an und führt ins Onboarding |  |
| AK-A-1b | `server/src/features/auth/http.test.ts`: AK-A-1b, AK-A-1c, AK-A-1e: 400, 409 und 401 im Vertragsformat<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-1b zeigt ungültige Angaben am Feld und sendet nichts |  |
| AK-A-1c | `server/src/db/migrations.auth.test.ts`: AK-A-1c: E-Mail ist ohne Groß-/Kleinschreibung eindeutig<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-1c meldet eine vergebene E-Mail am Feld |  |
| AK-A-1d | `server/src/db/seed-cli.test.ts`: AK-A-1d: legt die Demo-WG an, ist wiederholbar, und Anna kann sich anmelden<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-1d meldet an und zeigt die Startseite, ohne WG das Onboarding |  |
| AK-A-1e | `server/src/features/auth/http.test.ts`: AK-A-1b, AK-A-1c, AK-A-1e: 400, 409 und 401 im Vertragsformat<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-1e zeigt bei falschen Zugangsdaten die Meldung des Servers, Eingaben bleiben |  |
| AK-A-1f | `server/src/features/auth/routes.test.ts`: AK-A-1d, AK-A-1e, AK-A-1f: falsches Passwort 401, nach zu vielen Versuchen 429<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-1f sagt bei zu vielen Versuchen, wann es wieder geht (429) |  |
| AK-A-2a | `server/src/features/auth/http.test.ts`: AK-A-2a, AK-A-2b, AK-A-2c, AK-A-7e: Nonce, Social Login, kein Passwort<br>`client/src/features/auth/AuthPage.test.tsx`: AK-A-2a zeigt keine Knöpfe ohne eingerichtete Anbieter | Knöpfe geprüft; die Anmeldung selbst ist in der App noch nicht eingebaut (#19). |
| AK-A-2b | `server/src/db/migrations.auth.test.ts`: AK-A-2b: eine Anbieter-Kennung gehört zu genau einem Konto | Lücke: Server geprüft. In der App fehlen die Anmeldung beim Anbieter und die Frage nach dem Anzeigenamen (#19, offen). |
| AK-A-2c | `server/src/features/auth/social.test.ts`: AK-A-2c: 401 bei %s, kein Konto<br>`server/src/features/auth/social.test.ts`: AK-A-2c: 401 bei fremder Signatur, manipuliertem Inhalt, HS256 und „none“<br>`server/src/features/auth/social.test.ts`: AK-A-2c: jede Nonce gilt nur einmal und nur 10 Minuten | Nur Server, mit selbst signierten Tokens; nicht gegen Apple oder Google. |
| AK-A-2d | `server/src/features/auth/routes.test.ts`: AK-A-2b, AK-A-2c, AK-A-2d: mit Google anmelden, Fehlerfälle |  |
| AK-A-3a | `server/src/features/auth/routes.test.ts`: AK-A-1a, AK-A-1c, AK-A-3a: Browser bekommt ein Cookie, die App das Token<br>`client/src/app/App.test.tsx`: AK-A-3a bleibt mit gültiger Sitzung angemeldet |  |
| AK-A-3b | `e2e/konto.spec.ts`: Name und Passwort ändern, das zweite Gerät wird abgemeldet @handy<br>`server/src/features/auth/routes.test.ts`: AK-A-2b, AK-A-3b, AK-M-3c: Name ändern und abmelden<br>`client/src/app/App.test.tsx`: AK-A-3b beendet beim Abmelden die Sitzung und zeigt die Anmeldung |  |
| AK-A-3c | `server/src/middleware/http.test.ts`: AK-A-3c: ohne, mit abgelaufener oder manipulierter Sitzung 401<br>`client/src/app/App.test.tsx`: AK-A-3c führt bei 401 zur Anmeldung |  |
| AK-A-3d | `server/src/middleware/http.test.ts`: AK-A-3d: Cookie ohne X-WG-Client wird abgelehnt und nichts geändert |  |
| AK-A-4a | `server/src/features/wg/routes.test.ts`: AK-A-4a, AK-A-4c, AK-A-4d, AK-A-4e: gründen und mit Code beitreten<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-A-4a lädt nur Alleinwohnende mit dem Einladungscode ein |  |
| AK-A-4b | `server/src/features/wg/service.test.ts`: AK-A-4b: Code NAME-XXXXXX ohne verwechselbare Zeichen<br>`server/src/features/wg/service.test.ts`: AK-A-4b: bei einer Kollision wird neu gewürfelt<br>`server/src/db/seed.test.ts`: AK-A-4b: die Demo-WG hat den Code KASTANIE-7K2QXM, Anna ist Admin |  |
| AK-A-4c | `server/src/features/wg/routes.test.ts`: AK-A-4a, AK-A-4c, AK-A-4d, AK-A-4e: gründen und mit Code beitreten<br>`client/src/features/onboarding/Onboarding.test.tsx`: AK-A-4c tritt mit Code bei, Groß/Klein und Leerzeichen am Rand egal |  |
| AK-A-4d | `e2e/konto.spec.ts`: WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy<br>`server/src/features/wg/routes.test.ts`: AK-A-4a, AK-A-4c, AK-A-4d, AK-A-4e: gründen und mit Code beitreten<br>`client/src/features/onboarding/Onboarding.test.tsx`: AK-A-4d verlangt einen Code |  |
| AK-A-4e | `server/src/features/wg/routes.test.ts`: AK-A-4a, AK-A-4c, AK-A-4d, AK-A-4e: gründen und mit Code beitreten<br>`client/src/features/onboarding/Onboarding.test.tsx`: AK-A-4e meldet 409 auch beim Gründen |  |
| AK-A-4f | `server/src/features/anwesenheit/routes.test.ts`: AK-A-4f: ohne WG 409 KEINE_WG<br>`client/src/features/onboarding/Onboarding.test.tsx`: AK-A-4f führt bei 409 KEINE_WG aus der App ins Onboarding |  |
| AK-A-4g | `server/src/features/duell/routes.test.ts`: Q-SE-3, AK-A-4g: Duelle, Aufgaben und Personen einer anderen WG sind 404 |  |
| AK-A-5a | `e2e/konto.spec.ts`: WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy<br>`server/src/features/wg/service.test.ts`: AK-A-5a: Name, Code, Mitglieder mit Rolle und „gerade weg“<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-5a zeigt Name, Code, Mitglieder mit Rolle und „gerade weg“ |  |
| AK-A-5b | `e2e/konto.spec.ts`: WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy<br>`server/src/features/wg/routes.test.ts`: AK-A-5b, AK-A-5c: neuer Code und Adminrecht nur durch Admins<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-5b erneuert den Code erst nach Nachfrage |  |
| AK-A-5c | `e2e/konto.spec.ts`: WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy<br>`server/src/features/wg/routes.test.ts`: AK-A-5b, AK-A-5c: neuer Code und Adminrecht nur durch Admins<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-5c macht zum Admin und sagt vorher, dass es bleibt |  |
| AK-A-5d | `e2e/konto.spec.ts`: WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy<br>`server/src/features/duell/integration.test.ts`: Duell und Mitgliedschaft (R5, AK-A-5d, AK-A-6a)<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-5d entfernt erst nach Nachfrage und nennt die verteilten Aufgaben |  |
| AK-A-5e | `e2e/konto.spec.ts`: WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy<br>`server/src/features/wg/routes.test.ts`: AK-A-5d, AK-A-5e: entfernen und rückgängig<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-5e holt das Mitglied mit „Rückgängig“ zurück |  |
| AK-A-6a | `e2e/konto.spec.ts`: WG verlassen: Mitglied, letzter Admin, letztes Mitglied @handy<br>`server/src/features/duell/integration.test.ts`: Duell und Mitgliedschaft (R5, AK-A-5d, AK-A-6a)<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-6a sagt vorher die Folgen und führt danach ins Onboarding |  |
| AK-A-6b | `e2e/konto.spec.ts`: WG verlassen: Mitglied, letzter Admin, letztes Mitglied @handy<br>`server/src/features/wg/routes.test.ts`: AK-A-6a, AK-A-6b: verlassen<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-6b sagt dem letzten Admin, wer Admin wird |  |
| AK-A-6c | `e2e/konto.spec.ts`: WG verlassen: Mitglied, letzter Admin, letztes Mitglied @handy<br>`server/src/features/wg/service.test.ts`: AK-A-6c: geht die letzte Person, werden WG, Daten und Code gelöscht<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-6c warnt das letzte Mitglied, dass die WG gelöscht wird |  |
| AK-A-6d | `e2e/konto.spec.ts`: WG verlassen: Mitglied, letzter Admin, letztes Mitglied @handy<br>`server/src/features/wg/service.test.ts`: AK-A-6d: wer zurückkommt, ist Mitglied (nicht Admin) und hat den alten Platz |  |
| AK-A-7a | `e2e/konto.spec.ts`: Name und Passwort ändern, das zweite Gerät wird abgemeldet @handy<br>`server/src/features/auth/routes.test.ts`: AK-A-7a bis AK-A-7e: Passwort ändern<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-7a bestätigt und lässt mich angemeldet |  |
| AK-A-7b | `e2e/konto.spec.ts`: Name und Passwort ändern, das zweite Gerät wird abgemeldet @handy<br>`server/src/features/auth/http.test.ts`: AK-A-7b: falsches altes Passwort ergibt 403 am Feld, die Sitzung bleibt<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-7b meldet das falsche alte Passwort am Feld |  |
| AK-A-7c | `e2e/konto.spec.ts`: Name und Passwort ändern, das zweite Gerät wird abgemeldet @handy<br>`server/src/features/auth/service.test.ts`: AK-A-7a, AK-A-7b, AK-A-7c: ändert nur mit altem Passwort und gültigem neuem<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-7c prüft die Länge vor dem Senden |  |
| AK-A-7d | `e2e/konto.spec.ts`: Name und Passwort ändern, das zweite Gerät wird abgemeldet @handy<br>`server/src/features/auth/service.test.ts`: AK-A-7d: wird das Passwort während einer Anmeldung geändert, scheitert sie<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-7d sagt vorher, dass andere Geräte abgemeldet werden |  |
| AK-A-7e | `server/src/features/auth/http.test.ts`: AK-A-2a, AK-A-2b, AK-A-2c, AK-A-7e: Nonce, Social Login, kein Passwort<br>`client/src/features/mehr/Mehr.test.tsx`: AK-A-7e fehlt ohne Passwort (nur Apple oder Google) |  |

## F1 Haushaltsplan

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F1-1a | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-1a, AK-F1-1b: anlegen mit getrimmtem Titel, mit und ohne Person<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-1a legt ohne Person an und nennt, wer anfängt |  |
| AK-F1-1b | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-1a, AK-F1-1b: anlegen mit getrimmtem Titel, mit und ohne Person<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-1b nennt abwesende Personen als „gerade weg“ und lässt sie wählen |  |
| AK-F1-1c | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-1c: ungültige Eingaben melden das Feld und speichern nichts<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-1c prüft Titel und Datum, ohne etwas zu senden |  |
| AK-F1-1d | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-1d, AK-F1-4c: bearbeiten und pausieren; leerer oder falscher Patch 400<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-1d sendet beim Bearbeiten nur das Geänderte |  |
| AK-F1-2a | `server/src/features/einkauf/routes.test.ts`: AK-F1-2a: die Übersicht zählt offene Artikel und zeigt höchstens 6<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-2a beschriftet die Fälligkeit %s als „%s“ |  |
| AK-F1-2b | `server/src/features/haushaltsplan/service.test.ts`: AK-F1-2b: zählt meine Erledigungen von heute und den 6 Tagen davor<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-2b nennt in der Überschrift %s |  |
| AK-F1-2c | `server/src/features/haushaltsplan/service.test.ts`: AK-F1-2c: die Zahl aller Aufgaben unterscheidet die beiden Leerzustände<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-2c zeigt „Alles erledigt“, wenn nur ich nichts habe |  |
| AK-F1-2d | `e2e/anwesenheit.spec.ts`: eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy<br>`server/src/features/anwesenheit/routes.test.ts`: AK-F1-2d: die Übersicht zeigt laufende Abwesenheiten und die der nächsten 14 Tage<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-2d zeigt Anfragen und die letzten erledigten Aufgaben |  |
| AK-F1-3a | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-3a, AK-F1-3b, AK-F1-3c, AK-F1-3e: abhaken und rückgängig<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-3a hakt ab, nennt die nächste Person und lädt neu |  |
| AK-F1-3b | `e2e/anwesenheit.spec.ts`: wer weg ist, bekommt nichts: Tausch, Duell, Zuteilung und Rotation (AK-F7-2b, 2c, 2d) @handy<br>`server/src/features/haushaltsplan/routes.test.ts`: AK-F1-3a, AK-F1-3b, AK-F1-3c, AK-F1-3e: abhaken und rückgängig<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-3b nennt die Person, die der Server wählt (Abwesende übersprungen, R1) |  |
| AK-F1-3c | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-3a, AK-F1-3b, AK-F1-3c, AK-F1-3e: abhaken und rückgängig<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-3c zeigt „Erledigt“ nur an eigenen aktiven Aufgaben |  |
| AK-F1-3d | `server/src/features/haushaltsplan/service.test.ts`: AK-F1-3d: pausiert oder veraltete Fälligkeit 409, Doppeltipp rotiert nur einmal<br>`server/src/features/haushaltsplan/routes.test.ts`: AK-F1-3d: pausierte Aufgabe lässt sich nicht abhaken<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-3d rotiert beim Doppeltipp nur einmal |  |
| AK-F1-3e | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-3a, AK-F1-3b, AK-F1-3c, AK-F1-3e: abhaken und rückgängig<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-3e macht das Abhaken mit „Rückgängig“ zurück und lädt neu |  |
| AK-F1-3f | `e2e/gesamt.spec.ts`: drei Personen durch F1 bis F7, am Ende sind die Salden in Summe 0 @handy<br>`client/src/features/mein-plan/MeinPlan.test.tsx`: AK-F1-3f braucht vom Start einen Tap, auch mit der Tastatur |  |
| AK-F1-4a | `server/src/features/haushaltsplan/service.test.ts`: AK-F1-4a: Intervall, Person, Fälligkeit und bis zu 3 folgende Personen<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-4a zeigt alle Aufgaben mit Intervall, Person, Fälligkeit und „Danach“ |  |
| AK-F1-4b | `server/src/features/haushaltsplan/service.test.ts`: AK-F1-4b (Server-Anteil): die Liste liefert Person und „pausiert“ zum Filtern<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-4b filtert nach Meine, Aktiv und Pausiert |  |
| AK-F1-4c | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-1d, AK-F1-4c: bearbeiten und pausieren; leerer oder falscher Patch 400<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-4c pausiert und setzt fort und lädt neu |  |
| AK-F1-5a | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-5a, AK-F1-5b, AK-F1-5c: löschen nur Admins, wiederherstellen innerhalb 10 Minuten<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-5a sperrt „Löschen“ für Mitglieder mit sichtbarer Erklärung |  |
| AK-F1-5b | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-5a, AK-F1-5b, AK-F1-5c: löschen nur Admins, wiederherstellen innerhalb 10 Minuten<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-5b löscht erst nach Bestätigung; „Abbrechen“ ist vorausgewählt |  |
| AK-F1-5c | `server/src/features/haushaltsplan/routes.test.ts`: AK-F1-5a, AK-F1-5b, AK-F1-5c: löschen nur Admins, wiederherstellen innerhalb 10 Minuten<br>`client/src/features/wg-plan/WgPlan.test.tsx`: AK-F1-5c stellt mit „Rückgängig“ wieder her |  |

## F2 Tauschen

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F2-1a | `server/src/features/tausch/routes.test.ts`: AK-F2-1a, AK-F2-2a: anbieten und annehmen, ohne und mit Gegenaufgabe<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-1a bietet ohne Gegenaufgabe an |  |
| AK-F2-1b | `server/src/features/tausch/routes.test.ts`: AK-F2-1b: fremde, pausierte oder unpassende Aufgaben<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-1b bietet nur eigene aktive Aufgaben und Aufgaben der gewählten Person an, nicht mich selbst |  |
| AK-F2-1c | `server/src/features/tausch/service.test.ts`: AK-F2-1c: nie an Abwesende, weder heute noch am Fälligkeitstag<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-1c weist auf Abwesende hin und zeigt die Meldung, wer weg ist |  |
| AK-F2-1d | `server/src/features/tausch/service.test.ts`: AK-F2-1d (Server-Anteil): allein oder ohne eigene Aufgabe entsteht nichts<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-1d erklärt %s, was zu tun ist |  |
| AK-F2-2a | `server/src/features/tausch/routes.test.ts`: AK-F2-1a, AK-F2-2a: anbieten und annehmen, ohne und mit Gegenaufgabe<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-2a nimmt an und sagt, wer jetzt was macht |  |
| AK-F2-2b | `server/src/features/tausch/routes.test.ts`: AK-F2-2b, AK-F2-2c, AK-F2-2d: ablehnen, zurückziehen, nur die richtige Seite<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-2b lehnt ab |  |
| AK-F2-2c | `server/src/features/tausch/routes.test.ts`: AK-F2-2b, AK-F2-2c, AK-F2-2d: ablehnen, zurückziehen, nur die richtige Seite<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-2c bietet „Annehmen“ nur für Angebote an mich und „Zurückziehen“ nur für meine |  |
| AK-F2-2d | `server/src/features/tausch/routes.test.ts`: AK-F2-2b, AK-F2-2c, AK-F2-2d: ablehnen, zurückziehen, nur die richtige Seite<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-2d erklärt ein nicht mehr offenes Angebot und lädt neu |  |
| AK-F2-2e | `server/src/features/tausch/routes.test.ts`: AK-F7-2c, AK-F2-2e: an oder von Abwesenden 409, das Angebot bleibt offen<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-2e weist vor dem Annehmen auf Abwesende hin (%i) |  |
| AK-F2-2f | `server/src/features/tausch/service.test.ts`: AK-F2-2f: „Für dich“, „Von dir“ und die letzten 10 abgeschlossenen der WG<br>`client/src/features/tausch/Tausch.test.tsx`: AK-F2-2f zeigt „Für dich“, „Von dir“ und den Verlauf mit Status |  |

## F3 Duell

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F3-1a | `e2e/duell.spec.ts`: vom Plan aus herausfordern mit „Zufällig wählen“ (AK-F3-1a) @handy<br>`server/src/features/duell/routes.test.ts`: AK-F3-1a, AK-F3-2a: fremder oder pausierter Einsatz wird abgelehnt<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-1a sendet Gegner, Einsatz und drei Züge |  |
| AK-F3-1b | `server/src/domain/duelRules.test.ts`: AK-F3-1b: genau drei gültige Züge<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-1b verlangt drei Züge und setzt den Fokus auf die fehlende Runde |  |
| AK-F3-1c | `server/src/features/duell/routes.test.ts`: AK-F3-1c, AK-F3-2f: an oder von Abwesenden 409, das Duell bleibt offen<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-1c Abwesende sind „gerade weg“ und nicht wählbar |  |
| AK-F3-1d | `server/src/features/duell/secrecy.test.ts`: AK-F3-1d: keine Antwort hängt von den Zügen offener oder ungespielter Duelle ab<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-1d zeigt bei offenen Duellen keine Züge |  |
| AK-F3-1e | `server/src/features/duell/routes.test.ts`: AK-F3-1e, AK-F3-2d: nur die richtige Seite, danach ist das Duell zu<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-1e zieht die eigene Herausforderung zurück |  |
| AK-F3-2a | `server/src/features/duell/routes.test.ts`: AK-F3-2a, AK-F3-2b: spielen wertet aus und gibt die Aufgabe weiter<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-2a wertet aus und zeigt Runde für Runde beide Züge |  |
| AK-F3-2b | `server/src/features/duell/routes.test.ts`: AK-F3-2a, AK-F3-2b: spielen wertet aus und gibt die Aufgabe weiter<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-2b nennt die Folge, wenn %s |  |
| AK-F3-2c | `server/src/domain/duelRules.test.ts`: AK-F3-2c: Schere schlägt Papier, Papier schlägt Stein, Stein schlägt Schere |  |
| AK-F3-2d | `server/src/features/duell/routes.test.ts`: AK-F3-1e, AK-F3-2d: nur die richtige Seite, danach ist das Duell zu<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-2d lehnt ab |  |
| AK-F3-2e | `server/src/features/duell/service.test.ts`: AK-F3-2e: ohne eigene offene Aufgabe bleibt nur ablehnen oder warten<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-2e erklärt ohne eigene Aufgabe: ablehnen oder warten |  |
| AK-F3-2f | `server/src/features/duell/routes.test.ts`: AK-F3-1c, AK-F3-2f: an oder von Abwesenden 409, das Duell bleibt offen<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-2f weist auf Abwesende hin; bei 409 bleibt alles eingegeben |  |
| AK-F3-2g | `server/src/features/duell/integration.test.ts`: Zwei gleichzeitige Annahmen (AK-F3-2g)<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-2g erklärt, wenn das Duell nicht mehr offen ist, und lädt neu |  |
| AK-F3-3a | `server/src/db/seed.test.ts`: AK-F3-3a: ein offenes Duell von Jonas an Mira, für Anna nicht sichtbar<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-3a zeigt Spiele, offene Duelle und den Verlauf; Beendete lassen sich ansehen |  |
| AK-F3-3b | `client/src/features/duelle/Duelle.test.tsx`: AK-F3-3b die Animation lässt sich überspringen |  |
| AK-F3-4a | `e2e/minispiele.spec.ts`: AK-F3-4a: beim Herausfordern steht zuerst die Wahl unter sechs Spielen @handy |  |
| AK-F3-4b | `server/src/features/duell/minigame.test.ts`: Startlage (AK-F3-4b, AK-F3-5a) |  |
| AK-F3-4c | `e2e/minispiele.spec.ts`: AK-F3-4c, AK-F3-4e: üben: spielen und beenden, ohne Einsatz und ohne Nachfrage @handy | Dass die Startlage beim Üben zufällig ist, prüft kein Test ausdrücklich. |
| AK-F3-4d | `server/src/features/duell/minigame.test.ts`: Je Person und Spiel höchstens ein offenes Duell (AK-F3-4d) |  |
| AK-F3-4e | `e2e/minispiele.spec.ts`: AK-F3-4c, AK-F3-4e: üben: spielen und beenden, ohne Einsatz und ohne Nachfrage @handy |  |
| AK-F3-4f | `e2e/minispiele.spec.ts`: AK-F3-4f: Zurück verlässt das Spiel nicht; nach dem Schließen geht es weiter @handy | Das Anhalten im Hintergrund prüfen zusätzlich `Ueberschlag.test.tsx` und `Troedelschlacht.test.tsx` (ohne AK-ID). |
| AK-F3-5a | `server/src/features/duell/minigame.test.ts`: Startlage (AK-F3-4b, AK-F3-5a) |  |
| AK-F3-5b | `server/src/features/duell/secrecy.test.ts`: AK-F3-5b: ebenso hängt keine Antwort von Protokoll oder Punkten eines Minispiels ab |  |
| AK-F3-5c | `server/src/db/seed.test.ts`: AK-F3-3a, AK-F3-5c: ein offenes und ein gespieltes Setzkasten-Duell<br>`client/src/features/duelle/Duelle.test.tsx`: AK-F3-5c: Punktestand statt Runden, im Verlauf und im Ergebnis |  |
| AK-F3-5d | `server/src/features/duell/minigame.test.ts`: R4 und R5 gelten unverändert (AK-F3-5d) |  |
| AK-F3-5e | `server/src/features/duell/minigame.test.ts`: Ein abgeschicktes Ergebnis gilt endgültig (AK-F3-5e) |  |
| AK-F3-5f | `server/src/features/duell/minigame.test.ts`: Freigeben: erst nach Spielen oder Ablehnen (AK-F3-5f) |  |

## F4 Kosten

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F4-1a | `e2e/kosten.spec.ts`: Ausgabe erfassen, ändern, löschen und rückgängig @handy<br>`server/src/features/kosten/routes.test.ts`: AK-F4-1a, AK-F4-1c, AK-F4-1d: anlegen teilt nach R7, ohne Zweck gilt die Kategorie<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-1a sendet Cent, Kategorie, Datum, Zahler und Beteiligte |  |
| AK-F4-1b | `e2e/kosten.spec.ts`: Ausgabe erfassen, ändern, löschen und rückgängig @handy<br>`server/src/features/kosten/service.test.ts`: AK-F4-1b: nur 1 bis 10.000.000 ganze Cent, sonst 400 mit Beispiel, nie gerundet<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-1b meldet falsche Beträge am Feld und sendet nichts |  |
| AK-F4-1c | `server/src/features/kosten/routes.test.ts`: AK-F4-1a, AK-F4-1c, AK-F4-1d: anlegen teilt nach R7, ohne Zweck gilt die Kategorie<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-1c verlangt eine beteiligte Person und lässt den Zweck weg, wenn er leer ist |  |
| AK-F4-1d | `e2e/kosten.spec.ts`: Ausgabe erfassen, ändern, löschen und rückgängig @handy<br>`server/src/domain/money.test.ts`: AK-F4-1d: 10,00 € auf 3 = 3,34 / 3,33 / 3,33 (R7)<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-1d zeigt die Anteile je Person |  |
| AK-F4-1e | `e2e/kosten.spec.ts`: Ausgabe erfassen, ändern, löschen und rückgängig @handy<br>`server/src/features/kosten/routes.test.ts`: AK-F4-1e, AK-F4-2a, AK-F4-2b: ändern, löschen, zurückholen<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-1e bearbeitet; Ehemalige dürfen Zahler und beteiligt bleiben |  |
| AK-F4-2a | `e2e/kosten.spec.ts`: Ausgabe erfassen, ändern, löschen und rückgängig @handy<br>`server/src/features/kosten/routes.test.ts`: AK-F4-1e, AK-F4-2a, AK-F4-2b: ändern, löschen, zurückholen<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-2a fragt nach; „Abbrechen“ löscht nichts |  |
| AK-F4-2b | `e2e/kosten.spec.ts`: Ausgabe erfassen, ändern, löschen und rückgängig @handy<br>`server/src/features/kosten/routes.test.ts`: AK-F4-1e, AK-F4-2a, AK-F4-2b: ändern, löschen, zurückholen<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-2b löscht und macht mit „Rückgängig“ rückgängig |  |
| AK-F4-3a | `e2e/kosten.spec.ts`: Filter, ältere Monate und Übersicht<br>`server/src/features/kosten/routes.test.ts`: AK-F4-3a, AK-F4-3d: Monate seitenweise, gefiltert, Vorgabe 2 Monate<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-3a zeigt je Monat die Summe und je Eintrag Zahler, Beteiligte und Anteil |  |
| AK-F4-3b | `e2e/kosten.spec.ts`: Filter, ältere Monate und Übersicht<br>`server/src/db/seed.test.ts`: AK-F4-3b, AK-F5-1a, AK-F6-1c: Ausgaben aus 6 Monaten, Zahlungen und Einkaufsliste<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-3b zeigt Gesamt, Anteil, ohne Miete, Kategorien und Zahler |  |
| AK-F4-3c | `e2e/kosten.spec.ts`: Filter, ältere Monate und Übersicht<br>`server/src/features/kosten/routes.test.ts`: AK-F4-3b, AK-F4-3c: Auswertung des aktuellen und eines leeren Monats<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-3c Säulen nennen den Betrag; der Name beginnt mit dem sichtbaren Text |  |
| AK-F4-3d | `e2e/kosten.spec.ts`: Filter, ältere Monate und Übersicht<br>`server/src/features/kosten/routes.test.ts`: AK-F4-3a, AK-F4-3d: Monate seitenweise, gefiltert, Vorgabe 2 Monate<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F4-3d zeigt ohne Ausgaben einen Leerzustand mit „Ausgabe erfassen“ |  |

## F5 Aufteilung und Ausgleich

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F5-1a | `e2e/kosten.spec.ts`: alle Vorschläge bezahlen, bis jeder Saldo 0 ist, dann rückgängig @handy<br>`server/src/db/seed.test.ts`: AK-F4-3b, AK-F5-1a, AK-F6-1c: Ausgaben aus 6 Monaten, Zahlungen und Einkaufsliste<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F5-1a zeigt meinen Saldo und führt zum Ausgleich |  |
| AK-F5-1b | `e2e/kosten.spec.ts`: ehemaliges Mitglied: bleibt mit Saldo sichtbar, alte Ausgabe änderbar, nicht neu wählbar<br>`server/src/features/aufteilung/service.test.ts`: AK-F5-1b: %s mit Saldo bleibt als „Ehemaliges Mitglied“ dabei<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F5-1b führt Ehemalige mit Saldo auf |  |
| AK-F5-2a | `e2e/kosten.spec.ts`: alle Vorschläge bezahlen, bis jeder Saldo 0 ist, dann rückgängig @handy<br>`server/src/domain/money.test.ts`: AK-F5-2a: die größte Schuld geht an das größte Guthaben, neu bewertet nach jeder Zahlung<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F5-2a zeigt die Vorschläge, ohne Salden „Alles ausgeglichen“ |  |
| AK-F5-2b | `e2e/kosten.spec.ts`: alle Vorschläge bezahlen, bis jeder Saldo 0 ist, dann rückgängig @handy<br>`server/src/features/aufteilung/routes.test.ts`: AK-F5-2b, AK-F5-2c: nur Beteiligte und Admins zahlen, und nur einmal<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F5-2b trägt „Bezahlt“ mit den Werten des Vorschlags ein |  |
| AK-F5-2c | `e2e/kosten.spec.ts`: zwei Personen gleichzeitig: veralteter Vorschlag bucht nichts (AK-F5-2c)<br>`server/src/features/aufteilung/routes.test.ts`: AK-F5-2b, AK-F5-2c: nur Beteiligte und Admins zahlen, und nur einmal<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F5-2c schickt nach dem Neuladen den neuen Stand mit |  |
| AK-F5-2d | `e2e/kosten.spec.ts`: alle Vorschläge bezahlen, bis jeder Saldo 0 ist, dann rückgängig @handy<br>`server/src/features/aufteilung/routes.test.ts`: AK-F5-2d: rückgängig nur 10 Minuten, nur wer es getan hat oder ein Admin<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F5-2d macht „Bezahlt“ rückgängig |  |
| AK-F5-2e | `e2e/kosten.spec.ts`: alle Vorschläge bezahlen, bis jeder Saldo 0 ist, dann rückgängig @handy<br>`server/src/features/aufteilung/service.test.ts`: AK-F5-2e: die letzten 8 Zahlungen, neueste zuerst<br>`client/src/features/kosten/Kosten.test.tsx`: AK-F5-2e zeigt die letzten Zahlungen mit Datum |  |

## F6 Einkaufsliste

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F6-1a | `e2e/einkauf.spec.ts`: Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy<br>`server/src/features/einkauf/routes.test.ts`: AK-F6-1a, AK-F6-1b: hinzufügen trimmt, Menge darf leer sein oder fehlen<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-1a fügt Artikel mit Menge hinzu und zeigt, von wem er ist |  |
| AK-F6-1b | `e2e/einkauf.spec.ts`: Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy<br>`server/src/features/einkauf/routes.test.ts`: AK-F6-1a, AK-F6-1b: hinzufügen trimmt, Menge darf leer sein oder fehlen<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-1b fügt einen Schnellvorschlag mit einem Tap hinzu |  |
| AK-F6-1c | `e2e/einkauf.spec.ts`: Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy<br>`server/src/db/seed.test.ts`: AK-F4-3b, AK-F5-1a, AK-F6-1c: Ausgaben aus 6 Monaten, Zahlungen und Einkaufsliste<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-1c legt in den Korb, zählt beides und nimmt den Fokus mit |  |
| AK-F6-1d | `e2e/einkauf.spec.ts`: Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy<br>`server/src/features/einkauf/routes.test.ts`: AK-F6-1c, AK-F6-1d: in den Korb, entfernen, zurückholen<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-1d lässt den Fokus nach dem Entfernen auf der Abschnittsüberschrift |  |
| AK-F6-2a | `e2e/einkauf.spec.ts`: Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy<br>`server/src/features/einkauf/routes.test.ts`: AK-F6-2a, AK-F6-2b, AK-F6-2c: abrechnen und zurücknehmen<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-2a sendet den Betrag in Cent und meldet die Aufteilung |  |
| AK-F6-2b | `e2e/einkauf.spec.ts`: zwei Personen rechnen denselben Korb ab: nur eine Ausgabe (AK-F6-2b)<br>`server/src/features/einkauf/routes.test.ts`: AK-F6-2a, AK-F6-2b, AK-F6-2c: abrechnen und zurücknehmen<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-2b lehnt einen ungültigen Betrag ab und sendet nichts |  |
| AK-F6-2c | `e2e/einkauf.spec.ts`: Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy<br>`server/src/features/einkauf/routes.test.ts`: AK-F6-2a, AK-F6-2b, AK-F6-2c: abrechnen und zurücknehmen<br>`client/src/features/einkauf/Einkauf.test.tsx`: AK-F6-2c macht das Abrechnen rückgängig |  |

## F7 Anwesenheit

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-F7-1a | `e2e/anwesenheit.spec.ts`: eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy<br>`server/src/features/anwesenheit/routes.test.ts`: AK-F7-1a, AK-F7-2a: eintragen trimmt, leerer Grund heißt „Abwesend“, Aufgaben werden verteilt<br>`client/src/features/anwesenheit/Anwesenheit.test.tsx`: AK-F7-1a „Dieses Wochenende“ ab %s |  |
| AK-F7-1b | `e2e/anwesenheit.spec.ts`: eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy<br>`server/src/features/anwesenheit/routes.test.ts`: AK-F7-1b: für andere nur Admins, fremde Personen gibt es nicht<br>`client/src/features/anwesenheit/Anwesenheit.test.tsx`: AK-F7-1b Admins wählen die Person, vorbelegt mit sich selbst |  |
| AK-F7-1c | `e2e/anwesenheit.spec.ts`: eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy<br>`server/src/features/anwesenheit/routes.test.ts`: AK-F7-1c: löschen darf nur die Person oder ein Admin, mit Rückgängig<br>`client/src/features/anwesenheit/Anwesenheit.test.tsx`: Löschen (AK-F7-1c) |  |
| AK-F7-1d | `e2e/anwesenheit.spec.ts`: eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy<br>`server/src/features/anwesenheit/service.test.ts`: AK-F7-1d: nur laufende und künftige, nach Beginn<br>`client/src/features/anwesenheit/Anwesenheit.test.tsx`: AK-F7-1d zeigt 21 Tage ab heute je Mitglied, „weg“ gestreift und als Text |  |
| AK-F7-2a | `e2e/anwesenheit.spec.ts`: eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy<br>`server/src/features/anwesenheit/routes.test.ts`: AK-F7-1a, AK-F7-2a: eintragen trimmt, leerer Grund heißt „Abwesend“, Aufgaben werden verteilt<br>`client/src/features/anwesenheit/Anwesenheit.test.tsx`: AK-F7-2a nennt die Zahl der verteilten Aufgaben |  |
| AK-F7-2b | `e2e/anwesenheit.spec.ts`: wer weg ist, bekommt nichts: Tausch, Duell, Zuteilung und Rotation (AK-F7-2b, 2c, 2d) @handy<br>`server/src/features/anwesenheit/service.test.ts`: AK-F7-2b: außerhalb des Zeitraums und pausierte bleiben |  |
| AK-F7-2c | `e2e/anwesenheit.spec.ts`: wer weg ist, bekommt nichts: Tausch, Duell, Zuteilung und Rotation (AK-F7-2b, 2c, 2d) @handy<br>`server/src/domain/assignment.test.ts`: AK-F7-2c: bei Überfälligem zählt, wer heute da ist, sonst die Fälligkeit |  |
| AK-F7-2d | `e2e/anwesenheit.spec.ts`: wer weg ist, bekommt nichts: Tausch, Duell, Zuteilung und Rotation (AK-F7-2b, 2c, 2d) @handy<br>`server/src/domain/presence.test.ts`: AK-F7-2d: Grenztage zählen, Überlappungen wirken als Vereinigung |  |

## Datenschutz

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-D-1a | `e2e/datenschutz.spec.ts`: Auskunft ansehen und als Datei laden: eigene Daten, nichts Fremdes @handy<br>`server/src/features/datenschutz/routes.test.ts`: AK-D-1a, AK-D-1b: die Auskunft enthält die eigenen Daten, nichts Geheimes<br>`client/src/features/datenschutz/Datenschutz.test.tsx`: AK-D-1a geht auch ohne WG, vom Onboarding aus |  |
| AK-D-1b | `e2e/datenschutz.spec.ts`: Auskunft ansehen und als Datei laden: eigene Daten, nichts Fremdes @handy<br>`server/src/features/datenschutz/routes.test.ts`: AK-D-1a, AK-D-1b: die Auskunft enthält die eigenen Daten, nichts Geheimes |  |
| AK-D-1c | `e2e/datenschutz.spec.ts`: Auskunft ansehen und als Datei laden: eigene Daten, nichts Fremdes @handy<br>`client/src/features/datenschutz/Datenschutz.test.tsx`: AK-D-1c nennt in Alltagssprache, was gespeichert wird, ohne Werbung und Tracking |  |
| AK-D-2a | `e2e/datenschutz.spec.ts`: Konto löschen: falsches Passwort tut nichts, richtiges lässt „Ehemaliges Mitglied“ zurück @handy<br>`server/src/db/migrations.auth.test.ts`: AK-D-2a: nur gelöschte Konten sind ohne E-Mail, und dann auch ohne Passwort<br>`client/src/features/datenschutz/Datenschutz.test.tsx`: AK-D-2a löscht mit Passwort, zeigt die Anmeldung und räumt das Gerät auf |  |
| AK-D-2b | `server/src/features/datenschutz/routes.test.ts`: AK-D-2b: ohne Passwort-Konto bestätigt LÖSCHEN, sonst 400<br>`client/src/features/datenschutz/Datenschutz.test.tsx`: AK-D-2b ohne Passwort bestätigt das Wort „LÖSCHEN“ |  |
| AK-D-2c | `e2e/datenschutz.spec.ts`: Konto löschen: falsches Passwort tut nichts, richtiges lässt „Ehemaliges Mitglied“ zurück @handy<br>`server/src/features/datenschutz/service.test.ts`: AK-D-2c: Aufgaben wandern, offene Angebote verfallen, Jonas wird nachrücken<br>`client/src/features/datenschutz/Datenschutz.test.tsx`: AK-D-2c sagt, was mit Aufgaben, WG und Ausgaben geschieht |  |
| AK-D-2d | `e2e/datenschutz.spec.ts`: Konto löschen: falsches Passwort tut nichts, richtiges lässt „Ehemaliges Mitglied“ zurück @handy<br>`server/src/features/datenschutz/routes.test.ts`: AK-D-2a, AK-D-2d: nach dem Löschen sind Cookie, Token und Anmeldung wertlos<br>`client/src/features/datenschutz/Datenschutz.test.tsx`: AK-D-2d warnt vorher, dass es nicht rückgängig geht |  |

## Mobile und Darstellung

| AK-ID | Tests (Datei: Testname) | Hinweis oder Lücke |
|---|---|---|
| AK-M-1a | `e2e/darstellung.spec.ts`: Navigation und Dialog passen sich der Breite an (AK-M-1a)<br>`client/src/app/App.test.tsx`: AK-M-1a führt alle Bereiche in der Reihenfolge des Prototyps, die zusätzlichen markiert |  |
| AK-M-1b | `client/src/lib/theme.test.ts`: AK-M-1b Tippziele sind mindestens 44 px groß | Zusätzlich 320 px mit DejaVu Sans (`darstellung.spec.ts`). |
| AK-M-1c | `client/src/app/App.test.tsx`: AK-M-1c bietet einen Sprunglink und setzt nach dem Seitenwechsel den Fokus auf den Inhalt |  |
| AK-M-1d | `client/src/app/App.test.tsx`: AK-M-1d zeigt beim Start den Ladezustand |  |
| AK-M-2a | `client/src/app/App.test.tsx`: AK-M-2a speichert die Wahl aus „Mehr“ und folgt bei „System“ dem Gerät |  |
| AK-M-2b | `client/src/lib/theme.test.ts`: AK-M-2b %s auf %s erreicht 4,5:1 in Hell und Dunkel |  |
| AK-M-3a | keiner | Lücke: Es gibt noch keine Capacitor-Konfiguration, keine Android- und iOS-Projekte und keinen CI-Bau (#20, offen). |
| AK-M-3b | `server/src/overview/routes.test.ts`: AK-M-3b: health ohne Anmeldung | Lücke: Getestet ist nur `/api/health`. Die Server-Adresse lässt sich auf dem Anmeldebildschirm noch nicht ändern (#19, offen). |
| AK-M-3c | `server/src/features/auth/routes.test.ts`: AK-A-2b, AK-A-3b, AK-M-3c: Name ändern und abmelden | Nur mit nachgestellter nativer Plattform und am Server; auf keinem Gerät geprüft (#19, #20). |
| AK-M-3d | keiner | Lücke: Der Zurück-Knopf ist nicht behandelt (nur im Spielrahmen, `useBackGuard`); gehört zu #19 (offen). |
