"""Bilder fuer "Setzkasten": Tisch, Kasten, Steine, Vorschaubild.

Aufruf: python setzkasten.py [tisch kasten steine vorschau] [--groesse 0.5] [--samples 48]
"""
import math
import random

import bpy
from PIL import Image, ImageChops, ImageFilter

import szene as sz

# Masse in cm
FACH = 3.0
STEG = 0.36
RAHMEN = 1.9
RASTER = FACH + STEG
INNEN = 8 * FACH + 7 * STEG
AUSSEN = INNEN + 2 * RAHMEN
BILD = AUSSEN + 1.8          # Bildbreite von kasten.webp
BODEN = 0.6                  # Oberseite der Fachboeden
STEG_H = 0.55                # Stege ueber dem Boden
RAHMEN_H = BODEN + 1.0
STEIN = FACH * 0.975
HOEHE = 0.95
SPRITE = 176
FACH_PX = 150                # Fachbreite im Stein-Bild
RAND_LO = 9                  # Rand links/oben
MATERIALIEN = ["marmor", "schiefer", "terrakotta", "eiche", "messing", "keramik"]


def nussbaum(name, wert, rau=0.0, saat=0):
    return sz.material(name, sz.polyhaven_textur("walnut_veneer"), hsv=(0.49, 0.95, wert),
                       rauheit_mal=0.75, rauheit_plus=0.08 + rau, normal=0.7, kratzer=0.35,
                       flecken=0.22, saat=saat)


def kasten():
    """Der Kasten steht mittig auf z=0."""
    boden = nussbaum("Boden", 0.36, rau=0.15, saat=1)
    stege = nussbaum("Stege", 0.66, saat=2)
    rahmen = nussbaum("Rahmen", 0.52, saat=3)
    keil = sz.material("Keil", sz.polyhaven_textur("white_oak_veneer"), hsv=(0.5, 0.9, 0.85),
                       rauheit_mal=0.8, rauheit_plus=0.1, kratzer=0.4)
    h = INNEN / 2
    a = AUSSEN / 2
    sz.quader("Grund", INNEN + 0.2, INNEN + 0.2, BODEN - 0.02, boden, kachel=34, versatz=(0.1, 0.2))
    for reihe in range(8):
        for spalte in range(8):
            x = -h + spalte * RASTER + FACH / 2
            y = h - reihe * RASTER - FACH / 2
            sz.quader("Fach", FACH + 0.04, FACH + 0.04, BODEN, boden, ort=(x, y, 0), kachel=30,
                      drehung=math.radians(random.uniform(-1.5, 1.5)))
    for i in range(1, 8):
        p = -h + i * RASTER - STEG / 2
        sz.quader("Steg", STEG, INNEN + 0.1, BODEN + STEG_H, stege, ort=(p, 0, 0), fase=0.07,
                  kachel=26, drehung=0)
        for j in range(8):
            x = -h + j * RASTER + FACH / 2
            sz.quader("Quersteg", FACH + 0.02, STEG, BODEN + STEG_H - 0.015, stege, ort=(x, p, 0),
                      fase=0.07, kachel=26, drehung=math.pi / 2)
    fuge = 0.012
    seiten = {
        "unten": [(-a + fuge, -a), (a - fuge, -a), (h - fuge, -h), (-h + fuge, -h)],
        "rechts": [(a, -a + fuge), (a, a - fuge), (h, h - fuge), (h, -h + fuge)],
        "oben": [(a - fuge, a), (-a + fuge, a), (-h + fuge, h), (h - fuge, h)],
        "links": [(-a, a - fuge), (-a, -a + fuge), (-h, -h + fuge), (-h, h - fuge)],
    }
    for name, umriss in seiten.items():
        laengs = name in ("unten", "oben")
        sz.prisma(name, umriss, 0, RAHMEN_H, rahmen, fase=0.16, kachel=38,
                  drehung=math.pi / 2 if laengs else 0)
    # Schwalbenschwanz-Federn quer ueber die Gehrungen
    mitte = (a + h) / 2
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        form = [(-0.62, -0.34), (0, -0.15), (0.62, -0.34), (0.62, 0.34), (0, 0.15), (-0.62, 0.34)]
        o = sz.prisma("Feder", form, RAHMEN_H - 0.2, RAHMEN_H + 0.004, keil,
                      ort=(sx * mitte, sy * mitte, 0), fase=0.015, kachel=9)
        o.rotation_euler.z = math.radians(-45 if sx == sy else 45) + math.radians(random.uniform(-1, 1))


