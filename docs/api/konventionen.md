# API-Konventionen

Stand: 26.12.2026 · Gilt zusammen mit `openapi.yaml`. Bei Widersprüchen gilt der Vertrag. Anmeldung, Cookie, CSRF und Versuchsgrenzen stehen in [login-konzept.md](../sicherheit/login-konzept.md), Rechte in [berechtigungen.md](../sicherheit/berechtigungen.md).

## Pfade

- Alles liegt unter `/api`, Ressourcen heißen englisch und in der Mehrzahl (`/api/tasks`, `/api/expenses`), IDs sind Integer. Eine ID, die keine positive Ganzzahl ist, ergibt 404 `NICHT_GEFUNDEN`.
- Die WG steht **nie** im Pfad oder Body: Der Server nimmt sie aus der Sitzung.
- `GET` liest nur, `POST` legt an oder löst eine Aktion aus (`/complete`, `/accept`), `PATCH` ändert einzelne Felder, `PUT` ersetzt, `DELETE` löscht.
- Unbekannte Felder im Body werden mit 400 abgewiesen (zod `strictObject`). Texte werden vor der Längenprüfung getrimmt, Passwörter nie.

## Kopfzeilen

| Kopfzeile | Richtung | Bedeutung |
|---|---|---|
| `X-WG-Client: web` oder `native` | Anfrage | Die App sendet sie immer. Pflicht bei ändernden Anfragen ohne `Authorization`, sonst 403 `CSRF`. |
| `Authorization: Bearer <token>` | Anfrage | Native App |
| `Content-Type: application/json` | beide | Bodys sind immer JSON |
| `Set-Cookie` | Antwort | Sitzung im Browser |
| `Retry-After` | Antwort | Sekunden bei 429 |
| `Cache-Control: no-store` | Antwort | alle `/api`-Antworten (setzt die Middleware) |

## Status-Codes

| Status | Wann |
|---|---|
| 200 | gelesen oder geändert, mit Body |
| 201 | etwas Neues angelegt |
| 204 | erledigt, ohne Body |
| 400 | Eingabe ungültig (`fields` nennt das Feld) |
| 401 | nicht angemeldet |
| 403 | angemeldet, aber nicht erlaubt |
| 404 | gibt es nicht **oder gehört einer anderen WG** |
| 409 | Zustand passt nicht (auch: keine WG) |
| 413 | Body größer als 100 KB |
| 429 | Versuchsgrenze erreicht |
| 500 | Programmfehler; steht bewusst an keiner Operation, ein Vertragstest schlägt dann fehl |
| 503 | Apple oder Google nicht erreichbar |

Reihenfolge der Prüfungen: angemeldet (401), in einer WG (409 `KEINE_WG`), Eingabeform (400), gehört zur WG (404), Recht (403), Zustand (409).

## Fehlerformat

```json
{ "error": { "code": "UNGUELTIGE_EINGABE", "message": "Bitte prüfe deine Eingaben.", "fields": { "title": "Bitte gib der Aufgabe einen Namen." } } }
```

`code` ist für die App, `message` für Menschen (deutsch, sagt was zu tun ist, Q-IA-4). `fields` gibt es bei 400 und bei `PASSWORT_FALSCH` (`currentPassword` bzw. `password`, AK-A-7b); Schlüssel ist der Feldname im Body. Der Server darf die Meldung genauer machen (Name der abwesenden Person, Wartezeit, vorhandener Anmeldeweg); der Code bleibt.

## Fehlercodes

