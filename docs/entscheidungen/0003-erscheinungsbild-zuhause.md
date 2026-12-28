# 0003 · Erscheinungsbild „Zuhause“

- **Datum:** 2026-12-28
- **Status:** entschieden
- **Issue:** #74
- **Entschieden von:** Auftraggeber

## Worum ging es?

Die App sollte nicht nach KI aussehen, sondern elegant und modern. Ein erster, fertig gebauter Entwurf überzeugte nicht („Das Design soll echter und moderner wirken“). Deshalb standen mehrere Richtungen zur Wahl.

## Optionen

- **Entwurf 1, „Klingelbrett“:** Ochsenblut-Rot, Kachelblau, Schmalschrift, Klingelknöpfe. Gebaut und geprüft, dann verworfen.
- **A, „Zuhause“:** ruhige, helle App mit einem echten Küchenfoto. Als Bild gezeigt.
- **B, Kobaltblau:** als Bild gezeigt.
- **C, Weinrot modern:** als Bild gezeigt.

A, B und C waren nur Bilder, erzeugt mit Wegwerf-CSS über der echten App.

## Entscheidung

Gewählt wurde **A**. Der Auftraggeber hat diese Richtung anhand der Bilder ausgesucht.

## Folgen

- Für das Aussehen gilt [docs/design/erscheinungsbild.md](../design/erscheinungsbild.md). Der Klickprototyp in `docs/prototyp/` gilt nur noch für die Funktionen.
- Farben und weitere Werte stehen als Tokens in `client/src/styles/tokens.css`.
- Foto und Schrift liegen selbst gehostet im Projekt und haben freie Lizenzen: das Foto CC0 1.0 (`client/src/styles/fotos/QUELLE.md`), die Schrift Hanken Grotesk SIL OFL 1.1 (`client/src/styles/fonts/OFL.txt`).
- Betroffen sind UX (Styles, Design-Doku), FE (Markup), QA (Browsertests) und DOKU (Anleitung mit Bildern).
