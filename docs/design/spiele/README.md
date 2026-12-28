# Ein weiteres Minispiel einbauen

Server, Datenbank, Duelle-Seite, Dialoge und Spielrahmen sind allgemein. Ein neues Spiel braucht:

| Was | Wo | Inhalt |
|---|---|---|
| Regelwerk | `spiele/src/<id>/`, eine Zeile in `SCORERS` (`spiele/src/index.ts`) | `score(seed, log)` prüft das Protokoll, spielt es nach und gibt die Punkte zurück, sonst `null`. Ohne Uhr, Zufall, DOM (Lint). |
| Vertrag | `docs/api/openapi.yaml`, Enum `MiniGameId` | die Kennung ergänzen, dann `npm run api:types`. Keine Migration. |
| Komponente | `client/src/components/duel/games/<id>/` | Standard-Export mit den `GameProps` aus `games/types.ts`, Stile in `client/src/styles/spiele.css` |
| Eintrag | `GAMES` in `games/registry.ts` | `id`, `name`, `text`, `rules` (2 bis 4 Sätze), `photo`, `photoAlt`, `Component: lazy(…)` |
| Bilder | `games/<id>/bilder/`, Skript in `render/`, Quellen in [quellen.md](quellen.md) | WebP, Vorschau 720 × 540 bis 45 KB, je Spiel höchstens 900 KB, nur CC0 |

## Was die Komponente tut

- Sie bekommt `seed` (Startlage) und `log` (unterbrochene Partie, sonst leer) und füllt die Fläche unter der Leiste.
- `onScore({ score, rest, log })` beim Start und nach jedem Zug. `log` muss das sein, was `score(seed, log)` annimmt, und höchstens 20 000 Zeichen lang.
- `onDone(log, reason)`, wenn nichts mehr geht. `reason` ist ein Satz für die Person.

Punkte, „Beenden“, Escape, Zurück, Speichern und Abschicken übernimmt `GameFrame`. Die Komponente ruft keinen Server und nutzt kein `localStorage`.

Ein geöffnetes Spiel braucht Bedienung mit Finger, Maus und Tastatur, ab 320 px, und axe ohne schwere Befunde (Muster: `e2e/minispiele.spec.ts`).