def koernung(m, saat):
    """Magerung im Ton: kleine Poren und helle Koerner."""
    links = m.node_tree.links
    bsdf = m.node_tree.nodes["Principled BSDF"]
    korn = _rauschen(m, 11.0, 2, saat=saat)
    hs = _knoten(m, "ShaderNodeHueSaturation", Color=bsdf.inputs["Base Color"].links[0].from_socket,
                 Value=_bereich(m, korn, 0.34, 0.68, 0.55, 1.4))
    links.new(hs.outputs["Color"], bsdf.inputs["Base Color"])
    bump = _knoten(m, "ShaderNodeBump", Height=korn, Distance=0.05, Strength=0.8,
                   Normal=bsdf.inputs["Normal"].links[0].from_socket)
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def stein_material(art, v):
    saat = 10 + art * 3 + v
    if art == 0:
        return sz.material(f"Marmor{v}", sz.ambientcg("Marble012"), hsv=(0.5, 0.8, 1.12),
                           rauheit_mal=1.0, rauheit_plus=0.14, normal=0.4, kratzer=0.25, saat=saat)
    if art == 1:
        return sz.material(f"Schiefer{v}", sz.ambientcg("Rock035"), hsv=(0.5, 0.55, 0.9),
                           rauheit_mal=0.8, rauheit_plus=0.05, normal=0.85, flecken=0.2, saat=saat)
    if art == 2:
        return koernung(sz.material(f"Terrakotta{v}", sz.ambientcg("Clay005"), hsv=(0.465, 1.22, 0.78),
                           rauheit_mal=0.6, rauheit_plus=0.42, normal=1.6, flecken=0.28, saat=saat), saat)
    if art == 3:
        return sz.material(f"Eiche{v}", sz.polyhaven_textur("oak_veneer_01"), hsv=(0.503, 0.92, 1.22),
                           rauheit_mal=0.8, rauheit_plus=0.12, normal=1.2, kratzer=0.3, saat=saat)
    if art == 4:
        return messing(v, saat)
    return glasur(v, saat)


def _knoten(m, art, **eingaenge):
    k = m.node_tree.nodes.new(art)
    for name, wert in eingaenge.items():
        ziel = k.inputs[name.replace("_", " ")]
        if isinstance(wert, (int, float, tuple)):
            ziel.default_value = wert
        else:
            m.node_tree.links.new(wert, ziel)
    return k


def _rauschen(m, skala, detail, streck=(1, 1, 1), saat=0):
    t = m.node_tree.nodes.new("ShaderNodeTexCoord")
    mp = _knoten(m, "ShaderNodeMapping", Vector=t.outputs["Object"], Scale=streck,
                 Location=(saat * 3.7, saat * 1.9, 0))
    return _knoten(m, "ShaderNodeTexNoise", Vector=mp.outputs["Vector"], Scale=skala,
                   Detail=detail).outputs["Fac"]


def _bereich(m, wert, von, bis, nach0, nach1):
    return _knoten(m, "ShaderNodeMapRange", Value=wert, From_Min=von, From_Max=bis,
                   To_Min=nach0, To_Max=nach1).outputs["Result"]


