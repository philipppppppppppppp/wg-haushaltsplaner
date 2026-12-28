# 0004 · Minispiele im Duell

- **Datum:** 2026-12-28
- **Status:** entschieden (vom Koordinator festgelegt nach Auftrag des Nutzers vom 28.12.2026). Der Mensch kann es über ein Issue „4 · Entscheidung“ ändern.
- **Issue:** #64
- **Entschieden von:** Koordinator

## Worum ging es?

Der Duell-Modus soll neben Schere, Stein, Papier weitere Minispiele bekommen (Vorbilder: Schach, Block Blast, Rider, Angry Birds, Clash Royale), fotorealistisch statt gezeichnet. Offen war, wie zwei Personen nacheinander fair gegeneinander spielen, ohne dass jemand seine Punktzahl selbst bestimmt.

## Optionen

- **A:** Der Client schickt die erreichte Punktzahl. Einfach, aber jede Person kann jede Zahl schicken.
- **B:** Der Client schickt nur das Protokoll seiner Eingaben, der Server spielt es mit denselben Regeln nach und rechnet die Punkte.
- **C:** Live-Duell mit Server als Spielleiter. Verlangt, dass beide gleichzeitig da sind, und eine dauerhafte Verbindung.

## Entscheidung

Gewählt wurde **B**:

- **Punkte-Duelle mit gleicher Startlage.** Der Server vergibt eine Zahl (`seed`); beide bekommen daraus dasselbe Spiel. Mehr Punkte gewinnt, bei Gleichstand bleibt alles (R6).
- **Eine Startlage gehört zu Person, WG und Spiel.** Sie bleibt bestehen, bis jemand dagegen gespielt oder das Duell abgelehnt hat. Erst dann gibt es eine neue.
- **Abgeschickt gilt.** Protokoll und Punkte werden an der Startlage gespeichert. Wird das Duell zurückgezogen oder verfällt es (R5, Austritt), bleiben beide, und die nächste Herausforderung in diesem Spiel benutzt genau dieses Ergebnis. Sonst ließe sich die Startlage durch Abschicken und Zurückziehen beliebig oft neu würfeln oder wiederholen.
- **Je Person und Spiel höchstens ein offenes Minispiel-Duell** (409 `DUELL_LAEUFT`). Schere, Stein, Papier bleibt unbegrenzt.
- **Der Server spielt das Protokoll nach.** Die Regeln stehen im neuen npm-Workspace `spiele/`, den Server und Client gemeinsam benutzen: reines TypeScript ohne DOM, ohne Uhr, ohne eigenen Zufall und ohne Funktionen, die je Browser anders runden dürfen.
- **Vorab gerenderte Bilder.** Die Spiele sehen wie Fotos aus, die Bilder werden mit Blender aus CC0-Quellen gerendert. Kein 3D im Browser, keine Spiele-Engine, keine neuen Laufzeit-Pakete.
- **Ein Agent baut ein Spiel vollständig** (Regeln, Bilder, Oberfläche). Das weicht bewusst von Regel 1 in `AGENTS.md` („Ein Issue, eine Rolle“) ab, um das Nutzungslimit zu schonen. QA prüft weiter jeden Pull Request.

## Folgen

- Neues Verzeichnis `spiele/` (zuständig: BE). Ein neues Spiel braucht einen Ordner darin, eine Zeile in `SCORERS` (`spiele/src/index.ts`) und seine Kennung im Enum `MiniGameId` des Vertrags, keine Migration.
- Migration 005 baut die Tabelle `duels` neu auf und legt `duel_runs` an.
- Zurückgezogene und verfallene Duelle stehen mit ihrer Startlage im Verlauf der WG, die Punkte nicht. Weil die Startlage erhalten bleibt, kann die andere Person sie vor der nächsten Herausforderung kennen und üben. Bei einem offenen Duell kann sie das ohnehin.
- Ändert jemand die Regeln eines Spiels, bleiben auch gespeicherte, noch nicht gespielte Ergebnisse mit ihren alten Punkten gültig.
- Ändert jemand die Regeln eines Spiels, werden Protokolle offener Duelle nicht erneut gespielt: Die Punkte sind beim Abschicken gespeichert. Beide Seiten eines offenen Duells könnten dann aber verschiedene Regeln haben.
- Grenze des Verfahrens: Der Server prüft, dass ein Protokoll zur Startlage und zu den Regeln passt, nicht wie es entstanden ist. Wer die Schnittstelle selbst bedient, kann eine Startlage vorher beliebig oft durchrechnen oder ein Programm spielen lassen. Für eine WG, die sich kennt, wird das hingenommen.

## Beim Bauen herausgestellt (#65 bis #69)

- **Zweites Gerät:** Die laufende Partie liegt nur im Speicher des Browsers. Solange nichts abgeschickt ist, lässt sich dieselbe Startlage auf einem zweiten Gerät (oder nach dem Löschen dieses Speichers) neu beginnen. Das wird hingenommen, obwohl man so bei Endspiel oder Fallobst probieren kann.
- **Anhalten:** Die beiden Spiele, die von selbst weiterlaufen (Überschlag, Trödelschlacht), lassen sich anhalten. So bleibt beliebig viel Bedenkzeit. Unter Freunden ist das vertretbar.
- **Gleiches Ergebnis:** Dass Browser und Server dieselben Punkte rechnen, ist nur mit Chromium und Node geprüft. Safari und Firefox sind nicht geprüft.
- **Regeländerungen:** Gespeicherte Protokolle rechnen nach einer Änderung anders, gespeicherte Punkte bleiben gültig.
- **Leeres Protokoll:** Wer sofort beendet, schickt ein leeres Protokoll ab. Es ist gültig.
