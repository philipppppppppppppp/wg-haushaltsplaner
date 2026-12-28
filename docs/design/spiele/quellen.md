# Quellen der Spielbilder

Alle Fremd-Assets sind CC0 (gemeinfrei). Die Render-Skripte in `render/` laden sie selbst; im Repo liegen nur die fertigen Bilder.

| Asset                       | Seite                                        | Urheber                        | Lizenz | Wofür                                      |
| --------------------------- | -------------------------------------------- | ------------------------------ | ------ | ------------------------------------------ |
| brown_photostudio_02 (HDRI) | https://polyhaven.com/a/brown_photostudio_02 | Sergej Majboroda               | CC0    | Fensterlicht in allen Bildern              |
| oak_veneer_01               | https://polyhaven.com/a/oak_veneer_01        | Jenelle van Heerden            | CC0    | Tischplatte in allen Bildern, Eichensteine |
| walnut_veneer               | https://polyhaven.com/a/walnut_veneer        | Jenelle van Heerden            | CC0    | Setzkasten                                 |
| white_oak_veneer            | https://polyhaven.com/a/white_oak_veneer     | Jenelle van Heerden            | CC0    | Schwalbenschwanz-Federn im Rahmen          |
| chess_set (Modell)          | https://polyhaven.com/a/chess_set            | Riley Queen                    | CC0    | Schachbrett und Figuren (Farben angepasst) |
| Marble012                   | https://ambientcg.com/a/Marble012            | ambientCG                      | CC0    | Marmorsteine, Kiesel                       |
| Rock035                     | https://ambientcg.com/a/Rock035              | ambientCG                      | CC0    | Schiefersteine                             |
| Clay005                     | https://ambientcg.com/a/Clay005              | ambientCG                      | CC0    | Terrakottasteine                           |
| Metal009                    | https://ambientcg.com/a/Metal009             | ambientCG                      | CC0    | Rauheit der Messingsteine                  |
| Paper001                    | https://ambientcg.com/a/Paper001             | ambientCG                      | CC0    | Papierstruktur                             |

Selbst modelliert bzw. prozedural (kein Fremd-Asset): Setzkasten, Steinformen, Keramikglasur, Schere, Kiesel und kariertes Blatt.

## Bilder neu rendern

Braucht Python mit `bpy` 5.3 und `Pillow`. Ablage für Downloads: `$SPIELE_RENDER` (Vorgabe `/home/user/render`).

```sh
python render/setzkasten.py            # tisch kasten steine vorschau
python render/endspiel.py              # brett quer figuren vorschau
python render/ssp.py                   # vorschau
python render/setzkasten.py kasten --groesse 0.5 --samples 40   # schnelle Probe
```