| Code | Status | Meldung |
|---|---|---|
| `UNGUELTIGE_EINGABE` | 400 | Bitte prüfe deine Eingaben. |
| `BESTAETIGUNG_FEHLT` | 400 | Bitte bestätige mit deinem Passwort oder tippe LÖSCHEN ein. |
| `NICHT_ANGEMELDET` | 401 | Bitte melde dich an. |
| `ANMELDUNG_FEHLGESCHLAGEN` | 401 | E-Mail oder Passwort stimmt nicht. |
| `TOKEN_UNGUELTIG` | 401 | Die Anmeldung beim Anbieter hat nicht geklappt. Bitte versuche es noch einmal. |
| `CSRF` | 403 | Diese Anfrage wurde aus Sicherheitsgründen abgelehnt. Lade die Seite neu und versuche es noch einmal. |
| `NUR_ADMIN` | 403 | Das dürfen nur Admins. Frag eine Person mit Adminrecht. |
| `NICHT_BERECHTIGT` | 403 | Das dürfen nur die betroffenen Personen. Bitte sie darum. |
| `NICHT_ZUSTAENDIG` | 403 | Nur die zuständige Person kann diese Aufgabe abhaken. Lade die Seite neu. |
| `NUR_URHEBER_ODER_ADMIN` | 403 | Rückgängig machen kann nur, wer es getan hat, oder ein Admin. |
| `PASSWORT_FALSCH` | 403 | Das Passwort stimmt nicht. Bitte gib es noch einmal ein. |
| `NICHT_GEFUNDEN` | 404 | Das gibt es nicht (mehr). Lade die Seite neu. |
| `CODE_UNBEKANNT` | 404 | Diesen Einladungscode kennen wir nicht. Frag in deiner WG nach dem aktuellen Code. |
| `ANBIETER_NICHT_AKTIV` | 404 | Diese Anmeldung ist nicht eingerichtet. Melde dich mit E-Mail und Passwort an. |
| `EMAIL_VERGEBEN` | 409 | Für diese E-Mail gibt es schon ein Konto. |
| `KONTO_VORHANDEN` | 409 | Melde dich mit E-Mail und Passwort an. |
| `KEIN_PASSWORT` | 409 | Dein Konto nutzt Apple oder Google und hat kein Passwort. Melde dich weiter darüber an. |
| `KEINE_WG` | 409 | Gründe zuerst eine WG oder tritt mit einem Code bei. |
| `BEREITS_IN_WG` | 409 | Du bist schon in einer WG. Verlasse sie zuerst. |
| `SELBST_ENTFERNEN` | 409 | Dich selbst kannst du nicht entfernen. Nutze „WG verlassen“. |
| `AUFGABE_PAUSIERT` | 409 | Diese Aufgabe ist pausiert. Setze sie zuerst fort. |
| `AUFGABE_VERAENDERT` | 409 | Die Aufgabe hat sich inzwischen geändert. Lade die Seite neu. |
| `NICHT_DEINE_AUFGABE` | 409 | Diese Aufgabe gehört gerade nicht dir. Wähle eine eigene. |
| `GEGENAUFGABE_PASST_NICHT` | 409 | Die Gegenaufgabe gehört der anderen Person nicht oder ist pausiert. Wähle eine andere. |
| `PERSON_ABWESEND` | 409 | Jonas ist gerade weg. Das geht erst wieder, wenn Jonas zurück ist. |
| `ANGEBOT_NICHT_OFFEN` | 409 | Dieses Angebot gilt nicht mehr. |
| `DUELL_NICHT_OFFEN` | 409 | Dieses Duell gilt nicht mehr. |
| `DUELL_LAEUFT` | 409 | Deine Herausforderung in diesem Spiel ist noch offen. Warte, bis die andere Person gespielt hat, oder zieh sie zurück. |
| `VORSCHLAG_VERALTET` | 409 | Die Salden haben sich geändert. Lade die Seite neu und prüfe den Vorschlag. (Auch, wenn sich seit der Anzeige die neueste gültige Zahlung der WG geändert hat.) |
| `KORB_LEER` | 409 | Im Korb liegt nichts (mehr). Lege zuerst Artikel in den Korb. |
| `KORB_GEAENDERT` | 409 | Der Korb hat sich geändert. Prüfe die Artikel und den Betrag und rechne dann erneut ab. |
| `RUECKGAENGIG_NICHT_MOEGLICH` | 409 | Rückgängig geht nicht mehr: Die Zeit ist um oder es hat sich inzwischen etwas geändert. |
| `ZU_GROSS` | 413 | Die Anfrage ist zu groß. Bitte sende weniger Daten. |
| `ZU_VIELE_VERSUCHE` | 429 | Zu viele Versuche. Bitte versuche es in 15 Minuten erneut. |
| `ANBIETER_NICHT_ERREICHBAR` | 503 | Der Anbieter ist gerade nicht erreichbar. Bitte versuche es in ein paar Minuten erneut. |
| `INTERNER_FEHLER` | 500 | Da ist etwas schiefgelaufen. Bitte versuche es später noch einmal. |

