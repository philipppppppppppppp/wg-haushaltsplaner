# Ein weiteres Minispiel einbauen

Server, Datenbank, Duelle-Seite, Dialoge und Spielrahmen sind allgemein. Ein neues Spiel braucht:

| Was | Wo | Inhalt |
|---|---|---|
| Regelwerk | `spiele/src/<id>/` mit `index.ts`, eine Zeile in `SCORERS` (`spiele/src/index.ts`) | `score(seed, log)` prüft das Protokoll, spielt es nach und gibt die Punkte zurück, sonst `null`. Ein leeres Protokoll ist gültig. Ohne Uhr, Zufall, DOM (Lint). Nur Rechenarten, die überall gleich runden. |
| Vertrag | `docs/api/openapi.yaml`, Enum `MiniGameId` | die Kennung ergänzen, dann `npm run api:types`. Keine Migration. |
| Komponente | `client/src/components/duel/games/<id>/` | Standard-Export mit den `GameProps` aus `games/types.ts`, Stile in `client/src/styles/spiele.css` |
| Eintrag | `GAMES` in `games/registry.ts`, vor Schere, Stein, Papier | `id`, `name`, `text`, `rules` (2 bis 4 Sätze), `photo`, `photoAlt`, `Component: lazy(…)`, `preload` |
| Bilder | `games/<id>/bilder/`, Skript in `render/`, Quellen in [quellen.md](quellen.md) | AVIF (siehe unten), Vorschau 720 × 540 bis 45 KB, je Spiel höchstens 350 KB beim Start, nur CC0 |

## Was die Komponente tut

- Sie bekommt `seed` (Startlage) und `log` (unterbrochene Partie, sonst leer) und füllt die Fläche unter der Leiste.
- `onScore(state)` beim Start und nach jedem Zug. `state` hat `score`, `rest` (Text in der Leiste) und `log`. `log` muss das sein, was `score(seed, log)` annimmt, und höchstens 20 000 Zeichen lang.
- `onDone(log, reason)`, wenn nichts mehr geht. `reason` ist ein Satz für die Person.

Punkte, „Beenden“, Escape, Zurück, Speichern und Abschicken übernimmt `GameFrame`. Die Komponente ruft keinen Server und nutzt kein `localStorage`.

## Freiwillige Felder der Schnittstelle

Die Typen stehen in `client/src/components/duel/games/types.ts`.

| Feld | Wofür |
|---|---|
| `settle` (in `onScore`) | Läuft gerade ein Zug, rechnet es ihn zu Ende und gibt die Punkte zurück, die für `log` gelten. So stimmt, was „Beenden“ mitten in der Bewegung abschickt. |
| `pause` (in `onScore`) | Für Spiele, die von selbst weiterlaufen: anhalten und den Stand melden, bevor der Rahmen beim Beenden nachfragt. |
| `gain` (in `onScore`) | Zugewinn, der kurz an der Stelle von „Punkte“ steht. Ohne Angabe ist es der Unterschied der Punkte. |
| `preload` (im Eintrag) | Holt Code und Bilder, sobald das Fenster zum Spiel offen ist. |
| `data-autofocus` (Attribut im Spiel) | Markiert die Spielfläche oder das erste Teil. Dorthin geht der Fokus beim Öffnen und nach „Abbrechen“. |

## Bildformat

`render/bildformat.py` legt je Bild Stufe und Farbabtastung fest. Die Render-Skripte speichern über `als_bild` gleich so; `python3 docs/design/spiele/render/umwandeln.py` erzeugt die Dateien neu aus den WebP-Bildern vor AVIF (aus der Git-Geschichte). Weil das Skript immer die alten Bilder aus 96fa763 nimmt, darf es nach neuem Rendern nicht laufen (die Render-Skripte speichern dann selbst richtig).

- AVIF braucht Chrome, Firefox oder Safari ab 16.4. Das ist auch die Untergrenze des Vite-Builds.
- Durchsicht fast verlustfrei, sonst gibt es helle Säume. Sehr kleine Bilder bleiben WebP, als AVIF wären sie kaum kleiner.
- Eine neue Stufe nur nach Vergleich in 100 % und 200 %. Richtwert: PSNR ab etwa 42 dB oder SSIM ab 0,985.
- „Überschlag“: Alle Bahnteile liegen in `bahnen.avif` (Lage in `masse.json`), jedes mit 8 px wiederholter Kante. `images.ts` schneidet sie wieder aus.

## Vorgehen für ein neues Spiel

1. Regeln mit Tests in `spiele/` schreiben. Mit einem Skript in `spiele/scripts/` belegen, dass das Spiel lösbar ist, und mit einem Bot oder vielen Versuchen messen, wie schwer es ist.
2. Kennung in den Vertrag und in `SCORERS` eintragen.
3. Bilder rendern, Quellen in [quellen.md](quellen.md) eintragen und auf Bildschirmfotos ansehen.
4. Komponente und Eintrag bauen. Die Tests anpassen, die alle Spiele aufzählen.
5. Spiele, die von selbst weiterlaufen, halten bei „Beenden“, im Hintergrund und beim Drehen des Geräts an.
6. Prüfen: Finger, Maus und Tastatur, ab 320 px, 200 % Schrift, „Bewegung reduzieren“, axe ohne schwere Befunde (Muster: `e2e/minispiele.spec.ts`), ein Duell, bei dem der Browser dieselben Punkte zeigt wie `score(seed, log)`, und `npm run size`.

Antippen und Ziehen mit echten Zeigerereignissen testen, nicht nur mit der Tastatur. Schwellen dafür in Bildschirmpixeln festlegen.