def _woelbung(m, staerke, vorher=None):
    """Leicht kissenfoermige Oberflaeche, damit sich das Licht darin verlaeuft."""
    t = m.node_tree.nodes.new("ShaderNodeTexCoord")
    flach = _knoten(m, "ShaderNodeVectorMath", Vector=t.outputs["Object"])
    flach.operation = "MULTIPLY"
    flach.inputs[1].default_value = (1, 1, 0)
    lang = m.node_tree.nodes.new("ShaderNodeVectorMath")
    lang.operation = "DOT_PRODUCT"
    for i in (0, 1):
        m.node_tree.links.new(flach.outputs["Vector"], lang.inputs[i])
    hoehe = _bereich(m, lang.outputs["Value"], 0, 2.0, staerke, 0.0)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bump = _knoten(m, "ShaderNodeBump", Height=hoehe, Distance=1.0, Strength=1.0)
    if vorher or bsdf.inputs["Normal"].links:
        m.node_tree.links.new(vorher or bsdf.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
    m.node_tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def messing(v, saat):
    """Gebuerstetes Messing mit Anlaufflecken und Kratzern."""
    k = sz.ambientcg("Metal009")
    m = sz.material(f"Messing{v}", {"rough": k["rough"]}, farbe=(0.66, 0.44, 0.145), metall=1.0,
                    rauheit_mal=0.6, rauheit_plus=0.15, kratzer=0.8, saat=saat)
    links = m.node_tree.links
    bsdf = m.node_tree.nodes["Principled BSDF"]
    strich = _rauschen(m, 2.2, 3, (0.35, 22, 1), saat)
    hs = _knoten(m, "ShaderNodeHueSaturation", Color=bsdf.inputs["Base Color"].links[0].from_socket,
                 Value=_bereich(m, strich, 0.3, 0.7, 0.62, 1.3))
    anlauf = _bereich(m, _rauschen(m, 0.75, 6, saat=saat + 1), 0.46, 0.68, 0.0, 0.75)
    misch = m.node_tree.nodes.new("ShaderNodeMix")
    misch.data_type = "RGBA"
    misch.inputs["B"].default_value = (0.2, 0.105, 0.03, 1)
    links.new(anlauf, misch.inputs["Factor"])
    links.new(hs.outputs["Color"], misch.inputs["A"])
    links.new(misch.outputs["Result"], bsdf.inputs["Base Color"])
    bump = _knoten(m, "ShaderNodeBump", Height=strich, Distance=0.02, Strength=0.6)
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _woelbung(m, 0.035)
    return m


def glasur(v, saat):
    """Dunkelgruene Glasur: Farbe laeuft zum Rand dunkel zusammen, Stippen, glaenzend."""
    m = sz.material(f"Keramik{v}", farbe=(0.009, 0.085, 0.044), rauheit=0.17, flecken=0.6, saat=saat)
    links = m.node_tree.links
    bsdf = m.node_tree.nodes["Principled BSDF"]
    stippen = _bereich(m, _rauschen(m, 8.0, 1, saat=saat), 0.64, 0.70, 0.0, 1.0)
    misch = m.node_tree.nodes.new("ShaderNodeMix")
    misch.data_type = "RGBA"
    misch.inputs["B"].default_value = (0.004, 0.008, 0.005, 1)
    links.new(stippen, misch.inputs["Factor"])
    links.new(bsdf.inputs["Base Color"].links[0].from_socket, misch.inputs["A"])
    links.new(misch.outputs["Result"], bsdf.inputs["Base Color"])
    # unebene Glasur bricht das Spiegelbild des Zimmers je Stein anders
    bump = _knoten(m, "ShaderNodeBump", Height=_rauschen(m, 0.75, 2.5, saat=saat), Distance=0.3,
                   Strength=0.55)
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _woelbung(m, 0.14)
    return m


def stein(art, v, ort=(0, 0, 0), dreh=None, mat=None):
    """Ein Stein; Form je Material, damit die Sorten sich auch ohne Farbe unterscheiden."""
    zufall = random.Random(100 + art * 7 + v)
    mat = mat or stein_material(art, v)
    h = STEIN / 2
    fase = [0.14, 0.07, 0.24, 0.11, 0.13, 0.4][art]
    hoehe = HOEHE * [1.0, 0.9, 1.02, 1.0, 0.95, 1.05][art] * zufall.uniform(0.97, 1.03)
    kachel = [15.0, 7.0, 9.0, 13.0, 7.0, 10.0][art]
    umriss = []
    zacken = [0.008, 0.06, 0.022, 0.008, 0.003, 0.012][art]
    teile = 7 if art == 1 else 4
    ecken = [(-h, -h), (h, -h), (h, h), (-h, h)]
    for i in range(4):
        (x0, y0), (x1, y1) = ecken[i], ecken[(i + 1) % 4]
        for t in range(teile):
            f = t / teile
            x, y = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f
            if art == 1 or t == 0:
                x += zufall.uniform(-zacken, zacken) - math.copysign(zacken / 2, x) * (abs(x) > h - 0.01)
                y += zufall.uniform(-zacken, zacken) - math.copysign(zacken / 2, y) * (abs(y) > h - 0.01)
                umriss.append((x, y))
    drehung = math.pi / 2 * zufall.randint(0, 1) if art == 3 else zufall.uniform(-0.3, 0.3)
    o = sz.prisma(f"Stein{art}{v}", umriss, 0, hoehe, mat, ort=ort, fase=fase, kachel=kachel,
                  versatz=(zufall.random(), zufall.random()), drehung=drehung,
                  segmente=5 if art in (2, 5) else 3)
    if dreh is None:
        dreh = math.radians(zufall.choice((-1, 1)) * zufall.uniform(0.3, 0.9))
    o.rotation_euler.z = dreh
    return o


def bild_tisch(args):
    s = sz.neue_szene(1800, 1800, args)
    sz.licht(welt=0.62, flaeche=0.75, hoehe=38, abstand=110, groesse=40)
    sz.tisch()
    sz.kamera_ortho(1800 / (1400 / BILD))
    pfad = sz.rendern("sk-tisch")
    sz.als_webp(Image.open(pfad).convert("RGB"), sz.SPIELE / "setzkasten/bilder/tisch.webp", 74, 260)
    del s


def schatten_mildern(bild, staerke=0.65, weich=12, auslauf=28):
    """Der Schlagschatten steht am Bildschirm sonst hart und schwarz: heller und weicher.

    Deckend (Alpha ueber 235) ist nur der Kasten selbst, er bleibt unveraendert.
    """
    a = bild.getchannel("A")
    kasten_maske = a.point(lambda v: 255 if v > 235 else 0)
    # Nie dichter als vorher, links und oben bleibt es also frei.
    schatten = ImageChops.darker(a, a.filter(ImageFilter.GaussianBlur(weich)))
    schatten = schatten.point(lambda v: round(v * staerke))
    w, h = a.size
    px = schatten.load()
    for y in range(h):
        for x in range(w):
            d = min(x, y, w - 1 - x, h - 1 - y)
            if d < auslauf:
                px[x, y] = round(px[x, y] * d / auslauf)
    neu = bild.copy()
    neu.putalpha(Image.composite(a, schatten, kasten_maske))
    return neu


def bild_kasten(args):
    random.seed(5)
    sz.neue_szene(1400, 1400, args, transparent=True)
    sz.licht()
    kasten()
    sz.faenger()
    sz.kamera_ortho(BILD)
    pfad = sz.rendern("sk-kasten")
    bild = sz.saeubern(Image.open(pfad), rand=max(2, round(10 * args.groesse)))
    bild = schatten_mildern(bild)
    sz.als_webp(bild, sz.SPIELE / "setzkasten/bilder/kasten.webp", 82, 330)


def bild_steine(args):
    random.seed(6)
    gross = 2  # doppelt rendern, dann verkleinern
    ziel_px = SPRITE
    sz.neue_szene(ziel_px * gross, ziel_px * gross, args, transparent=True)
    sz.licht()
    sz.faenger()
    cm_je_px = FACH / FACH_PX
    versatz = (SPRITE / 2 - (RAND_LO + FACH_PX / 2)) * cm_je_px
    sz.kamera_ortho(SPRITE * cm_je_px, ziel=(versatz, -versatz, 0))
    blatt = Image.new("RGBA", (3 * SPRITE, 6 * SPRITE), (0, 0, 0, 0))
    for art in range(6):
        for v in range(3):
            o = stein(art, v)
            pfad = sz.rendern(f"sk-stein-{art}-{v}")
            bild = Image.open(pfad).convert("RGBa").resize((SPRITE, SPRITE), Image.LANCZOS)
            blatt.paste(sz.saeubern(bild.convert("RGBA"), rand=7), (v * SPRITE, art * SPRITE))
            bpy.data.objects.remove(o)
    blatt.save(sz.WORK / "sk-steine.png")
    sz.als_webp(blatt, sz.SPIELE / "setzkasten/bilder/steine.webp", 84, 230)


def masse():
    ursprung = (BILD - INNEN) / 2 / BILD
    rund = lambda w: round(w, 6)
    rechts = SPRITE - RAND_LO - FACH_PX
    sz.masse_schreiben("setzkasten", {
        "kasten": {"groesse": 1400, "faecher": 8, "ursprung": [rund(ursprung), rund(ursprung)],
                   "fach": rund(FACH / BILD), "raster": rund(RASTER / BILD)},
        "steine": {"datei": "steine.webp", "bild": SPRITE, "spalten": "variante 0-2",
                   "zeilen": MATERIALIEN,
                   "rand": {"links": rund(RAND_LO / FACH_PX), "oben": rund(RAND_LO / FACH_PX),
                            "rechts": rund(rechts / FACH_PX), "unten": rund(rechts / FACH_PX)},
                   "randEinheit": "Anteil der Fachbreite"},
        "tisch": {"groesse": 1800, "massstabZumKasten": 1.0},
    })


def bild_vorschau(args):
    random.seed(8)
    sz.neue_szene(720, 540, args)
    sz.licht(welt=0.68, flaeche=1.05, hoehe=42)
    sz.tisch()
    kasten()
    mats = {(a, v): stein_material(a, v) for a in range(6) for v in range(3)}
    h = INNEN / 2
    belegung = [
        "........",
        "..00....",
        "...05.4.",
        "55..5.4.",
        "1533.224",
        "1.3..2.4",
        "11322.04",
        "11332500",
    ]
    for reihe, zeile in enumerate(belegung):
        for spalte, z in enumerate(zeile):
            if z != ".":
                v = random.randrange(3)
                ort = (-h + spalte * RASTER + FACH / 2, h - reihe * RASTER - FACH / 2, BODEN)
                stein(int(z), v, ort=ort, mat=mats[(int(z), v)])
    a = AUSSEN / 2
    daneben = [(4, 1, a + 2.6, -8.5, 17), (0, 2, a + 4.6, -5.2, -24), (5, 0, a + 2.0, -12.6, 41),
               (2, 1, -9.5, -a - 2.9, 12), (3, 0, -5.4, -a - 3.6, -33)]
    for art, v, x, y, grad in daneben:
        stein(art, v, ort=(x, y, 0), dreh=math.radians(grad), mat=mats[(art, v)])
    bpy.context.scene.view_settings.exposure = 0.3
    ziel = (2.6, -4.5, 0.3)
    sz.kamera_persp((16, -63, 49), ziel, brennweite=72, blende=2.2, schaerfe=(3.5, -9, 1.6))
    pfad = sz.rendern("sk-vorschau")
    sz.als_webp(Image.open(pfad).convert("RGB"), sz.SPIELE / "setzkasten/bilder/vorschau.webp", 82, 45)


if __name__ == "__main__":
    args = sz.argumente(["tisch", "kasten", "steine", "vorschau"])
    for teil in args.teile:
        {"tisch": bild_tisch, "kasten": bild_kasten, "steine": bild_steine,
         "vorschau": bild_vorschau}[teil](args)
    masse()
