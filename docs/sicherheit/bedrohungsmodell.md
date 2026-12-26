# Bedrohungsmodell (SEC)

Stand: 26.12.2026 · Gilt für WG-Planer (Web, iOS, Android) mit eigenem Server und SQLite. Ein Entwurfspapier: Ob die Maßnahmen wirken, belegen erst die Tests in #9, #10 und die Prüfung in #23.

## Werte

| Wert | Warum schützenswert |
|---|---|
| Konto: E-Mail, Name, Passwort-Hash, Apple-/Google-Kennung | Übernahme des Kontos, Wiederverwendung des Passworts anderswo |
| Sitzungen (Cookie, Token) | Zugriff ohne Passwort |
| WG-Daten: Aufgaben, Ausgaben, Zahlungen, Salden | Privatleben und Geld |
| Abwesenheiten | Verraten, wann eine Wohnung leer ist |
| Einladungscode | Eintritt in die WG |
| Verdeckte Duell-Züge | Fairness |
| Datenbank-Datei und Backups | Enthalten alles oben |

## Angreifer

| Kürzel | Wer |
|---|---|
| A1 | Unbekannte aus dem Internet oder WLAN (ohne Konto, oder mit selbst angelegtem) |
| A2 | Mitglied einer anderen WG |
| A3 | Mitglied der eigenen WG oder ehemaliges Mitglied |
| A4 | Fremde Webseite im Browser eines angemeldeten Mitglieds |
| A5 | Wer ein fremdes Handy, einen Rechner oder ein Backup in die Hand bekommt |

## Bedrohungen und Gegenmaßnahmen

„RR“ nennt das Restrisiko, das bleibt und bewusst getragen wird.

| Nr. | Bedrohung | Wer | Gegenmaßnahme | Restrisiko | Q-Regel | Umsetzung |
|---|---|---|---|---|---|---|
| T1 | Fremde WG-Daten über geratene IDs lesen oder ändern | A2 | `wg_id` nur aus der Sitzung, jede Abfrage filtert danach, fremde ID ergibt 404, Test je Endpunkt | RR: ein vergessener Filter in neuem Code, deshalb Tests Pflicht | Q-SE-3 | BE, API, QA |
| T2 | Mitglied führt Admin-Aktion oder fremde Aktion aus | A3 | Rolle je Anfrage aus der Datenbank, Matrix in `berechtigungen.md`, Prüfung im Server | RR: alle Admins sind gleichberechtigt und können einander entfernen | Q-SE-3 | SEC, BE |
| T3 | Passwörter raten oder ausprobieren | A1 | scrypt, Liste häufiger Passwörter, Grenzen je IP (IPv6 nach Präfix) und E-Mail, beim Ändern je Konto | RR: verteiltes Raten über viele IPs, kein zweiter Faktor | Q-SE-4 | SEC |
| T4 | Datenbank oder Backup wird entwendet | A5 | Passwörter nur als scrypt-Hash, Sitzungen nur als SHA-256 | RR: Datenbank ist nicht verschlüsselt, Inhalte sind lesbar. Zugriffsschutz beim Betrieb | Q-SE-4 | SEC, MAINT |
| T5 | Gefälschtes oder fremdes Apple-/Google-Token | A1 | Signatur gegen JWKS, nur RS256, `iss`, `aud`, `exp` | RR: kompromittierter Anbieter | Q-SE-4 | SEC |
| T6 | Abgefangenes ID-Token erneut verwenden | A1 | Vom Server ausgegebene Einmal-Nonce, 10 Minuten gültig | RR: Wer ID-Token samt Nonce vor der ersten Nutzung abfängt, kann beides einlösen, denn die Nonce ist nicht an das Gerät gebunden. Schutz davor nur durch HTTPS und das Gerät selbst | Q-SE-4 | SEC |
| T7 | Konto übernehmen über gleiche E-Mail | A1 | Nie automatisch verknüpfen (AK-A-2d), nur vom Anbieter bestätigte E-Mail | RR: Wer eine fremde E-Mail zuerst per Passwort registriert, sperrt die echte Person aus (keine E-Mail-Bestätigung, kein Zurücksetzen) | Q-SE-4 | SEC |
| T8 | Sitzung stehlen (XSS, gestohlenes Gerät) | A1, A5 | Browser: httpOnly-Cookie, CSP, React-Ausgabe ohne `dangerouslySetInnerHTML`; Ablauf, „überall abmelden“, Passwort ändern beendet andere Sitzungen und verlangt das alte Passwort | RR: Token der nativen App ist ohne sicheren Speicher für Root/Backup lesbar | Q-SE-4 | SEC, FE |
| T9 | Mitlesen im Netz | A1 | HTTPS im Betrieb, `Secure`-Cookie, HSTS | RR: Test im Heimnetz über HTTP ist lesbar; dort nur erfundene Daten | Q-SE-4 | OPS |
| T10 | Fremde Seite löst Änderungen aus (CSRF) | A4 | Pflicht-Header `X-WG-Client`, `SameSite=Lax`, Origin-Prüfung, CORS ohne Credentials | keines bekannt | Q-SE-4 | SEC |
| T11 | Einladungscode erraten | A1 | 6 Zufallszeichen, Grenzen je Konto, IP und insgesamt | RR: Angreifer kann mit Fehlversuchen das Beitreten bis zu 1 Stunde blockieren | Q-SE-3 | SEC, BE |
| T12 | Entferntes Mitglied tritt mit dem alten Code wieder bei | A3 | Zugriff endet sofort; Admin kann den Code erneuern; die App weist nach dem Entfernen darauf hin | RR: Bis zur Erneuerung gilt der Code | Q-SE-3 | FE, BE |
| T13 | SQL-Injection, kaputte Eingaben | A1 | Nur Prepared Statements, zod mit `strictObject`, Body höchstens 100 KB | keines bekannt | Q-ZU-1 | BE, API |
| T14 | Herausfinden, wer ein Konto hat | A1 | Anmeldung mit einheitlicher Meldung und gleicher Rechenzeit | RR: Registrierung sagt „E-Mail vergeben“ (AK-A-1c), nur durch Grenzen gebremst | Q-SE-4 | SEC |
| T15 | Server überlasten (scrypt, viele Anfragen) | A1 | Grenzen, Passwort höchstens 128 Zeichen, Body-Limit | RR: kein Schutz gegen verteilte Überlast | Q-ZU-1 | SEC |
| T16 | Passwörter, Tokens oder E-Mails landen in Logs | A5 | Nie Header, Body oder Query loggen; Test | keines bekannt | Q-SE-4 | SEC, MAINT |
| T17 | Verdeckte Duell-Züge auslesen | A3 | Züge offener Duelle verlassen den Server nie (AK-F3-1d) | RR: Betreiber sieht die Datenbank | Q-SE-3 | BE |
| T18 | Geheimnisse oder Schwachstellen über Repo und Pakete | A1 | `.env` ignoriert, Secret Scanning mit Push-Schutz, `npm audit`, Dependabot | RR: unbekannte Lücken in Paketen | Q-SE-1, Q-SE-2 | OPS |
| T19 | Demo-Login in der Produktion | A1 | `db:seed` bricht bei `NODE_ENV=production` ab | keines bekannt | Q-SE-4 | BE |

## Fristen für Abhängigkeiten

| Befund | Frist |
|---|---|
| `npm audit` high oder critical | vor dem nächsten Merge, spätestens nach 7 Tagen |
| moderate und low | bis zum nächsten Meilenstein |
| Normale Updates (Dependabot, wöchentlich) | bis zum nächsten Meilenstein |
