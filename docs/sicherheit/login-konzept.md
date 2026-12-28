# Login-Konzept (SEC)

Stand: 28.12.2026 · **Verbindlich** für API (Vertrag #7), BE, FE und die Umsetzung in #9.

## 1. Passwörter

**Hashing:** `scrypt` aus `node:crypto`. Parameter: N = 2^17, r = 8, p = 1, Salt 16 Zufallsbytes, Schlüssel 64 Bytes, `maxmem` 256 MiB. Grund: speicherhart, von OWASP empfohlen, kein natives Zusatzpaket. Argon2id wäre gleichwertig, bräuchte aber ein weiteres Paket.

- Format: `scrypt$131072$8$1$<salt base64>$<hash base64>`. Vergleich mit `timingSafeEqual`.
- Liegt in `server/src/lib/password.ts` (`hashPassword`, `verifyPassword`), damit Anmeldung, Seed und Kontolöschung dieselbe Funktion nutzen (#9).
- Weichen die gespeicherten Parameter von den aktuellen ab, wird beim nächsten Anmelden neu gehasht.
- Bei unbekannter E-Mail oder Konto ohne Passwort wird gegen einen Dummy-Hash gerechnet (gleiche Antwortzeit).

**Regeln:**

| Regel | Wert |
|---|---|
| Länge | 8 bis 128 Zeichen |
| Zeichenarten | keine Vorgaben, Leerzeichen und Emojis erlaubt |
| Veränderung | keine: nicht kürzen, nicht trimmen, Groß/Klein bleibt |
| Häufige Passwörter | Abgleich (ohne Groß/Klein) mit mindestens 3000 häufigen Passwörtern ab 8 Zeichen, lokal im Server; 400, `fields.password`: „Dieses Passwort ist zu häufig. Wähle ein anderes.“ Liste: rund 10 000 Einträge aus SecLists (`100k-most-used-passwords-NCSC.txt`, MIT) plus deutsche Ergänzungen, `server/src/lib/common-passwords.ts`. |
| Geltung | nur beim Registrieren und Ändern. Anmelden prüft die Liste nicht; die Demo-Daten setzen `passwort123` direkt, obwohl es als neues Passwort abgelehnt würde. |
| Eingabefeld (FE) | `type=password`, Einfügen und Passwort-Manager erlaubt, `autocomplete` wie im Prototyp |

**E-Mail-Adresse:** Der Service normalisiert sie vor jedem Speichern, Suchen und Zählen (Registrieren, Anmelden, Apple/Google, Versuchsgrenzen): trimmen, `normalize('NFC')`, `toLowerCase()`. `COLLATE NOCASE` in der Datenbank wirkt nur auf ASCII (`ä@…` und `Ä@…` gälten sonst als zwei Konten). #9 testet das mit Umlauten. Unsichtbare Zeichen, Steuer- und Richtungszeichen sind in Adressen nicht erlaubt (`lib/email.ts`).

**Passwort ändern (US-A-7):** `PUT /api/auth/password` mit `currentPassword` und `newPassword`.

- Nur angemeldet. Das alte Passwort ist immer nötig; die Sitzung allein genügt nicht.
- Für das neue Passwort gelten die Regeln oben, Verstoß: 400 mit `fields.newPassword` (AK-A-7c).
- Falsches altes Passwort: 403 `PASSWORT_FALSCH` mit `fields.currentPassword`, nichts ändert sich (AK-A-7b). Höchstens **5 Fehlversuche je 15 Minuten** und Konto, dann 429 (Abschnitt 7).
- Konto ohne Passwort (nur Apple/Google): 409 `KEIN_PASSWORT`; die App zeigt die Funktion nicht (AK-A-7e). So lässt sich über diesen Weg auch kein erstes Passwort setzen.
- Erfolg: 204. Neuer Hash und Löschen **aller anderen Sitzungen** der Person (Cookie und Token) in **einer** Transaktion; die aktuelle Sitzung bleibt (AK-A-7a, 7d).

**Nicht enthalten:** Passwort vergessen (kein Mail-Versand).

## 2. Sitzungen

| Punkt | Festlegung |
|---|---|
| Token | 32 Zufallsbytes (`randomBytes`), base64url, 43 Zeichen |
| Speicherung | nur SHA-256 (hex) in `sessions.token_hash` |
| Laufzeit | 30 Tage ohne Nutzung, höchstens 180 Tage ab Anmeldung |
| Verlängerung | Ist `last_used_at` älter als 24 Stunden: `last_used_at = jetzt`, `expires_at = min(jetzt + 30 Tage, created_at + 180 Tage)`; Browser bekommt das Cookie neu. Das Token bleibt gleich. |
| Neue Anmeldung | immer neues Token; eine mitgeschickte alte Sitzung wird gelöscht |
| Abmelden | löscht genau diese Sitzung, Antwort 204 auch ohne gültige Sitzung, Cookie wird geleert |
| Überall abmelden | löscht alle Sitzungen der Person |
| Passwort ändern | löscht alle anderen Sitzungen der Person, die aktuelle bleibt |
| Konto löschen | löscht alle Sitzungen |
| Aufräumen | abgelaufene Sitzungen und Nonces beim Anmelden löschen |
| Zeit | immer `deps.now()` |

Die WG-Zugehörigkeit steht **nicht** in der Sitzung. Sie wird bei jeder Anfrage neu gelesen, damit Entfernen sofort wirkt (AK-A-5d).

## 3. Browser und native App

Jede Anfrage der App sendet den Header **`X-WG-Client: web`** oder **`X-WG-Client: native`**.

| | Browser (`web`) | Native App (`native`) |
|---|---|---|
| Anmeldeantwort | setzt Cookie, **kein** Token im JSON | Token und `expiresAt` im JSON, kein Cookie |
| Folgeanfragen | Cookie | `Authorization: Bearer <token>` |
| Ablage | verwaltet der Browser | sicherer Speicher (Keychain/Keystore), sonst `@capacitor/preferences` mit Android `allowBackup=false` |
| Abmelden | Server leert Cookie | App löscht Token, auch wenn der Server nicht erreichbar ist |

**Cookie:**

- Name: `__Host-wg_session` bei `COOKIE_SECURE=true` (Standard in Produktion), sonst `wg_session`
- `HttpOnly`, `SameSite=Lax`, `Path=/`, kein `Domain`, `Max-Age` 30 Tage, `Secure` nach `COOKIE_SECURE`
- Test im Heimnetz über HTTP braucht `COOKIE_SECURE=false`.

**Reihenfolge:** Gibt es einen `Authorization`-Header, gilt nur er. Ist er ungültig, ist die Antwort 401, das Cookie wird nicht versucht.

## 4. CSRF-Schutz (AK-A-3d)

1. Jede ändernde Anfrage (POST, PUT, PATCH, DELETE) unter `/api` **ohne** `Authorization`-Header braucht `X-WG-Client` (`web` oder `native`), sonst 403 `CSRF`. Das gilt auch für Registrieren und Anmelden.
2. Bei Cookie-Anmeldung zusätzlich: Ist ein `Origin`-Header da, muss er zum eigenen Host passen oder `http://localhost:5173` bzw. ein Eintrag aus `CORS_ORIGINS` sein. Die Ursprünge der nativen App gelten für Cookies nicht.

Der eigene Header erzwingt bei fremden Seiten eine CORS-Vorabfrage, die nicht erlaubte Ursprünge nicht bestehen. GET ändert nie etwas.

## 5. CORS

- Erlaubt: `capacitor://localhost` (iOS), `https://localhost` und `http://localhost` (Android), `http://localhost:5173` (Entwicklung) und `CORS_ORIGINS`. Nie `*`, nie gespiegelt ohne Liste.
- Methoden: `GET, POST, PUT, PATCH, DELETE`. Header: `Authorization, Content-Type, X-WG-Client`. Sichtbar: `Retry-After`. `Max-Age` 600.
- **Kein** `Access-Control-Allow-Credentials`: Cookies gibt es nur vom selben Ursprung (Produktion) oder über den Vite-Proxy.

## 6. Apple und Google

**Konfiguration:** `GOOGLE_CLIENT_IDS`, `APPLE_CLIENT_IDS` (kommagetrennt, die Web-ID zuerst). Leer heißt: Anbieter aus. `GET /api/auth/providers` liefert je Anbieter die erste ID (öffentlicher Wert) oder `null`.

**Ablauf:**

1. App holt `POST /api/auth/nonce`: 32 Zufallsbytes (base64url), 10 Minuten gültig, einmal verwendbar, in der Datenbank nur als SHA-256.
2. App gibt die Nonce an die Anmeldung des Anbieters. FE wählt ein Plugin, das das kann.
3. App sendet `POST /api/auth/social` mit `provider`, `idToken`, `nonce` (und bei Apple `name`, weil er nicht im Token steht).
4. Server prüft mit `jose` (`jwtVerify`):

| Prüfung | Google | Apple |
|---|---|---|
| Schlüssel (JWKS, Zeitlimit 5 s) | `https://www.googleapis.com/oauth2/v3/certs` | `https://appleid.apple.com/auth/keys` |
| Algorithmus | nur `RS256` | nur `RS256` |
| `iss` | `https://accounts.google.com` oder `accounts.google.com` | `https://appleid.apple.com` |
| `aud` | eine aus `GOOGLE_CLIENT_IDS` | eine aus `APPLE_CLIENT_IDS` |
| `exp`, `iat`, `sub` | Pflicht, 60 s Toleranz | Pflicht, 60 s Toleranz |
| `nonce` | gleich der Nonce | gleich der Nonce oder ihrem SHA-256 (hex) |

5. Die Nonce wird nach bestandener Prüfung verbraucht. Unbekannt, abgelaufen oder schon benutzt: 401.
6. Konto finden:

| Fall | Ergebnis |
|---|---|
| (`provider`, `sub`) bekannt | anmelden; E-Mail und Name im Token werden ignoriert |
| neu, E-Mail fehlt oder `email_verified` nicht `true`/`"true"` | 401 |
| neu, E-Mail gehört schon zu einem Konto (egal welcher Art) | 409 `KONTO_VORHANDEN`, nichts wird angelegt |
| neu, E-Mail frei | Konto und Identität in einer Transaktion, `isNew: true` |

**Verknüpfungsregel AK-A-2d: bestätigt.** Es wird nie automatisch verknüpft, denn Passwort-Konten haben unbestätigte E-Mails: Sonst könnte jemand vorab ein Konto mit fremder Adresse anlegen und später mitlesen. Die Regel gilt auch zwischen Apple und Google. Die 409-Meldung nennt den vorhandenen Weg: „Melde dich mit E-Mail und Passwort an.“ bzw. „… mit Google an.“ / „… mit Apple an.“

**Name:** Google aus dem Token, Apple aus `name`; säubern (`lib/text.ts`), trimmen, auf 30 Zeichen kürzen; leer ergibt „Neues Mitglied“. Das Onboarding fragt ihn bei `isNew` ab (AK-A-2b) und speichert per `PATCH /api/auth/me`.

ID-Tokens werden weder gespeichert noch geloggt.

## 7. Versuchsgrenzen (AK-A-1f)

| Was | Zählt | Schlüssel | Grenze |
|---|---|---|---|
| Anmelden | Fehlversuche | IP + E-Mail | 10 je 15 Minuten |
| Anmelden | Fehlversuche | IP | 30 je 15 Minuten |
| Registrieren | alle | IP | 10 je Stunde |
| Apple/Google | alle | IP | 30 je 15 Minuten |
| Nonce | alle | IP | 60 je 15 Minuten |
| WG beitreten | Fehlversuche | Konto | 10 je 15 Minuten |
| WG beitreten | Fehlversuche | IP | 30 je 15 Minuten |
| WG beitreten | Fehlversuche | ganzer Server | 200 je Stunde |
| Passwort ändern | Fehlversuche (403) | Konto | 5 je 15 Minuten |
| Konto löschen | Fehlversuche | Konto | 5 je 15 Minuten |
| Alles unter `/api` | alle | IP | 300 je Minute |

- Antwort: 429 `ZU_VIELE_VERSUCHE`, Header `Retry-After` (Sekunden), Meldung „Zu viele Versuche. Bitte versuche es in N Minuten erneut.“
- „IP“ heißt bei IPv6 das **/56-Präfix**, nicht die einzelne Adresse, sonst umgeht ein Anschluss die Grenze durch Adresswechsel. Eigene `keyGenerator` (z. B. IP + E-Mail) nutzen dafür `ipKeyGenerator` aus `express-rate-limit`; #9 testet zwei Adressen aus demselben Präfix.
- Keine Sperre nur nach E-Mail, damit niemand ein fremdes Konto von außen blockieren kann.
- Zähler liegen im Speicher (`express-rate-limit`) und werden beim Neustart leer. Ein Schlüssel (IP, bei der Anmeldung IP und E-Mail) bleibt höchstens doppelt so lange wie sein Zeitfenster, also bis zu 2 Stunden. Hinter einem Proxy muss `TRUST_PROXY` stimmen, sonst teilen sich alle eine IP.
- Nur bei `NODE_ENV=test` darf `RATE_LIMIT_DISABLED=true` die Grenzen abschalten (für E2E-Tests).

## 8. Einladungscode

**Format: `NAME-XXXXXX`**, zum Beispiel `KASTANIE-7K2QXM` (Demo-Code).

- `NAME`: wie im Prototyp (führendes „WG“ weg, Akzente auflösen, nur A–Z, höchstens 8, sonst `WG`)
- `XXXXXX`: **6** Zeichen aus `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (ohne 0, O, 1, I), erzeugt mit `crypto.randomInt`
- eindeutig; Eingabe wird getrimmt und großgeschrieben
- Erneuern (nur Admin) macht den alten sofort ungültig. Bei Kollision neu würfeln.
- Gehört in keine URL und kein Log.
- Der Code läuft nicht ab (ASVS 6.4.1, in #23 als offener Mangel benannt). Bis dahin: nach Auszügen erneuern.

**Warum 6 Zeichen:** 4 Zeichen wären rund 1 Million Möglichkeiten. Allein die Grenze je IP erlaubt 2880 Versuche am Tag, mit 100 IP-Adressen wäre ein Code in wenigen Tagen erraten. 6 Zeichen sind rund 1 Milliarde; mit der Grenze für den ganzen Server (4800 am Tag) dauert das im Mittel Jahrhunderte.

## 9. Security-Header

`helmet` mit diesen Werten; ein Test prüft sie.

| Header | Wert |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cache-Control` (nur `/api`) | `no-store` |

`upgrade-insecure-requests` bleibt aus (Heimnetz-Test). Schriften liegen im Client, keine Google Fonts.

Nur wenn ein Anbieter konfiguriert ist, kommen dazu:

| Anbieter | Ergänzung |
|---|---|
| Google | `script-src https://accounts.google.com/gsi/client`; `frame-src`, `connect-src https://accounts.google.com/gsi/`; `style-src https://accounts.google.com/gsi/style`; COOP `same-origin-allow-popups`; `Referrer-Policy: strict-origin-when-cross-origin` |
| Apple | `script-src https://appleid.cdn-apple.com`; `connect-src`, `frame-src https://appleid.apple.com`; COOP `same-origin-allow-popups` |

Diese Werte im Test mit echten Client-IDs prüfen; ohne sie ist das hier nicht möglich.

## 10. Nutzer-Aufzählung

- Anmelden: unbekannte E-Mail, falsches Passwort und Konto ohne Passwort ergeben dieselbe Antwort (401, „E-Mail oder Passwort stimmt nicht.“) und dieselbe Rechenzeit.
- Registrieren sagt 409 (AK-A-1c): bewusst, durch Grenzen gebremst.
- 409 bei Apple/Google erst, nachdem der Anbieter die E-Mail bestätigt hat.
- Kein Endpunkt sucht Personen nach E-Mail; Mitgliederlisten enthalten keine E-Mails.

## 11. Endpunkte

Fehlerformat: `{ "error": { "code", "message", "fields"? } }`. Unbekannte Felder werden abgewiesen. Für alle gelten zusätzlich 403 `CSRF` (ändernde Anfragen), 413 `ZU_GROSS` und 429 `ZU_VIELE_VERSUCHE`.

`User` = `{ id, name, email, color, hasPassword, providers: ("apple"|"google")[] }`
`Session` = `{ user: User, isNew: boolean, token?: string, expiresAt?: string }` (`token`, `expiresAt` nur bei `native`)

| Methode und Pfad | Anmeldung | Eingabe | Erfolg | Fehler |
|---|---|---|---|---|
| `GET /api/auth/providers` | nein | keine | 200 `{ google: {clientId} \| null, apple: {clientId} \| null }` | keine |
| `POST /api/auth/register` | nein | `{ name (1–30, getrimmt), email (≤254), password (8–128) }` | 201 `Session` | 400 `UNGUELTIGE_EINGABE`, 409 `EMAIL_VERGEBEN` |
| `POST /api/auth/login` | nein | `{ email (≤254), password (1–128) }` | 200 `Session` | 400 `UNGUELTIGE_EINGABE`, 401 `ANMELDUNG_FEHLGESCHLAGEN` |
| `POST /api/auth/nonce` | nein | keine | 200 `{ nonce, expiresAt }` | keine weiteren |
| `POST /api/auth/social` | nein | `{ provider: "apple"\|"google", idToken (≤4096), nonce (43), name? (≤80) }` | 200 `Session` | 400 `UNGUELTIGE_EINGABE`, 401 `TOKEN_UNGUELTIG`, 404 `ANBIETER_NICHT_AKTIV`, 409 `KONTO_VORHANDEN`, 503 `ANBIETER_NICHT_ERREICHBAR` |
| `POST /api/auth/logout` | egal | keine | 204 | keine weiteren |
| `POST /api/auth/logout-all` | ja | keine | 204 | 401 `NICHT_ANGEMELDET` |
| `GET /api/auth/me` | ja | keine | 200 `{ user: User, wg: { id, role } \| null }` | 401 |
| `PATCH /api/auth/me` | ja | `{ name (1–30) }` | 200 `{ user: User }` | 400, 401 |
| `PUT /api/auth/password` | ja | `{ currentPassword (1–128), newPassword (8–128) }` | 204 | 400 `UNGUELTIGE_EINGABE`, 401 `NICHT_ANGEMELDET`, 403 `PASSWORT_FALSCH`, 409 `KEIN_PASSWORT` |
| `GET /api/account/export` | ja | keine | 200 JSON (AK-D-1a) | 401 |
| `DELETE /api/account` | ja | `{ password }` bei Konto mit Passwort, sonst `{ confirm: "LÖSCHEN" }` | 204, Cookie geleert | 400 `BESTAETIGUNG_FEHLT`, 401, 403 `PASSWORT_FALSCH` |

`/api/account/*` baut BE/API im Feature `datenschutz` (#17, #31), alles unter `/api/auth/*` SEC (Service) und API (Routen).

## 12. Prüf-Middleware (#9)

| Baustein | Aufgabe | Fehler |
|---|---|---|
| `requireAuth` | Sitzung aus Bearer oder Cookie, verlängern, `userId` und `sessionId` ablegen | 401 `NICHT_ANGEMELDET` |
| `requireWg` | Mitgliedschaft lesen, `actor = { userId, wgId, role }` | 409 `KEINE_WG` (AK-A-4f) |
| `requireAdmin` | `role === 'admin'` | 403 `NUR_ADMIN` |

Die Mitgliedschaft kommt aus der Tabelle von BE (002); `requireWg` und `/me` lesen sie mit `findMembership` aus `server/src/domain/members.ts`.

Die Bausteine liegen in `server/src/middleware/`; `createApp` erzeugt sie einmal (`guards`) und gibt sie an `mountFeatureRoutes`. `requireAdmin` nur dort davorsetzen, wo die Anfrage keine fremde ID nennt: Sonst käme 403 vor 404 (Berechtigungen, Grundregel 3); diese Fälle prüft der Service.
