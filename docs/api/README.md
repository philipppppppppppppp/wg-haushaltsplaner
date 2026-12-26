# API

**Schritt 5 im Schaubild · Verantwortlich: API-Agent**

Hier steht der Vertrag zwischen Client und Server. Er entsteht *vor* dem Code, damit Frontend und Backend gleichzeitig arbeiten können, ohne sich zu widersprechen. Änderungen am Vertrag nur über ein Issue „4 · Entscheidung“.

| Datei | Inhalt |
|---|---|
| `openapi.yaml` | Alle Endpunkte mit Ein- und Ausgaben, Beispielen und Fehlern (Vertrag) |
| `konventionen.md` | Pfade, Status- und Fehlercodes, Datum, Geld, Rückgängig, Service-Funktionen |

| Befehl | Zweck |
|---|---|
| `npm run api:lint` | Vertrag prüfen (Redocly) |
| `npm run api:types` | `client/src/api/schema.d.ts` neu erzeugen (nie von Hand ändern) |
| `npm run api:check` | schlägt fehl, wenn `schema.d.ts` nicht zum Vertrag passt |
| `npm test -w server` | prüft u. a. die Beispiele und den Helfer `server/src/test/contract.ts` |

Handliche Typnamen für die App stehen in `client/src/api/types.ts`.

**Gelesen von:** BE, FE, QA. **Q-Regel:** Q-KO-1 (alle Antworten entsprechen `openapi.yaml`).
