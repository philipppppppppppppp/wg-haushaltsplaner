# Deployment und lokale Entwicklung

Verantwortlich: OPS-Agent. Stand: Meilenstein M0. Docker-Image und native Apps (Q-FL-3) folgen in M4.

## Lokal entwickeln

Gilt für Windows, macOS und Linux. Voraussetzung: Git und Node.js 24 oder neuer (siehe `.nvmrc`, Download auf https://nodejs.org). Ein Compiler ist nicht nötig.

In VS Code: Repository klonen, Terminal öffnen (unter Windows PowerShell oder Eingabeaufforderung) und im Projektordner ausführen:

```bash
npm install
npm run db:seed
npm run dev
```

Die Web-App läuft dann auf http://localhost:5173, der Server auf Port 3000. Vite leitet `/api` an den Server weiter. Anmelden mit der erfundenen Demo-WG: `anna@wg.local` / `passwort123`. Beenden mit Strg+C.

Die Meldung `.env not found. Continuing without it.` ist normal: Ohne `server/.env` gelten die Standardwerte. In CI und wenn sich nichts ändern soll, `npm ci` statt `npm install` nehmen.

### Wenn etwas nicht klappt

| Meldung | Was tun |
|---|---|
| `Node.js … ist zu alt` | Node.js 24 installieren, Terminal (auch in VS Code) neu öffnen, Befehl wiederholen. |
| `Port 3000 ist schon belegt` | Anderes WG-Planer-Terminal beenden. Oder anderen Port wählen: PowerShell `$env:PORT=3001; npm run dev`, macOS/Linux `PORT=3001 npm run dev`. Den Port als Umgebungsvariable setzen, nicht in `server/.env`, sonst erfährt Vite ihn nicht. |
| `Port 5173 ist schon belegt` | Das Programm auf diesem Port beenden. Vite weicht absichtlich nicht auf einen anderen Port aus, weil der Server Anfragen nur von 5173 annimmt. |

Die Prüfungen dazu stehen in `scripts/pruefe-voraussetzungen.mjs` und laufen vor `npm install`, `npm run db:seed` und `npm run dev` von selbst.

## Produktion

```bash
npm ci
npm run build
npm start
```

Ein Prozess liefert auf Port 3000 die API und den gebauten Client aus. Migrationen laufen beim Start. In Produktion `NODE_ENV=production` setzen.

Konfiguration nur über Umgebungsvariablen (Q-FL-2). Alle Variablen mit Standardwerten stehen in `server/.env.example`. Eine Datei `server/.env` wird beim Start gelesen, wenn es sie gibt. Die Datenbank liegt standardmäßig in `server/data/wg.db`.

### Kompression und Caching

Beides macht der Server selbst, ein Proxy davor ist dafür nicht nötig. `npm run build` legt neben die Textdateien in `client/dist` Fassungen mit `.br` und `.gz` (`scripts/komprimiere.mjs`). Der Server sucht sie beim Start, nach einem neuen Build also neu starten. Dateien unter `/assets` darf der Browser ein Jahr behalten, alles andere fragt er jedes Mal nach, die API bleibt `no-store`.

Ein Proxy davor muss `Accept-Encoding` weitergeben, `Vary`, `Cache-Control` und `ETag` unverändert lassen und darf `/api/auth` und `/api/wg` nicht selbst komprimieren (Schutz gegen BREACH). Hält er Verbindungen zum Server offen, muss seine Wartezeit unter 65 Sekunden liegen. Für eine native App gehören die `.br`- und `.gz`-Dateien nicht ins Paket (der Android-Build bricht sonst an doppelten Dateinamen ab), also vor `cap sync` entfernen.

## Skripte

| Befehl | Zweck |
|---|---|
| `npm run dev` | Server und Client mit automatischem Neuladen |
| `npm run build`, `npm start` | Produktions-Build bauen und starten |
| `npm run lint` | ESLint ohne Fehler und Warnungen, Komplexität höchstens 10 (Q-WA-1, Q-WA-2) |
| `npm run typecheck` | TypeScript strict |
| `npm test` | Unit-Tests für Server und Client |
| `npm run test:coverage` | Testabdeckung Server 80 %, Client 60 % (Q-WA-3) |
| `npm run test:e2e` | Playwright mit axe, Desktop und Handy, gegen den Build (vorher `npm run build`) |
| `npm run depcheck` | keine Importe zwischen Feature-Ordnern, keine Zyklen (Q-WA-4) |
| `npm run size` | Client-JS und -CSS höchstens 250 KB gzip (Q-LE-2) |
| `npm run api:lint`, `npm run api:types` | `openapi.yaml` prüfen und Client-Typen erzeugen |
| `npm run api:check` | bricht ab, wenn die Client-Typen nicht zu `openapi.yaml` passen |
| `npm run db:migrate`, `npm run db:seed` | Datenbank anlegen, erfundene Demo-Daten laden |

Vor dem ersten `test:e2e` einmal `npx playwright install chromium` ausführen. Ein eigener Browser lässt sich über `CHROME_PATH` angeben.

## Automatische Prüfungen (Schritt 7)

| Check | Prüft |
|---|---|
| `tests` | Lint, Typprüfung, Unit-Tests |
| `quality-gate` | Pflichtangaben im PR, `npm audit` (Q-SE-1), Feature-Grenzen (Q-WA-4), Testabdeckung (Q-WA-3), Build, Bundle-Größe (Q-LE-2), API-Vertrag (Redocly, `api:check`), End-to-End mit axe (Q-IA-1) |

### Frischer Rechner (kein Pflicht-Check)

`frischer-rechner.yml` führt auf Windows, macOS und Linux `npm install`, `npm run db:seed` und `npm run dev` aus und prüft mit `scripts/warte-auf-start.mjs`, ob `http://localhost:5173/` und `/api/health` antworten (Q-FL-1). Die Dauer steht in der Zusammenfassung des Laufs. Er startet bei Pull Requests, die Pakete, Server, Start-Konfiguration oder den Workflow ändern, wöchentlich und von Hand (**Actions** → „Frischer Rechner“ → **Run workflow**). Lokal: `node scripts/warte-auf-start.mjs` (Ports vorher frei).

Ein späteres Dockerfile (M4) muss `scripts/` vor `npm ci` kopieren, weil `preinstall` das Prüfskript aufruft.

Alle Workflows haben nur Leserechte. Schritte, deren Grundlage noch fehlt, werden mit einem Hinweis übersprungen.

## Technische Festlegungen

- **TypeScript 6.0:** typescript-eslint unterstützt TypeScript 7 noch nicht (`<6.1.0`).
- **`overrides` in `package.json`:** openapi-typescript nennt nur TypeScript 5 als Voraussetzung, läuft aber mit 6.0.
- **`eslint-plugin-jsx-a11y-x`:** Das ursprüngliche jsx-a11y-Plugin unterstützt ESLint 10 nicht. Dies ist die Variante der ESLint Community.
