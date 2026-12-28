# Quellen der Spielbilder

Alle Fremd-Assets sind CC0 (gemeinfrei). Die Render-Skripte in `render/` laden sie selbst; im Repo liegen nur die fertigen Bilder.

| Asset                       | Seite                                        | Urheber                               | Lizenz | Wofür                                               |
| --------------------------- | -------------------------------------------- | ------------------------------------- | ------ | --------------------------------------------------- |
| brown_photostudio_02 (HDRI) | https://polyhaven.com/a/brown_photostudio_02 | Sergej Majboroda                      | CC0    | Fensterlicht in allen Bildern                       |
| oak_veneer_01               | https://polyhaven.com/a/oak_veneer_01        | Jenelle van Heerden                   | CC0    | Tischplatte in allen Bildern, Eichensteine          |
| walnut_veneer               | https://polyhaven.com/a/walnut_veneer        | Jenelle van Heerden                   | CC0    | Setzkasten                                          |
| white_oak_veneer            | https://polyhaven.com/a/white_oak_veneer     | Jenelle van Heerden                   | CC0    | Schwalbenschwanz-Federn im Rahmen                   |
| chess_set (Modell)          | https://polyhaven.com/a/chess_set            | Riley Queen                           | CC0    | Schachbrett und Figuren (Farben angepasst)          |
| Marble012                   | https://ambientcg.com/a/Marble012            | ambientCG                             | CC0    | Marmorsteine, Kiesel                                |
| Rock035                     | https://ambientcg.com/a/Rock035              | ambientCG                             | CC0    | Schiefersteine                                      |
| Clay005                     | https://ambientcg.com/a/Clay005              | ambientCG                             | CC0    | Terrakottasteine                                    |
| Metal009                    | https://ambientcg.com/a/Metal009             | ambientCG                             | CC0    | Rauheit der Messingsteine                           |
| Paper001                    | https://ambientcg.com/a/Paper001             | ambientCG                             | CC0    | Papierstruktur                                      |
| studio_garden (HDRI)        | https://polyhaven.com/a/studio_garden        | Sergej Majboroda                      | CC0    | Fallobst: Licht und unscharfer Garten               |
| rough_wood                  | https://polyhaven.com/a/rough_wood           | Rob Tuytel                            | CC0    | Fallobst: Tisch, Kiste, Brett, Pfosten              |
| bark_brown_02               | https://polyhaven.com/a/bark_brown_02        | Rob Tuytel                            | CC0    | Fallobst: Rinde der Schleuder                       |
| brown_leather               | https://polyhaven.com/a/brown_leather        | Rob Tuytel                            | CC0    | Fallobst: Leder der Schleuder                       |
| garden_gnome (Modell)       | https://polyhaven.com/a/garden_gnome         | Bhargav Kubal                         | CC0    | Fallobst: Zwerg                                     |
| cardboard_box_01 (Modell)   | https://polyhaven.com/a/cardboard_box_01     | Rahul Chaudhary                       | CC0    | Fallobst: Karton                                    |
| can_rusted (Modell)         | https://polyhaven.com/a/can_rusted           | Rahul Chaudhary                       | CC0    | Fallobst: Dose                                      |
| cleaner_tin_01 (Modell)     | https://polyhaven.com/a/cleaner_tin_01       | Tom Phillips                          | CC0    | Fallobst: zweite Dose                               |
| food_apple_01 (Modell)      | https://polyhaven.com/a/food_apple_01        | Oliver Harries                        | CC0    | Fallobst: Apfel                                     |
| food_lime_01 (Modell)       | https://polyhaven.com/a/food_lime_01         | Oliver Harries                        | CC0    | Fallobst: Limette                                   |
| lemon (Modell)              | https://polyhaven.com/a/lemon                | Kuutti Siitonen                       | CC0    | Fallobst: Zitrone                                   |
| lythwood_lounge (HDRI)      | https://polyhaven.com/a/lythwood_lounge      | Greg Zaal                             | CC0    | Überschlag: unscharfes Wohnzimmer                   |
| plywood                     | https://polyhaven.com/a/plywood              | Rob Tuytel                            | CC0    | Überschlag: Sperrholz der Bahn                      |
| white_maple_veneer          | https://polyhaven.com/a/white_maple_veneer   | Jenelle van Heerden                   | CC0    | Überschlag: Buche von Klötzen, Auto, Rädern, Stäben |
| herringbone_parquet         | https://polyhaven.com/a/herringbone_parquet  | Jenelle van Heerden, Sergej Majboroda | CC0    | Überschlag: Parkett                                 |
| rough_linen                 | https://polyhaven.com/a/rough_linen          | colormass, Rico Cilliers              | CC0    | Überschlag: Bucheinbände und Zielband               |

Selbst modelliert bzw. prozedural (kein Fremd-Asset): Setzkasten, Steinformen, Keramikglasur, Schere, Kiesel und kariertes Blatt; für Fallobst Gartentisch, Obstkiste, Brett, Pfosten, Astgabel, Schnur, Gummis und Lederlasche; für Überschlag Sperrholzbahn samt Schichtkanten, Bücher, Bauklötze, Rennwagen mit Fahrer, Räder, Zielstäbe und Band.

## Bilder neu rendern

Braucht Python mit `bpy` 5.3 und `Pillow`. Ablage für Downloads: `$SPIELE_RENDER` (Vorgabe `/home/user/render`).

```sh
python render/setzkasten.py            # tisch kasten steine vorschau
python render/endspiel.py              # brett quer figuren vorschau
python render/ssp.py                   # vorschau
python render/fallobst.py              # buehne sprites schleuder vorschau montage
python render/ueberschlag.py           # bahn boden raum auto schatten vorschau masse montage
python render/setzkasten.py kasten --groesse 0.5 --samples 40   # schnelle Probe
```
