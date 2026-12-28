# OWASP ASVS Level 1 · Checkliste (Q-SE-4)

Grundlage: **OWASP ASVS 5.0.0**, Level 1, Nummern abgeglichen mit der offiziellen CSV (Tag `v5.0.0` in `OWASP/ASVS`). Die Texte sind sinngemäß gekürzt; maßgeblich ist das Original. Geprüft in #23 am 28.12.2026, jeweils mit Nachweis (Test, Datei oder Begründung). Pfade ohne Ordner am Anfang liegen in `server/src/`. Die Mängel M1, M2 stehen im Bericht [`reviews/2026-12-28-asvs-level-1.md`](reviews/2026-12-28-asvs-level-1.md), die Liste zu „Versuch N“ in [`docs/qa/integrationstests/m4.md`](../qa/integrationstests/m4.md) (kommt mit #22).

**Ergebnis:** 70 Anforderungen auf Level 1. 52 erfüllt, 4 nicht erfüllt, 14 nicht anwendbar.

Status: **offen** · erfüllt · nicht erfüllt · nicht anwendbar

| ID | Anforderung (gekürzt) | Vorgesehen durch | Status | Nachweis |
|---|---|---|---|---|
| 1.2.1 | Ausgaben passend zum Kontext kodieren (HTML, Header) | React, JSON-API | erfüllt | React gibt Text als Text aus, kein `dangerouslySetInnerHTML` im Client (Suche). API liefert nur JSON. Versuch 12: HTML in jedem Textfeld blieb Text |
| 1.2.2 | URLs sicher zusammensetzen, nur sichere Protokolle | FE | erfüllt | `client/src/api/client.ts` baut URLs mit `encodeURIComponent` und `URLSearchParams`, Ziele sind relative `/api`-Pfade; keine Links aus Eingaben |
| 1.2.3 | JavaScript/JSON nicht durch Eingaben veränderbar | `res.json` | erfüllt | Antworten nur über `res.json`; Client baut kein Skript aus Daten; CSP `script-src 'self'` (`middleware/http.test.ts`: „setzt genau die Werte aus dem Konzept“) |
| 1.2.4 | Parametrisierte Datenbankabfragen | BE | erfüllt | nur `db.prepare` mit `?` oder `@name`; die wenigen `${…}` im SQL sind feste Spalten- und Tabellennamen aus dem Code (Suche) |
| 1.2.5 | Kein Einschleusen von Betriebssystembefehlen | keine Shell-Aufrufe | erfüllt | kein `child_process` außerhalb der Tests (Suche) |
| 1.3.2 | Kein `eval` oder dynamische Code-Ausführung | ESLint, CSP | erfüllt | kein `eval`, kein `new Function` in `server/`, `client/`, `spiele/` (Suche); CSP erlaubt kein `unsafe-eval` |
| 2.1.1 | Regeln zur Eingabeprüfung dokumentiert | `openapi.yaml` | erfüllt | `docs/api/openapi.yaml`, `konventionen.md`. Die neuen Regeln aus #23 (Datum 2000 bis 2099, Unsichtbares gilt als leer) stehen in `berechtigungen.md`; die Datumsgrenze nennt auch der Vertrag am Schema `Date` |
| 2.2.1 | Eingaben gegen erwartete Struktur und Grenzen prüfen | zod | erfüllt | zod `strictObject` in jedem `routes.ts` über `http/routes.ts`; `test/integration.m4.test.ts`, `features/*/routes.test.ts`, `test/sicherheit.test.ts`; Versuche 9 und 10 |
| 2.2.2 | Prüfung auf dem Server | zod, Services | erfüllt | alle Prüfungen liegen im Server; die Versuche gingen ohne Client direkt an die API |
| 2.3.1 | Abläufe nur in der richtigen Reihenfolge (Status von Tausch, Duell) | Services | erfüllt | Zustand wird in der Transaktion geprüft (z. B. `openDuel` in `features/duell/service.ts`); `features/tausch/service.test.ts` und `features/duell/service.test.ts` (409 bei beendetem Angebot) |
| 3.2.1 | Antworten nicht im falschen Kontext darstellbar | `nosniff`, CSP | erfüllt | `nosniff`, CSP, `Content-Type` JSON; `middleware/http.test.ts`; Versuch 1 |
| 3.2.2 | Text als Text rendern | React | erfüllt | React-Ausgabe; Versuch 12 im Browser |
| 3.3.1 | Cookie `Secure` und Präfix `__Host-` | Login-Konzept 3 | erfüllt | `__Host-wg_session`, `Secure`: `middleware/http.test.ts` „in Produktion heißt das Cookie __Host-wg_session“, `test/sicherheit.test.ts` (auch beim Löschen); Versuch 2 |
| 3.4.1 | HSTS mit mindestens 1 Jahr | helmet | erfüllt | `max-age=31536000; includeSubDomains` (`middleware/http.test.ts`, Versuch 1). Wirkt erst über HTTPS, siehe 12.2.1 |
| 3.4.2 | CORS nur mit Liste erlaubter Ursprünge | Login-Konzept 5 | erfüllt | feste Liste, nie `*`: `middleware/http.test.ts` „fremde Seiten bekommen keine Freigabe“; Versuch 3 |
| 3.5.1 | CSRF-Schutz | Login-Konzept 4 | erfüllt | `middleware/csrf.ts`; `middleware/http.test.ts` „Cookie ohne X-WG-Client wird abgelehnt“; Versuch 4 |
| 3.5.2 | Geschützte Funktionen nicht ohne CORS-Vorabfrage aufrufbar | `X-WG-Client` | erfüllt | `X-WG-Client` erzwingt die Vorabfrage, fremde Ursprünge bekommen keine Freigabe; Versuche 3 und 4 |
| 3.5.3 | Änderungen nie per GET | Vertrag | erfüllt | GET-Routen lesen nur; `GET` auf Ändern-Pfade ergibt 404 (Versuch 5); Verlängern der Sitzung ist die einzige Schreibaktion bei GET |
| 4.1.1 | Passender `Content-Type` mit Zeichensatz | Express | erfüllt | Express setzt `application/json; charset=utf-8` bzw. den Dateityp; Versuche 1 und 6 |
| 6.1.1 | Schutz vor Raten dokumentiert, ohne böswillige Sperren | Login-Konzept 7 | erfüllt | `login-konzept.md` Abschnitt 7, keine Sperre nur nach E-Mail. Die Grenze für den ganzen Server beim Beitreten kann aber alle bremsen (Restrisiko T11) |
| 6.2.1 | Passwort mindestens 8 Zeichen | Login-Konzept 1 | erfüllt | 8 bis 128: `lib/password.test.ts` „erlaubt 8 bis 128 Zeichen“ |
| 6.2.2 | Passwort änderbar | US-A-7, Login-Konzept 1 | erfüllt | `features/auth/routes.test.ts` „Passwort ändern“; `client/src/features/mehr/PasswordDialog.tsx` |
| 6.2.3 | Ändern verlangt altes und neues Passwort | `PUT /api/auth/password`, Login-Konzept 1 | erfüllt | `features/auth/service.test.ts` „ändert nur mit altem Passwort und gültigem neuem“ |
| 6.2.4 | Abgleich mit mindestens 3000 häufigen Passwörtern | Login-Konzept 1 | erfüllt | rund 10 000 Einträge: `lib/password.test.ts` „die Sperrliste hat mindestens 3000 Einträge“ |
| 6.2.5 | Keine Vorgaben zu Zeichenarten | Login-Konzept 1 | erfüllt | `lib/password.test.ts` „ohne Vorgaben an Zeichenarten“ |
| 6.2.6 | Passwortfelder maskiert | FE | erfüllt | `type="password"` in `AuthForm.tsx`, `PasswordDialog.tsx`, `DeleteDialog.tsx` |
| 6.2.7 | Einfügen und Passwort-Manager erlaubt | FE | erfüllt | kein `onPaste`-Verbot; `autocomplete` `current-password`/`new-password` in denselben Dateien |
| 6.2.8 | Passwort unverändert prüfen | Login-Konzept 1 | erfüllt | `secret()` in `http/routes.ts` trimmt und kürzt nicht; `lib/password.test.ts` |
| 6.3.1 | Versuchsgrenzen wie dokumentiert | Middleware | erfüllt | `middleware/rateLimit.test.ts` (alle Grenzen aus Abschnitt 7); Versuch 7 |
| 6.3.2 | Keine Standardkonten | Seed nicht in Produktion | erfüllt | `db/seed-cli.test.ts` „bricht in der Produktion ab“; keine Konten in den Migrationen |
| 6.4.1 | Vom System erzeugte Codes zufällig und befristet | Einladungscode ist zufällig, läuft aber nicht ab | **nicht erfüllt** | Der Einladungscode ist zufällig (`crypto.randomInt`, rund 1 Milliarde Möglichkeiten), läuft aber nicht ab. Er ersetzt kein Passwort, nur ein angemeldetes Konto kann ihn nutzen. Mangel M1 |
| 6.4.2 | Keine Sicherheitsfragen | nicht vorhanden | erfüllt | keine Sicherheitsfragen vorhanden (Vertrag, Client) |
| 7.2.1 | Sitzungsprüfung im Server | `requireAuth` | erfüllt | `requireAuth` in `middleware/auth.ts`; `middleware/http.test.ts` „ohne, mit abgelaufener oder manipulierter Sitzung 401“ |
| 7.2.2 | Dynamische Sitzungstokens | Login-Konzept 2 | erfüllt | zufälliges Token je Anmeldung, kein fester Schlüssel: `middleware/sessions.ts` |
| 7.2.3 | Zufällig, mindestens 128 Bit | 256 Bit | erfüllt | 32 Zufallsbytes (`randomToken`), nur als SHA-256 gespeichert: `features/auth/service.test.ts` „nur Hashes“ |
| 7.2.4 | Neues Token bei Anmeldung, altes endet | Login-Konzept 2 | erfüllt | `features/auth/service.test.ts` „jedes Mal mit neuem Token; die alte Sitzung endet“ |
| 7.4.1 | Beendete Sitzung serverseitig ungültig | Login-Konzept 2 | erfüllt | `middleware/http.test.ts` „nach dem Abmelden ist das alte Cookie wertlos“ |
| 7.4.2 | Alle Sitzungen enden bei Kontolöschung | Datenschutz | erfüllt | `features/datenschutz/service.ts` (`endAllSessions`), `features/datenschutz/routes.test.ts` |
| 8.1.1 | Zugriffsregeln dokumentiert | `berechtigungen.md` | erfüllt | `berechtigungen.md` |
| 8.2.1 | Funktionen nur mit Recht | Middleware | erfüllt | `requireAuth`, `requireWg`, `requireAdmin`; `features/*/routes.test.ts` (401, 403, 409) |
| 8.2.2 | Daten nur mit Recht (IDOR/BOLA) | Q-SE-3-Tests | erfüllt | `test/integration.zweiwgs.test.ts`: jede Operation aus `openapi.yaml` mit Mitgliedern einer zweiten WG; Monate, Summen und Salden der zweiten WG exakt geprüft |
| 8.3.1 | Durchsetzung im Server | Middleware, Services | erfüllt | Rolle und WG je Anfrage aus der Datenbank; `middleware/http.test.ts` „Entfernen wirkt sofort“ |
| 9.1.1 | Signatur der ID-Tokens prüfen | jose | erfüllt | `features/auth/social.test.ts` „401 bei fremder Signatur, manipuliertem Inhalt“ (mit Testschlüsseln, nicht mit Apple/Google) |
| 9.1.2 | Algorithmen-Liste, nie `none` | nur RS256 | erfüllt | nur `RS256`; derselbe Test mit HS256 und `none` |
| 9.1.3 | Schlüssel nur aus festen Quellen | feste JWKS-URLs | erfüllt | feste JWKS-URLs in `features/auth/social.ts`, Header des Tokens bestimmt keine Quelle |
| 9.2.1 | Gültigkeitszeitraum prüfen | jose | erfüllt | `social.test.ts`: abgelaufenes Token, fehlendes `exp` |
| 11.4.1 | Nur anerkannte Hashverfahren | scrypt, SHA-256 | erfüllt | scrypt (Passwörter), SHA-256 (Tokens, Nonces): `lib/password.ts`, `middleware/sessions.ts` |
| 12.1.1 | Nur TLS 1.2 und 1.3 | Betrieb (Proxy/Hoster) | **nicht erfüllt** | Der Server spricht nur HTTP. TLS braucht einen Proxy oder Hoster; den gibt es noch nicht. Mangel M2 |
| 12.2.1 | TLS für alle Verbindungen von außen | Betrieb | **nicht erfüllt** | wie 12.1.1; Mangel M2 |
| 12.2.2 | Öffentlich vertrauenswürdige Zertifikate | Betrieb | **nicht erfüllt** | wie 12.1.1; Mangel M2 |
| 13.4.1 | Keine `.git`-Daten im Betrieb erreichbar | Docker-Image | erfüllt | ausgeliefert wird nur `client/dist`; `/.git/config` und `/.env` liefern die Startseite (Versuch 8). Ein Docker-Image gibt es noch nicht; dann erneut prüfen |
| 14.2.1 | Keine sensiblen Daten in URL oder Query | Vertrag | erfüllt | Token nur in Cookie oder Header, Passwort und Code nur im Body; Query enthält nur Monate und Anzahl (`openapi.yaml`) |
| 14.3.1 | Daten im Client nach Abmelden entfernt | FE | erfüllt | nach dem Abmelden kein Token, Cookie oder Inhalt mehr (Versuch 13, `client/src/app/App.test.tsx`). Der letzte Zahler wird beim Abmelden gelöscht, Spielstände bleiben absichtlich im Browser (`client/src/features/mehr/Mehr.test.tsx` „AK-A-3a vergisst den letzten Zahler, Spielstände bleiben“) |
| 15.1.1 | Fristen für verwundbare Pakete festgelegt | `bedrohungsmodell.md` | erfüllt | `bedrohungsmodell.md`, „Fristen für Abhängigkeiten“ |
| 15.2.1 | Keine Pakete über der Frist | `npm audit` | erfüllt | `npm audit` am 28.12.2026: 0 Funde; CI prüft `--audit-level=high` (`quality-gate.yml`) |
| 15.3.1 | Antworten nur mit nötigen Feldern | Vertragstests | erfüllt | Vertragsschemas mit `additionalProperties: false`, jede Antwort wird in den Tests dagegen geprüft (`test/contract.ts`) |

## Nicht anwendbar (nachgeprüft am 28.12.2026)

| IDs | Grund |
|---|---|
| 1.3.1, 1.5.1 | kein HTML-Editor, kein XML (Spielprotokolle sind kurze Zeichenketten mit eigener Prüfung in `spiele/`) |
| 4.4.1 | keine WebSockets |
| 5.2.1, 5.2.2, 5.3.1, 5.3.2 | kein Datei-Upload (die Datenauskunft ist nur ein Download) |
| 10.4.1 bis 10.4.5 | die App ist kein OAuth-Autorisierungsserver |
| 11.3.1, 11.3.2 | die App verschlüsselt selbst nichts |
