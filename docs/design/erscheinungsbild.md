# Erscheinungsbild „Klingelbrett“

Stand: 28.12.2026 · Issue #74 · Quelle der Werte: `client/src/styles/tokens.css`, Bausteine: [komponenten.md](komponenten.md).

Dieses Erscheinungsbild löst den Klickprototyp als Vorbild für das **Aussehen** ab. Funktionen, Abläufe, Fehlertexte und Akzeptanzkriterien bleiben.

## Idee

Eine Altbau-WG: Dielen in Ochsenblut, helle Küchenkacheln in kühlem Blau, das gelbe Licht im Klingelknopf. Die Form kommt vom Klingelbrett an der Haustür. Es gibt zwei Formen:

- **Schild:** Rechteck mit kleiner Ecke (4 bis 8 px). Für Navigation, Zeilen, Knöpfe, Felder, Initialen.
- **Klingelknopf:** Kreis mit Ring und innerer Scheibe. Nur für das, was man drückt und was leuchtet: Abhaken und die Zähler in der Navigation (dazu das Brett auf „Mein Plan“ und der Anmeldeseite).

**Gelb (`--wg-bell`) heißt immer „hier klingelt etwas“:** offene Anfrage, überfällig, Zähler, Duell-Knopf. Sonst gibt es kein Gelb.

## Farben

| Token | Hell | Dunkel | Wofür |
|---|---|---|---|
| `bg` | #E3ECF2 | #1A0B10 | Seite (Kachel) |
| `surface` / `surface-2` | #FFFFFF / #D3E0E9 | #28131A / #371C25 | Schilder und Flächen / Vertiefungen |
| `ink` / `muted` | #2B0D14 / #654A53 | #F5EBEE / #CBB3BA | Text / Nebentext |
| `primary` | #5C1224 | #BFDDF0 | Knöpfe, Links, Balken |
| `hero` / `on-hero` | #4D0F1D / #D6E6F0 | gleich | Leiste, Kopf am Handy, Anmeldung |
| `bell` / `on-bell` | #FFD23F / #2B0D14 | gleich | „Hier klingelt etwas“ |
| `bar` | #6A8FA6 | #7FA6BD | Säulen, nicht ausgewählt |
| `member-1` bis `-6` | Namensschild-Farben, Schrift immer #2B0D14 | gleich | Personen |

Alle Paare sind nachgerechnet: [kontraste.md](kontraste.md). Kategorien haben keine eigene Farbe, sie stehen als Wort da.

## Schrift

Selbst gehostet unter SIL OFL 1.1 (`client/src/styles/fonts/`, Lizenz in `OFL.txt`), keine Aufrufe zu fremden Servern.

- **Special Gothic Condensed One** (`--wg-font-display`, nur Gewicht 400, nie künstlich fett): h1, h2, große Zahlen, Beträge in Zeilen, Reiter, Initialen, Wortmarke.
- **Special Gothic** (`--wg-font`, variabel 400 bis 700): alles andere. Beträge mit Tabellenziffern.
- Ersatzschriften sind auf Laufweite und Zeilenhöhe angeglichen, damit beim Laden nichts springt.
- Beide Schriften haben ä, ö, ü, ß, €, „“, – und Tabellenziffern. Nur `✓` fehlt, das übernimmt die Systemschrift.

## Formen und Aufbau

- Listen sind Klingelbrett-Zeilen: Schilder direkt untereinander mit 2 px Abstand, nur außen 8-px-Ecken.
- Keine Ränder und keine Schatten auf Flächen. Schatten haben nur Dialog und Toast.
- Alles linksbündig. Hierarchie durch Schriftgröße, Fläche und Weißraum.
- PC ab 1120 px: Klingelbrett links (256 px). Tablet ab 760 px: 184 px. Handy: Kopf in Ochsenblut, unten fünf Schilder.
- Bewegung nur als Antwort auf einen Druck (Haken) und einmal beim Anmelden. „Bewegung reduzieren“ schaltet alles ab.

## Was wir vermeiden und warum

Diese Muster sehen nach Baukasten oder KI-Entwurf aus und sagen nichts über eine WG:

- gleichförmige weiße Karten mit Rand, Schatten und großer Rundung: Alles wirkt gleich wichtig.
- Pillenformen, Pastell-Kacheln mit Icon, Verläufe, Haus-Illustration und Haus-Logo: Zierde ohne Aussage.
- Mittelpunkte zwischen Angaben, Pfeile im Text, Großbuchstaben-Etiketten, Zeilen über der Überschrift: Lesen wird schwerer.
- Zentrierte Leerzustände mit Icon: Der nächste Schritt steht besser als Satz und Knopf da.
- Icons, wo ein Wort reicht: Die Navigation besteht aus Wörtern.
- Hover-Effekte, die Flächen anheben, und Einblend-Animationen: Bewegung ohne Anlass lenkt ab.
