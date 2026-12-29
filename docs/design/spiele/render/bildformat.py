"""Format und Stufe je Bild. Die Render-Skripte und umwandeln.py speichern nur hierueber.

Grenze: AVIF braucht Chrome, Firefox oder Safari ab 16.4 (wie der Vite-Build). Was als AVIF kaum
kleiner waere (kleine Schatten, Schleuder, Kugel), bleibt WebP. Die Durchsicht wird fast
verlustfrei gespeichert, sonst entstehen helle Saeume.

Benoetigt nur Pillow ab 11.3 (AVIF eingebaut).
"""

from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[4]
SPIELE = REPO / "client/src/components/duel/games"
FOTOS = REPO / "client/src/styles/fotos"

# Name (Spiel/Datei ohne Endung) -> (Stufe, Farbabtastung). 4:4:4 haelt farbige Kanten scharf.
AVIF = {
    "endspiel/brett": (62, "4:2:0"),
    "endspiel/brett-quer": (62, "4:2:0"),
    "endspiel/figuren": (72, "4:4:4"),
    "endspiel/vorschau": (64, "4:2:0"),
    "fallobst/buehne": (62, "4:2:0"),
    "fallobst/gegenstaende": (68, "4:4:4"),
    "fallobst/vorschau": (64, "4:2:0"),
    "setzkasten/kasten": (62, "4:4:4"),
    "setzkasten/steine": (72, "4:4:4"),
    "setzkasten/tisch": (64, "4:2:0"),
    "setzkasten/vorschau": (64, "4:2:0"),
    "ssp/vorschau": (64, "4:2:0"),
    "troedelschlacht/buehne": (66, "4:2:0"),
    "troedelschlacht/figuren": (74, "4:4:4"),
    "troedelschlacht/karten": (66, "4:4:4"),
    "troedelschlacht/scheiben": (74, "4:4:4"),
    "troedelschlacht/uhren": (78, "4:4:4"),
    "troedelschlacht/vorschau": (64, "4:2:0"),
    "ueberschlag/auto": (70, "4:4:4"),
    "ueberschlag/bahnen": (58, "4:4:4"),
    "ueberschlag/boden": (58, "4:4:4"),
    "ueberschlag/raeder": (80, "4:4:4"),
    "ueberschlag/raum": (60, "4:2:0"),
    "ueberschlag/vorschau": (64, "4:2:0"),
    "kueche-breit-schmal": (72, "4:2:0"),
}
ALPHA = {"alpha:end-usage": "q", "alpha:cq-level": "10"}
# Das grosse Sammelbild wird so rund 15 KB kleiner, ohne sichtbaren Unterschied.
EXTRA = {"ueberschlag/bahnen": {"color:tune": "ssim"}}

# Ueberschlag: Alle Bahnteile liegen in einem Bild. Jedes Teil hat rundum RAND Bildpunkte mit
# seiner wiederholten Kante, damit beim Komprimieren nichts vom Nachbarn hineinlaeuft.
RAND = 8
SPALTEN = 4

# Handy: "Mein Plan" zeigt vom breiten Foto nur die Mitte. plan.css stellt es auf 46 %; schneidet
# man links 46 % des Wegfallenden ab, bleibt jeder Bildpunkt an seiner Stelle. 1010 reicht fuer
# Fenster bis 480 px bei jeder Hoehe des Kopfes (mindestens 440 px hoch dargestellt).
SCHMAL_BREITE = 1010


def speichern(bild, name, ordner=None):
    """Speichert `bild` als AVIF, wenn `name` in der Tabelle steht; liefert den Pfad."""
    stufe, abtastung = AVIF[name]
    if ordner is None:
        spiel, datei = name.split("/")
        ordner = SPIELE / spiel / "bilder"
    ziel = Path(ordner) / f"{name.split('/')[-1]}.avif"
    ziel.parent.mkdir(parents=True, exist_ok=True)
    durchsichtig = bild.mode == "RGBA"
    bild.save(ziel, "AVIF", quality=stufe, subsampling=abtastung, speed=2,
              advanced={**(ALPHA if durchsichtig else {}), **EXTRA.get(name, {})})
    print(f"{ziel.relative_to(REPO)}: {ziel.stat().st_size / 1000:.0f} KB (q{stufe}, {abtastung})")
    return ziel


def plaetze(groessen):
    """Lage jedes Teils im Sammelbild: {name: (x, y, breite, hoehe)}, der Reihe nach in Zeilen.

    Breite Teile bekommen eine eigene Zeile, die schmalen (Start) ruecken davor.
    """
    zelle = max(b for b, _ in groessen.values() if b <= 1000) + 2 * RAND
    orte, x, y, zeile = {}, 0, 0, 0
    for name, (breite, hoehe) in groessen.items():
        if x and x + breite + 2 * RAND > SPALTEN * zelle:
            x, y, zeile = 0, y + zeile, 0
        orte[name] = (x + RAND, y + RAND, breite, hoehe)
        x += max(breite + 2 * RAND, zelle)
        zeile = max(zeile, hoehe + 2 * RAND)
    return orte


def _mit_rand(bild):
    """Das Bild mit RAND Bildpunkten wiederholter Kante rundum."""
    b, h = bild.size
    gross = Image.new("RGBA", (b + 2 * RAND, h + 2 * RAND), (0, 0, 0, 0))
    gross.paste(bild, (RAND, RAND))
    gross.paste(bild.crop((0, 0, 1, h)).resize((RAND, h)), (0, RAND))
    gross.paste(bild.crop((b - 1, 0, b, h)).resize((RAND, h)), (RAND + b, RAND))
    # Oben und unten aus dem schon verbreiterten Bild, so stimmen auch die Ecken.
    for zeile, ziel in ((RAND, 0), (RAND + h - 1, RAND + h)):
        gross.paste(gross.crop((0, zeile, gross.width, zeile + 1)).resize((gross.width, RAND)), (0, ziel))
    return gross


def sammelbild(teile):
    """Aus {name: RGBA-Bild} ein Bild und die Lage jedes Teils darin."""
    orte = plaetze({name: bild.size for name, bild in teile.items()})
    breite = max(x + b for x, _, b, _ in orte.values()) + RAND
    hoehe = max(y + h for _, y, _, h in orte.values()) + RAND
    blatt = Image.new("RGBA", (breite, hoehe), (0, 0, 0, 0))
    for name, bild in teile.items():
        x, y, _, _ = orte[name]
        blatt.paste(_mit_rand(bild), (x - RAND, y - RAND))
    return blatt, orte


def schmal(foto):
    """Der Ausschnitt des breiten Kuechenfotos fuer schmale Fenster."""
    links = round(0.46 * (foto.width - SCHMAL_BREITE))
    return foto.crop((links, 0, links + SCHMAL_BREITE, foto.height))