`apiNotFound` meldet unter `NICHT_GEFUNDEN` für unbekannte Pfade „Diesen API-Pfad gibt es nicht.“

## Datum, Zeit, Geld

- **Datum:** `JJJJ-MM-TT`. „Heute“ ist der Kalendertag in Europe/Berlin und kommt vom Server (`today` in `TaskList`, `AbsenceList`, `Overview`). Die App rechnet „heute“, „in 3 Tagen“ usw. gegen diesen Wert, nicht gegen die Geräteuhr.
- **Zeitpunkt:** ISO 8601 in UTC mit `Z`, zum Beispiel `2026-12-26T12:00:00.000Z`.
- **Monat:** `JJJJ-MM`.
- **Geld:** ganze Cent, Feldname endet auf `Cents`, nur Euro. Die App wandelt Eingaben wie „12,50“ um und formatiert die Anzeige.
- **Aufzählungen:** englische Werte (`open`, `groceries`, `rock`), die App übersetzt.

| Kategorie | Anzeige | | Zug | Anzeige |
|---|---|---|---|---|
| `rent` | Miete | | `rock` | Stein |
| `utilities` | Nebenkosten | | `paper` | Papier |
| `groceries` | Lebensmittel | | `scissors` | Schere |
| `household` | Haushalt | | | |
| `leisure` | Freizeit | | | |
| `other` | Sonstiges | | | |

## Personen

Personen erscheinen immer als `PersonRef { id, name, color, former }`, nie mit E-Mail. Wer nicht (mehr) Mitglied der WG ist, hat `former: true`, den Namen „Ehemaliges Mitglied“ und die Farbe `#7d8783`.

## Seitenweises Laden (Kosten)

`GET /api/expenses?months=2&before=JJJJ-MM&category=…` liefert die neuesten `months` Monate **mit Ausgaben** vor `before`. `olderMonths` zählt die restlichen, `nextBefore` ist der älteste gelieferte Monat oder `null`. Alle anderen Listen sind klein und kommen vollständig (Verläufe: höchstens 10, Zahlungen: 8).

## Rückgängig (R10)

1. Die Aktion antwortet mit `undoUntil` (jetzt + 10 Minuten) und, wo nötig, der ID zum Zurücknehmen.
2. Gelöschtes kommt mit `POST …/{id}/restore` zurück, Aktionen mit `POST …/{id}/undo`.
3. Erlaubt für die Person, die es getan hat, und Admins (sonst 403 `NUR_URHEBER_ODER_ADMIN`). Ausnahme: Mitglied entfernen nur Admins (403 `NUR_ADMIN`).
4. Zu spät, schon zurückgenommen oder inzwischen geändert: 409 `RUECKGAENGIG_NICHT_MOEGLICH`. Nie gelöscht oder fremde WG: 404.
5. Die App zeigt „Rückgängig“ mindestens 6 Sekunden.

| Aktion | Zurück mit |
|---|---|
| Aufgabe löschen | `POST /api/tasks/{taskId}/restore` |
| Abhaken | `POST /api/completions/{completionId}/undo` |
| Mitglied entfernen | `POST /api/wg/members/{userId}/restore` |
| Ausgabe löschen | `POST /api/expenses/{expenseId}/restore` |
| „Bezahlt“ | `POST /api/settlement/payments/{paymentId}/undo` |
| Artikel entfernen | `POST /api/shopping/items/{itemId}/restore` |
| Einkauf abrechnen | `POST /api/shopping/checkouts/{checkoutId}/undo` |
| Abwesenheit löschen | `POST /api/absences/{absenceId}/restore` |

