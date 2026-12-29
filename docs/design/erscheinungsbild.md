# Erscheinungsbild „Zuhause“

Stand: 28.12.2026 · Issue #74 · Quelle der Werte: `client/src/styles/tokens.css`, Bausteine: [komponenten.md](komponenten.md).

Dieses Erscheinungsbild gilt für das **Aussehen**. Funktionen, Abläufe, Fehlertexte und Akzeptanzkriterien bleiben.

## Vorgeschichte

Entwurf 1, „Klingelbrett“ (Ochsenblut, Kachelblau, Klingelknöpfe, Schmalschrift), war gebaut. Der Nutzer fand ihn nicht echt und modern genug. Deshalb diese Richtung: eine heutige App, wie man sie aus dem Store kennt, ohne Motto und ohne Metapher.

## Idee

Ein echtes Küchenfoto zeigt sofort, worum es geht: das Zuhause. Es steht genau zweimal, auf „Anmelden“ (auch „Konto anlegen“) und als Kopf von „Mein Plan“. Alles andere ist ruhig: Weiß, Tinte, viel Raum, klare Schrift, feine Linien statt Kästen.

**Eine Signalfarbe (`--wg-signal`, Rot) heißt immer „hier wartet etwas auf dich“:** offene Anfrage, überfällig, Zähler. Sonst gibt es Rot nur bei Fehlern und Schulden.

## Farben

| Token | Hell | Dunkel | Wofür |
|---|---|---|---|
| `bg` | #FFFFFF | #17191A | Seite, Leiste, Listen |
| `surface` / `surface-2` | #FFFFFF / #F3F3F1 | #202324 / #282C2D | Dialog, Felder / Flächen, Hinweise, aktiver Eintrag |
| `line` / `line-strong` | #E6E6E3 / #85898A | #34393B / #858B8D | Trennlinien / Ränder von Bedienelementen |
| `ink` / `muted` | #16181A / #5F6467 | #F3F4F3 / #ABB1B3 | Text / Nebentext |
| `primary` / `primary-soft` | #16181A / #ECECEA | #F3F4F3 / #313537 | Hauptknopf / heller Knopf |
| `signal` / `on-signal` | #D0301C / #FFFFFF | #FF6A52 / #16181A | „Hier wartet etwas“ |
| `ok`, `warn`, `bad` | #1C6B43, #7A4D00, #C22A17 | #84D3A5, #F0C065, #FF8B78 | Bedeutung; `ok` und `bad` mit `-soft`-Fläche |
| `bar` | #C9CBC9 | #4A5053 | nicht gewählte Säulen |
| `hero` / `on-hero` | #16181A / #FFFFFF | gleich | unter dem Foto und Schrift darauf |

Personenfarben stammen aus dem Foto (Tassen, Dosen, Holz, Pflanzen), sind in hell und dunkel gleich, die Schrift darauf ist immer #16181A: 1 #7FB3CF, 2 #E8975A, 3 #B3A4DC, 4 #8DBB62, 5 #F08A9E, 6 #E6BD4F, ehemalig #B9BCBB.

Im Dunkeln trennen Linien, nicht Flächen. Alle Paare sind nachgerechnet: [kontraste.md](kontraste.md).

## Schrift

Eine Familie: **Hanken Grotesk** (variabel, 100 bis 900), selbst gehostet unter SIL OFL 1.1 (`client/src/styles/fonts/`, Lizenz in `OFL.txt`), keine Aufrufe zu fremden Servern.

| Stufe | Größe | Gewicht |
|---|---|---|
| h1 | 2,125 bis 3 rem | 680, Zeilenhöhe 1,08 |
| h2 | 1,3125 rem | 660 |
| h3 | 1,0625 rem | 620 |
| große Beträge | 2 rem, Gesamtsumme bis 3,5 rem | 680 |
| Text, Nebentext, klein | 1,0625 / 0,9375 / 0,8125 rem | 400 |

- Laufweite: Text −0,006 em, h1, h2 und große Zahlen −0,025 em.
- Zahlen in Listen, Beträgen und Balken mit Tabellenziffern. Die Null hat keinen Strich.
- Die Ersatzschrift „WG Ersatz“ (Arial oder Liberation Sans) ist auf Laufweite und Zeilenhöhe angeglichen.
- `--wg-font-display` zeigt auf dieselbe Familie.

## Foto

Ausschnitt aus „Brown Photostudio 02“, Poly Haven, Lizenz CC0 1.0: <https://polyhaven.com/a/brown_photostudio_02>. Dateien und Quelle in `client/src/styles/fotos/`.

- CSS-Hintergrund, reine Zierde. Auf „Anmelden“ gilt die kleine Datei bis 480 px Breite und bis 1,5-facher Dichte.
- Kopf von „Mein Plan“ bis 480 px Breite: nur der sichtbare Mittelteil (`kueche-breit-schmal.avif`, 1010 × 900), Lage und Schärfe wie beim ganzen Foto.
- Handy, „Mein Plan“: Kopf mindestens 400 px hoch, Foto mindestens 440 px hoch, sodass das Regal mit den Tassen zwischen WG-Name und Überschrift steht. Die Abdunklung oben endet bei 80 px, die untere beginnt 40 px über der Überschrift.
- Die Abdunklung sichert den Kontrast unabhängig vom Bild: hinter Fließtext mindestens 0,58, hinter großer Schrift mindestens 0,45, oben für WG-Name und Knopf 0,6 (am Handy auf den ersten 44 px). Sie hängt am Text und wächst mit ihm. Im Dunkeln liegen zusätzlich 0,15 über dem ganzen Foto.

## Formen und Aufbau

- Listen ohne Flächen: Zeilen mit 1-px-Linie, die letzte ohne, Inhalt auf der Fluchtlinie.
- Flächen (`surface-2`, Radius 18, ohne Rand) nur für das, was für sich steht: Saldo, Einkauf abrechnen, Auswertungen, Anfragen. Nie verschachtelt.
- Radien 8, 12, 16, 24 px; voll rund nur Kreise (Initialen, Haken, Zähler).
- Schatten nur an Dialog und Toast.
- Handy: WG-Name oben, fünf Reiter unten (Icon über Wort). Tablet: Leiste 96 px. PC ab 1120 px: Seitenleiste 240 px.
- Seitenkopf: Überschrift links, Hauptknopf rechts in derselben Zeile, darunter der Satz.
- Fluchtlinie: 20 px Rand am Handy, 32 px am Tablet, 48 px am PC.
- Keine Einblend-Animationen. Bewegung nur als Antwort auf eine Handlung und beim Laden; „Bewegung reduzieren“ schaltet sie ab.

## Was wir vermeiden

- Karten-Raster mit Rand und Schatten, Kasten im Kasten.
- Pastell-Kacheln mit Icon, Verläufe als Zierde (nur die Abdunklung über dem Foto).
- Mittelpunkte zwischen Angaben, Pfeile in Texten, Großbuchstaben-Etiketten, kleine Zeilen über der Überschrift.
- Zentrierte Leerzustände mit Icon.
- Hover, der Flächen anhebt.
- Alles aus dem Klingelbrett.
