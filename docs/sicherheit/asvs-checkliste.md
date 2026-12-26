# OWASP ASVS Level 1 · Checkliste (Q-SE-4)

Grundlage: **OWASP ASVS 5.0.0**, Level 1, Nummern abgeglichen mit der offiziellen CSV (Tag `v5.0.0` in `OWASP/ASVS`). Die Texte sind sinngemäß gekürzt; maßgeblich ist das Original. Abgehakt wird in #23, jeweils mit Nachweis (Test, Datei oder Begründung).

Status: **offen** · erfüllt · nicht erfüllt · nicht anwendbar

| ID | Anforderung (gekürzt) | Vorgesehen durch | Status | Nachweis |
|---|---|---|---|---|
| 1.2.1 | Ausgaben passend zum Kontext kodieren (HTML, Header) | React, JSON-API | offen | |
| 1.2.2 | URLs sicher zusammensetzen, nur sichere Protokolle | FE | offen | |
| 1.2.3 | JavaScript/JSON nicht durch Eingaben veränderbar | `res.json` | offen | |
| 1.2.4 | Parametrisierte Datenbankabfragen | BE | offen | |
| 1.2.5 | Kein Einschleusen von Betriebssystembefehlen | keine Shell-Aufrufe | offen | |
| 1.3.2 | Kein `eval` oder dynamische Code-Ausführung | ESLint, CSP | offen | |
| 2.1.1 | Regeln zur Eingabeprüfung dokumentiert | `openapi.yaml` | offen | |
| 2.2.1 | Eingaben gegen erwartete Struktur und Grenzen prüfen | zod | offen | |
| 2.2.2 | Prüfung auf dem Server | zod, Services | offen | |
| 2.3.1 | Abläufe nur in der richtigen Reihenfolge (Status von Tausch, Duell) | Services | offen | |
| 3.2.1 | Antworten nicht im falschen Kontext darstellbar | `nosniff`, CSP | offen | |
| 3.2.2 | Text als Text rendern | React | offen | |
| 3.3.1 | Cookie `Secure` und Präfix `__Host-` | Login-Konzept 3 | offen | |
| 3.4.1 | HSTS mit mindestens 1 Jahr | helmet | offen | |
| 3.4.2 | CORS nur mit Liste erlaubter Ursprünge | Login-Konzept 5 | offen | |
| 3.5.1 | CSRF-Schutz | Login-Konzept 4 | offen | |
| 3.5.2 | Geschützte Funktionen nicht ohne CORS-Vorabfrage aufrufbar | `X-WG-Client` | offen | |
| 3.5.3 | Änderungen nie per GET | Vertrag | offen | |
| 4.1.1 | Passender `Content-Type` mit Zeichensatz | Express | offen | |
| 6.1.1 | Schutz vor Raten dokumentiert, ohne böswillige Sperren | Login-Konzept 7 | offen | |
| 6.2.1 | Passwort mindestens 8 Zeichen | Login-Konzept 1 | offen | |
| 6.2.2 | Passwort änderbar | US-A-7, Login-Konzept 1 | offen | |
| 6.2.3 | Ändern verlangt altes und neues Passwort | `PUT /api/auth/password`, Login-Konzept 1 | offen | |
| 6.2.4 | Abgleich mit mindestens 3000 häufigen Passwörtern | Login-Konzept 1 | offen | |
| 6.2.5 | Keine Vorgaben zu Zeichenarten | Login-Konzept 1 | offen | |
| 6.2.6 | Passwortfelder maskiert | FE | offen | |
| 6.2.7 | Einfügen und Passwort-Manager erlaubt | FE | offen | |
| 6.2.8 | Passwort unverändert prüfen | Login-Konzept 1 | offen | |
| 6.3.1 | Versuchsgrenzen wie dokumentiert | Middleware | offen | |
| 6.3.2 | Keine Standardkonten | Seed nicht in Produktion | offen | |
| 6.4.1 | Vom System erzeugte Codes zufällig und befristet | Einladungscode ist zufällig, läuft aber nicht ab | offen | in #23 bewerten |
| 6.4.2 | Keine Sicherheitsfragen | nicht vorhanden | offen | |
| 7.2.1 | Sitzungsprüfung im Server | `requireAuth` | offen | |
| 7.2.2 | Dynamische Sitzungstokens | Login-Konzept 2 | offen | |
| 7.2.3 | Zufällig, mindestens 128 Bit | 256 Bit | offen | |
| 7.2.4 | Neues Token bei Anmeldung, altes endet | Login-Konzept 2 | offen | |
| 7.4.1 | Beendete Sitzung serverseitig ungültig | Login-Konzept 2 | offen | |
| 7.4.2 | Alle Sitzungen enden bei Kontolöschung | Datenschutz | offen | |
| 8.1.1 | Zugriffsregeln dokumentiert | `berechtigungen.md` | offen | |
| 8.2.1 | Funktionen nur mit Recht | Middleware | offen | |
| 8.2.2 | Daten nur mit Recht (IDOR/BOLA) | Q-SE-3-Tests | offen | |
| 8.3.1 | Durchsetzung im Server | Middleware, Services | offen | |
| 9.1.1 | Signatur der ID-Tokens prüfen | jose | offen | |
| 9.1.2 | Algorithmen-Liste, nie `none` | nur RS256 | offen | |
| 9.1.3 | Schlüssel nur aus festen Quellen | feste JWKS-URLs | offen | |
| 9.2.1 | Gültigkeitszeitraum prüfen | jose | offen | |
| 11.4.1 | Nur anerkannte Hashverfahren | scrypt, SHA-256 | offen | |
| 12.1.1 | Nur TLS 1.2 und 1.3 | Betrieb (Proxy/Hoster) | offen | |
| 12.2.1 | TLS für alle Verbindungen von außen | Betrieb | offen | HTTP-Test im Heimnetz beachten |
| 12.2.2 | Öffentlich vertrauenswürdige Zertifikate | Betrieb | offen | |
| 13.4.1 | Keine `.git`-Daten im Betrieb erreichbar | Docker-Image | offen | |
| 14.2.1 | Keine sensiblen Daten in URL oder Query | Vertrag | offen | |
| 14.3.1 | Daten im Client nach Abmelden entfernt | FE | offen | |
| 15.1.1 | Fristen für verwundbare Pakete festgelegt | `bedrohungsmodell.md` | offen | |
| 15.2.1 | Keine Pakete über der Frist | `npm audit` | offen | |
| 15.3.1 | Antworten nur mit nötigen Feldern | Vertragstests | offen | |

## Nicht aufgenommen (Level 1, für diese App nicht anwendbar)

| IDs | Grund |
|---|---|
| 1.3.1, 1.5.1 | kein HTML-Editor, kein XML |
| 4.4.1 | keine WebSockets |
| 5.2.1, 5.2.2, 5.3.1, 5.3.2 | kein Datei-Upload |
| 10.4.1 bis 10.4.5 | die App ist kein OAuth-Autorisierungsserver |
| 11.3.1, 11.3.2 | die App verschlüsselt selbst nichts |