WG verlassen und Konto löschen sind endgültig.

## Service-Funktionen (für BE und SEC)

`routes.ts` (API) prüft die Form der Eingabe, ruft genau eine dieser Funktionen auf und gibt deren Ergebnis unverändert als Body zurück. Die Rückgabe entspricht also dem genannten Schema aus `openapi.yaml`; `void` wird zu 204.

- Fabrik je Feature: `createXService(db, deps)` mit `deps.now(): Date`, Name wie unten.
- Erster Parameter: `actor: { userId, wgId, role }`; bei „ohne WG nötig“ nur `user: { userId }`.
- Zweiter Parameter: ein Objekt aus Pfad-ID, Query und Body, mit den Namen aus dem Vertrag. Entfällt, wenn leer.
- Die Prüf-Bausteine stehen in `server/src/http/routes.ts`. Jede Route steht auch dann im Vertragstest, wenn ihr Bereich noch fehlt: `server/src/test/routes.complete.test.ts` listet die ausstehenden Bereiche.
- E-Mail: Schema `Email` in `openapi.yaml` (einfaches Muster, Umlaute erlaubt), nicht `format: email`.
- Die Route prüft: Typen, Längen, Aufzählungen, gültiges Datum, 3 Züge. Vorgaben (`months` 2, `limit` 10) setzt die Route.
- Der Service prüft: `to >= from` und höchstens 366 Tage bei Abwesenheiten (400 `UNGUELTIGE_EINGABE` mit `fields.to`), WG-Zugehörigkeit, Rechte, Zustand, Abwesenheit und wirft `AppError(status, code, message)` mit den Codes oben. Eine fremde oder unbekannte ID im Body ist 404 `NICHT_GEFUNDEN`; bei Ausgaben (`payerId`, `participantIds`) 400 `UNGUELTIGE_EINGABE` mit `fields`.
- Features importieren nicht voneinander (Q-WA-4). Was zwei brauchen (R2, R5, Abwesenheit, Geld, Ausgabe anlegen beim Abrechnen), liegt in `server/src/domain/`.

### wg · `createWgService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `get(actor)` | | `Wg` | `GET /api/wg` |
| `create(user, …)` | `{ name }` | `Wg` | `POST /api/wg` |
| `join(user, …)` | `{ code }` | `Wg` | `POST /api/wg/join` |
| `renewCode(actor)` | | `InviteCode` | `POST /api/wg/code` |
| `makeAdmin(actor, …)` | `{ userId }` | `Wg` | `POST /api/wg/members/{userId}/admin` |
| `removeMember(actor, …)` | `{ userId }` | `MemberRemoved` | `DELETE /api/wg/members/{userId}` |
| `restoreMember(actor, …)` | `{ userId }` | `Wg` | `POST /api/wg/members/{userId}/restore` |
| `leave(actor)` | | `WgLeft` | `POST /api/wg/leave` |

### haushaltsplan · `createHaushaltsplanService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `list(actor)` | | `TaskList` | `GET /api/tasks` |
| `create(actor, …)` | `TaskInput` | `Task` | `POST /api/tasks` |
| `update(actor, …)` | `{ taskId } & TaskPatch` | `Task` | `PATCH /api/tasks/{taskId}` |
| `remove(actor, …)` | `{ taskId }` | `UndoWindow` | `DELETE /api/tasks/{taskId}` |
| `restore(actor, …)` | `{ taskId }` | `Task` | `POST /api/tasks/{taskId}/restore` |
| `complete(actor, …)` | `{ taskId, dueDate }` | `TaskCompleted` | `POST /api/tasks/{taskId}/complete` |
| `listCompletions(actor, …)` | `{ limit }` | `CompletionList` | `GET /api/completions` |
| `undoCompletion(actor, …)` | `{ completionId }` | `Task` | `POST /api/completions/{completionId}/undo` |
| `getStats(actor)` | | `{ doneLast7Days, wgTaskCount }` | nur für die Übersicht |

