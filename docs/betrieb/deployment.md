# Deployment und lokale Entwicklung

Verantwortlich: OPS-Agent. Stand: Meilenstein M0. Docker-Image und native Apps (Q-FL-3) folgen in M4.

## Lokal entwickeln

Voraussetzung: Node.js 24 oder neuer (siehe `.nvmrc`).

```bash
npm ci
npm run dev
```

Die Web-App läuft dann auf http://localhost:5173, der Server auf Port 3000. Vite leitet `/api` an den Server weiter.

## Produktion

```bash
npm ci
npm run build
npm start
```

Ein Prozess liefert auf Port 3000 die API und den gebauten Client aus. Migrationen laufen beim Start. In Produktion `NODE_ENV=production` setzen.

Konfiguration nur über Umgebungsvariablen (Q-FL-2). Alle Variablen mit Standardwerten stehen in `server/.env.example`. Eine Datei `server/.env` wird beim Start gelesen, wenn es sie gibt. Die Datenbank liegt standardmäßig in `server/data/wg.db`.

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
| `npm run db:migrate`, `npm run db:seed` | Datenbank anlegen, erfundene Demo-Daten laden |

Vor dem ersten `test:e2e` einmal `npx playwright install chromium` ausführen. Ein eigener Browser lässt sich über `CHROME_PATH` angeben.

## Automatische Prüfungen (Schritt 7)

| Check | Prüft |
|---|---|
| `tests` | Lint, Typprüfung, Unit-Tests |
| `quality-gate` | Pflichtangaben im PR, `npm audit` (Q-SE-1), Feature-Grenzen (Q-WA-4), Testabdeckung (Q-WA-3), Build, Bundle-Größe (Q-LE-2), API-Vertrag (Redocly), End-to-End mit axe (Q-IA-1) |

Beide Workflows haben nur Leserechte. Schritte, deren Grundlage noch fehlt, werden mit einem Hinweis übersprungen.

## Technische Festlegungen

- **TypeScript 6.0:** typescript-eslint unterstützt TypeScript 7 noch nicht (`<6.1.0`).
- **`overrides` in `package.json`:** openapi-typescript nennt nur TypeScript 5 als Voraussetzung, läuft aber mit 6.0.
- **`eslint-plugin-jsx-a11y-x`:** Das ursprüngliche jsx-a11y-Plugin unterstützt ESLint 10 nicht. Dies ist die Variante der ESLint Community.
