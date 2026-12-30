"""Erzeugt die ausgelieferten Bilder neu aus den WebP-Bildern eines frueheren Stands.

Aufruf im Repo: python3 docs/design/spiele/render/umwandeln.py [git-stand]
Ohne Angabe der letzte Stand vor AVIF (#95). Format und Stufen stehen in bildformat.py. Frisch
gerenderte Bilder brauchen dieses Skript nicht: Die Render-Skripte speichern gleich richtig.
Nach neuem Rendern darf es nicht laufen, es nimmt immer die alten Bilder aus 96fa763.
"""

import io
import json
import subprocess
import sys

from PIL import Image

import bildformat as bf

VOR_AVIF = "96fa763"


def lies(stand, pfad):
    ort = f"{stand}:{pfad.relative_to(bf.REPO).as_posix()}"
    daten = subprocess.run(["git", "show", ort], cwd=bf.REPO, check=True, capture_output=True)
    bild = Image.open(io.BytesIO(daten.stdout))
    return bild.convert("RGBA" if "A" in bild.getbands() else "RGB")


def main(stand):
    for name in bf.AVIF:
        if name == "ueberschlag/bahnen":
            continue
        if name == "kueche-breit-schmal":
            bf.speichern(bf.schmal(lies(stand, bf.FOTOS / "kueche-breit-1560.webp")), name, bf.FOTOS)
            continue
        spiel, datei = name.split("/")
        bf.speichern(lies(stand, bf.SPIELE / spiel / "bilder" / f"{datei}.webp"), name)

    ordner = bf.SPIELE / "ueberschlag/bilder"
    masse = json.loads((ordner / "masse.json").read_text(encoding="utf-8"))
    teile = {n: lies(stand, ordner / f"bahn-{n}.webp") for n in masse["bahn"]["teile"]}
    blatt, orte = bf.sammelbild(teile)
    bf.speichern(blatt, "ueberschlag/bahnen")
    lage = {n: (t.get("x"), t.get("y")) for n, t in masse["bahn"]["teile"].items()}
    if lage == {n: (x, y) for n, (x, y, _, _) in orte.items()}:
        return
    masse["bahn"]["datei"] = "bahnen.avif"
    for n, (x, y, _, _) in orte.items():
        masse["bahn"]["teile"][n].pop("datei", None)
        masse["bahn"]["teile"][n].update(x=x, y=y)
    (ordner / "masse.json").write_text(json.dumps(masse, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else VOR_AVIF)