Hinweise für BE:

- `complete`: Erst zuständig (403 `NICHT_ZUSTAENDIG`), dann pausiert (409 `AUFGABE_PAUSIERT`), dann `dueDate` (409 `AUFGABE_VERAENDERT`). Sonderfall Ein-Personen-WG (AK-F1-3d): Liegt die Fälligkeit schon bei heute + Intervall, ändert das Abhaken sie nicht. Gibt es dann heute schon einen nicht zurückgenommenen Erledigt-Eintrag dieser Aufgabe, ebenfalls 409 `AUFGABE_VERAENDERT`.
- Wer die WG wieder betritt, behält seinen ersten Beitrittszeitpunkt (Mitgliederreihenfolge, R7).
- Verlässt jemand die WG, verfallen seine offenen Tausch-Angebote und Duelle sofort (R5).

### tausch · `createTauschService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `list(actor)` | | `SwapList` | `GET /api/swaps` |
| `offer(actor, …)` | `SwapInput` | `Swap` | `POST /api/swaps` |
| `accept(actor, …)` | `{ swapId }` | `Swap` | `POST /api/swaps/{swapId}/accept` |
| `decline(actor, …)` | `{ swapId }` | `Swap` | `POST /api/swaps/{swapId}/decline` |
| `withdraw(actor, …)` | `{ swapId }` | `Swap` | `POST /api/swaps/{swapId}/withdraw` |

### duell · `createDuellService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `list(actor)` | | `DuelList` | `GET /api/duels` |
| `startRun(actor, …)` | `DuelRunInput` | `DuelRun` | `POST /api/duels/runs` |
| `challenge(actor, …)` | `DuelInput` | `UnresolvedDuel` | `POST /api/duels` |
| `play(actor, …)` | `{ duelId } & DuelPlayInput` | `FinishedDuel` | `POST /api/duels/{duelId}/play` |
| `decline(actor, …)` | `{ duelId }` | `UnresolvedDuel` | `POST /api/duels/{duelId}/decline` |
| `withdraw(actor, …)` | `{ duelId }` | `UnresolvedDuel` | `POST /api/duels/{duelId}/withdraw` |

Züge, Protokolle und Punkte offener Duelle dürfen in keiner Rückgabe stehen. Ein Minispiel-Protokoll, das nicht zur Startlage passt, fehlt oder zu einer schon gespielten Startlage mitgeschickt wird, ist 400 am Feld `log`, eine fremde oder freigegebene `runId` 404, ein schon offenes eigenes Duell im selben Spiel 409 `DUELL_LAEUFT`. `result` ist außer bei `finished` immer `null`.

### kosten · `createKostenService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `list(actor, …)` | `{ category?, months, before? }` | `ExpensePage` | `GET /api/expenses` |
| `create(actor, …)` | `ExpenseInput` | `Expense` | `POST /api/expenses` |
| `update(actor, …)` | `{ expenseId } & ExpenseInput` | `Expense` | `PUT /api/expenses/{expenseId}` |
| `remove(actor, …)` | `{ expenseId }` | `UndoWindow` | `DELETE /api/expenses/{expenseId}` |
| `restore(actor, …)` | `{ expenseId }` | `Expense` | `POST /api/expenses/{expenseId}/restore` |
| `stats(actor, …)` | `{ month? }` | `ExpenseStats` | `GET /api/expense-stats` |

### aufteilung · `createAufteilungService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `get(actor)` | | `Settlement` | `GET /api/settlement` |
| `pay(actor, …)` | `PaymentInput` | `PaymentCreated` | `POST /api/settlement/payments` |
| `undoPayment(actor, …)` | `{ paymentId }` | `void` | `POST /api/settlement/payments/{paymentId}/undo` |

### einkauf · `createEinkaufService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `get(actor)` | | `ShoppingList` | `GET /api/shopping` |
| `add(actor, …)` | `ShoppingItemInput` | `ShoppingItem` | `POST /api/shopping/items` |
| `setInCart(actor, …)` | `{ itemId, inCart }` | `ShoppingItem` | `PATCH /api/shopping/items/{itemId}` |
| `remove(actor, …)` | `{ itemId }` | `UndoWindow` | `DELETE /api/shopping/items/{itemId}` |
| `restore(actor, …)` | `{ itemId }` | `ShoppingItem` | `POST /api/shopping/items/{itemId}/restore` |
| `checkout(actor, …)` | `CheckoutInput` | `Checkout` | `POST /api/shopping/checkout` |
| `undoCheckout(actor, …)` | `{ checkoutId }` | `void` | `POST /api/shopping/checkouts/{checkoutId}/undo` |

### anwesenheit · `createAnwesenheitService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `list(actor)` | | `AbsenceList` | `GET /api/absences` |
| `create(actor, …)` | `AbsenceInput` | `AbsenceCreated` | `POST /api/absences` |
| `remove(actor, …)` | `{ absenceId }` | `UndoWindow` | `DELETE /api/absences/{absenceId}` |
| `restore(actor, …)` | `{ absenceId }` | `Absence` | `POST /api/absences/{absenceId}/restore` |

### datenschutz · `createDatenschutzService`

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `exportData(user)` | | `AccountExport` | `GET /api/account/export` |
| `deleteAccount(user, …)` | `AccountDeleteInput` | `void` | `DELETE /api/account` |

### auth · `createAuthService` (SEC, #9)

Vorschlag für die Namen. `ctx = { client: 'web' | 'native', oldToken? }`. Die drei Anmeldefunktionen liefern `Session` **immer** mit `token` und `expiresAt`; die Route setzt bei `web` daraus das Cookie und lässt beide Felder im JSON weg.

| Funktion | Eingabe | Rückgabe | Endpunkt |
|---|---|---|---|
| `providers()` | | `Providers` | `GET /api/auth/providers` |
| `register(input, ctx)` | `RegisterInput` | `Session` | `POST /api/auth/register` |
| `login(input, ctx)` | `LoginInput` | `Session` | `POST /api/auth/login` |
| `createNonce()` | | `Nonce` | `POST /api/auth/nonce` |
| `loginSocial(input, ctx)` | `SocialInput` | `Session` | `POST /api/auth/social` |
| `logout(token?)` | | `void` | `POST /api/auth/logout` |
| `logoutAll(user)` | | `void` | `POST /api/auth/logout-all` |
| `getMe(user)` | | `Me` | `GET /api/auth/me` |
| `updateMe(user, …)` | `{ name }` | `{ user }` | `PATCH /api/auth/me` |
| `changePassword(user, …)` | `PasswordChangeInput`, `user = { userId, sessionId }` | `void` | `PUT /api/auth/password` |

### Übersicht (`GET /api/overview`)

Kein eigener Service: `server/src/overview/routes.ts` (API, außerhalb von `features/`, weil es mehrere zusammensetzt) baut `Overview` aus `wg.get`, `haushaltsplan.list`, `getStats`, `listCompletions`, `tausch.list`, `duell.list`, `anwesenheit.list`, `aufteilung.balanceOf` (eigener Saldo) und `einkauf.openSummary` (Zahl der offenen Artikel und die ersten 6). Was noch nicht gebaut ist, liefert leere Listen bzw. 0.

## Vertragstests

```ts
import { expectContract } from '../../test/contract.js';

const res = await request(app).post('/api/tasks').set('X-WG-Client', 'web').send(input);
expect(res.status).toBe(201);
expectContract(res); // Methode, Pfad, Status und Body gegen openapi.yaml
```

Antwort-Schemas haben `additionalProperties: false`: Ein zusätzliches Feld lässt den Test scheitern.
