"""Bilder fuer "Ueberschlag": Holzbahn auf Buechern und Baukloetzen, Parkett, Zimmer, Auto.

Aufruf: python ueberschlag.py [bahn boden raum auto schatten vorschau masse montage]
        [--groesse 0.25] [--samples 32] [--nur welle,schanze]

Achsen: x = Fahrtrichtung, z = Hoehe (im Spiel y), y = Tiefe (Kamera blickt nach +y).
Die Vorderkante der Bahn liegt bei y = 0; ihre Oberkante ist im Bild genau die Linie aus
ueberschlag-strecken.json.
"""
import argparse
import json
import math
import random
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter

import bildformat
import fallobst as fo
import szene as sz

GEOMETRIE = json.loads((Path(__file__).with_name("ueberschlag-strecken.json")).read_text())
TEILE = {t["id"]: t for t in GEOMETRIE["teile"]}
BILDER = sz.SPIELE / "ueberschlag/bilder"

NEIGUNG = 9.0          # Kamera ueber der Waagrechten, Grad
PPCM = 10              # Bahnbilder
OBEN, UNTEN = 23.0, -14.0
BODEN_Z = -11.0
DICKE, TIEFE = 1.0, 12.0
ZIMMER = "lythwood_lounge"
ZIMMER_BLICK = 0.50    # Mitte des Ausschnitts im Panorama (u)
BELICHTUNG = 0.05

# Stuetzen je Bild: (Art, Mitte x, Breite). b = Buecher, k = Baukloetze, r = Klotz mit Rundholz
STUETZEN = {
    "welle": [("k", 7, 5), ("b", 29, 13), ("k", 50, 6), ("k", 71, 9), ("k", 90, 5)],
    "huegel": [("k", 7, 5), ("k", 27, 5), ("b", 50, 13), ("k", 73, 5), ("k", 90, 5)],
    "doppelhuegel": [("k", 7, 5), ("k", 34, 7), ("k", 50, 7), ("k", 66, 7), ("k", 90, 5)],
    "schanze": [("k", 7, 5), ("b", 23, 11), ("k", 38, 6), ("b", 74, 12), ("k", 91, 4)],
    "hochschanze": [("k", 7, 5), ("b", 24, 11), ("b", 39.5, 11), ("k", 71, 5), ("k", 81, 5), ("k", 91, 4)],
    "mulde": [("b", 10, 13), ("b", 50, 14), ("b", 87, 13)],
    "muldenschanze": [("b", 9, 12), ("b", 32, 13), ("k", 50, 5), ("k", 59, 5), ("k", 79, 5), ("k", 91, 4)],
    "wellblech": [("k", 7, 5), ("r", 22, 5), ("k", 36, 5), ("r", 50, 5), ("k", 64, 5), ("r", 78, 5), ("k", 91, 4)],
    "plateau": [("k", 7, 5), ("k", 22, 5), ("b", 41, 12), ("b", 60, 12), ("k", 79, 5), ("k", 91, 4)],
    "stufe": [("k", 7, 5), ("b", 27, 11), ("b", 45, 12), ("k", 75, 5), ("k", 87, 5)],
    "weitsprung": [("k", 7, 5), ("k", 24, 6), ("k", 36, 5), ("b", 71.5, 10), ("k", 90, 5)],
    "halfpipe": [("b", 8, 12), ("b", 33, 13), ("k", 55, 6), ("b", 63, 9), ("k", 84, 5), ("k", 92, 3.5)],
    "start": [("k", 6, 6), ("b", 29, 14), ("k", 52, 6)],
    "ziel": [("k", 7, 6), ("b", 30, 13), ("k", 60, 7), ("b", 92, 14), ("k", 124, 6), ("k", 151, 6)],
}
SAAT = {name: 100 + i * 7 for i, name in enumerate(STUETZEN)}
SAAT["leer"] = 5


# ---------------------------------------------------------------- Aufruf, Szene, Licht
def argumente():
    alle = ["bahn", "boden", "raum", "auto", "schatten", "vorschau", "masse", "montage"]
    p = argparse.ArgumentParser()
    p.add_argument("teile", nargs="*", default=alle)
    p.add_argument("--groesse", type=float, default=1.0)
    p.add_argument("--samples", type=int, default=96)
    p.add_argument("--nur", default="")
    return p.parse_args()


def szene(breite, hoehe, args, transparent=True):
    s = sz.neue_szene(breite, hoehe, args, transparent=transparent)
    s.view_settings.exposure = BELICHTUNG
    licht()
    return s


def licht():
    """Weiches Fensterlicht von links vorn oben. Sonne statt Flaeche: ueber die Breite gleich."""
    sz.licht(welt=0.85, flaeche=0.0)
    s = bpy.context.scene
    bpy.data.objects.remove(bpy.data.objects["Fenster"])
    sonne = bpy.data.lights.new("Sonne", "SUN")
    sonne.energy = 2.6
    sonne.angle = math.radians(28)
    sonne.color = (1.0, 0.93, 0.83)
    o = bpy.data.objects.new("Sonne", sonne)
    s.collection.objects.link(o)
    o.rotation_euler = Vector((0.55, 0.55, -0.66)).to_track_quat("-Z", "Y").to_euler()


def kamera(x0, x1, z0, z1, neigung=NEIGUNG):
    """Orthografisch von der Seite; z0..z1 sind genau die Bildraender in der Ebene y = 0."""
    k = sz.kamera_ortho(x1 - x0, ziel=((x0 + x1) / 2, 0, (z0 + z1) / 2), neigung=neigung)
    k.data.clip_end = 2000
    bpy.context.scene.render.pixel_aspect_x = 1 / math.cos(math.radians(neigung))
    return k


def rendern(name, args):
    pfad = sz.rendern(f"ue-{name}")
    return Image.open(pfad).convert("RGBA")


def klein(bild, args, breite, hoehe):
    ziel = (round(breite * args.groesse), round(hoehe * args.groesse))
    if bild.size != ziel:
        bild = bild.convert("RGBa").resize(ziel, Image.LANCZOS).convert("RGBA")
    return bild


# ---------------------------------------------------------------- Material
class Knoten:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.n, self.l = self.mat.node_tree.nodes, self.mat.node_tree.links
        self.bsdf = self.n["Principled BSDF"]

    def neu(self, art, **eigen):
        k = self.n.new(art)
        for schluessel, w in eigen.items():
            setattr(k, schluessel, w)
        return k

    def setze(self, eingang, w):
        if isinstance(w, (int, float)):
            eingang.default_value = w
        elif isinstance(w, tuple):
            eingang.default_value = (*w, 1)
        else:
            self.l.new(w, eingang)

    def mathe(self, op, a, b=0.0):
        k = self.neu("ShaderNodeMath", operation=op)
        self.setze(k.inputs[0], a)
        self.setze(k.inputs[1], b)
        return k.outputs[0]

    def misch(self, a, b, faktor, art="MIX"):
        k = self.neu("ShaderNodeMix", data_type="RGBA", blend_type=art)
        self.setze(k.inputs["A"], a)
        self.setze(k.inputs["B"], b)
        self.setze(k.inputs["Factor"], faktor)
        return k.outputs["Result"]

    def bereich(self, wert, von, bis, nach0=0.0, nach1=1.0):
        k = self.neu("ShaderNodeMapRange")
        for s, w in (("From Min", von), ("From Max", bis), ("To Min", nach0), ("To Max", nach1)):
            k.inputs[s].default_value = w
        self.l.new(wert, k.inputs["Value"])
        return k.outputs["Result"]

    def rauschen(self, skala, detail=3, streck=(1, 1, 1), saat=0):
        t = self.neu("ShaderNodeTexCoord")
        mp = self.neu("ShaderNodeMapping")
        mp.inputs["Location"].default_value = (saat * 7.3, saat * 3.1, saat * 5.7)
        mp.inputs["Scale"].default_value = streck
        k = self.neu("ShaderNodeTexNoise")
        k.inputs["Scale"].default_value = skala
        k.inputs["Detail"].default_value = detail
        self.l.new(t.outputs["Object"], mp.inputs["Vector"])
        self.l.new(mp.outputs["Vector"], k.inputs["Vector"])
        return k.outputs["Fac"]

    def bild(self, pfad, daten=False, uv=None):
        k = self.neu("ShaderNodeTexImage")
        k.image = bpy.data.images.load(str(pfad), check_existing=True)
        if daten:
            k.image.colorspace_settings.name = "Non-Color"
        if uv:
            self.l.new(uv, k.inputs["Vector"])
        return k.outputs["Color"]

    def farbe(self, farbe, hue=0.5, saettigung=1.0, wert=1.0):
        k = self.neu("ShaderNodeHueSaturation")
        k.inputs["Hue"].default_value = hue
        k.inputs["Saturation"].default_value = saettigung
        k.inputs["Value"].default_value = wert
        self.l.new(farbe, k.inputs["Color"])
        return k.outputs["Color"]

    def normale(self, pfad, staerke):
        nm = self.neu("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = staerke
        self.l.new(self.bild(pfad, True), nm.inputs["Color"])
        self.l.new(nm.outputs["Normal"], self.bsdf.inputs["Normal"])

    def kanten(self, radius):
        """0 auf der Flaeche, gegen 1 an Kanten (fuer abgewetzten Lack)."""
        b = self.neu("ShaderNodeBevel", samples=6)
        b.inputs["Radius"].default_value = radius
        g = self.neu("ShaderNodeNewGeometry")
        punkt = self.neu("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        self.l.new(b.outputs["Normal"], punkt.inputs[0])
        self.l.new(g.outputs["True Normal"], punkt.inputs[1])
        return self.bereich(punkt.outputs["Value"], 0.99, 0.90)

    def fertig(self, farbe, rauheit, lack=0.0):
        self.setze(self.bsdf.inputs["Base Color"], farbe)
        self.setze(self.bsdf.inputs["Roughness"], rauheit)
        self.bsdf.inputs["Coat Weight"].default_value = lack
        self.bsdf.inputs["Coat Roughness"].default_value = 0.2
        return self.mat


def buche(name="Buche", wert=0.86, saat=0, kachel=1.0):
    """Helles Hartholz (Ahornfurnier, warm getoent) mit den kurzen Spiegeln der Buche."""
    k = Knoten(name)
    karten = sz.polyhaven_textur("white_maple_veneer")
    uv = k.neu("ShaderNodeTexCoord").outputs["UV"]
    grund = k.misch(k.farbe(k.bild(karten["diff"], uv=uv), saettigung=1.1, wert=wert),
                    (1.0, 0.72, 0.47), 1.0, "MULTIPLY")
    spiegel = k.bereich(k.rauschen(2.4, 1, (1, 3.5, 3.5), saat), 0.62, 0.70)
    grund = k.misch(grund, (0.23, 0.11, 0.05), k.mathe("MULTIPLY", spiegel, 0.45))
    k.normale(karten["nor"], 0.7)
    return k.fertig(grund, k.bereich(k.rauschen(1.1, 3, saat=saat), 0.3, 0.7, 0.36, 0.52), 0.12)


def lackiert(name, farbe, abrieb=1.0, saat=0, radius=0.3):
    """Deckender, verblichener Lack auf Buche; an Kanten und in Kratzern scheint Holz durch."""
    k = Knoten(name)
    karten = sz.polyhaven_textur("white_maple_veneer")
    uv = k.neu("ShaderNodeTexCoord").outputs["UV"]
    holz = k.misch(k.farbe(k.bild(karten["diff"], uv=uv), wert=0.78), (1.0, 0.71, 0.46), 1.0, "MULTIPLY")
    wolkig = k.bereich(k.rauschen(0.6, 4, saat=saat), 0.3, 0.7, 0.86, 1.14)
    hs = k.neu("ShaderNodeHueSaturation")
    hs.inputs["Color"].default_value = (*farbe, 1)
    k.l.new(wolkig, hs.inputs["Value"])
    brocken = k.bereich(k.rauschen(2.2, 5, saat=saat + 1), 0.42, 0.62)
    kante = k.mathe("MULTIPLY", k.kanten(radius), brocken)
    ritze = k.bereich(k.rauschen(1.3, 1, (1, 1, 14), saat + 2), 0.71, 0.74)
    wo = k.bereich(k.rauschen(0.5, 2, saat=saat + 3), 0.5, 0.62)
    maske = k.mathe("MULTIPLY", k.mathe("ADD", kante, k.mathe("MULTIPLY", ritze, wo)), abrieb)
    maske = k.mathe("MINIMUM", maske, 1.0)
    k.normale(karten["nor"], 0.45)
    return k.fertig(k.misch(hs.outputs["Color"], holz, maske),
                    k.bereich(k.rauschen(1.7, 3, saat=saat), 0.3, 0.7, 0.3, 0.46), 0.15)


def sperrholz(name, saat=0, ziellinie=None):
    """Oberseite: Deckfurnier; Kanten: fuenf Lagen mit Leimfugen (zweite UV-Ebene)."""
    karten = sz.polyhaven_textur("plywood")
    ergebnis = []
    for seite in ("flaeche", "kante"):
        k = Knoten(f"{name}-{seite}")
        uv = k.neu("ShaderNodeUVMap", uv_map="UVMap").outputs["UV"]
        grund = k.farbe(k.bild(karten["diff"], uv=uv), saettigung=1.05, wert=1.45)
        grund = k.misch(grund, (1.0, 0.83, 0.58), 1.0, "MULTIPLY")
        rauheit = k.bereich(k.rauschen(0.9, 4, saat=saat), 0.3, 0.7, 0.34, 0.52)
        if seite == "kante":
            lage = k.neu("ShaderNodeUVMap", uv_map="Lage").outputs["UV"]
            trenn = k.neu("ShaderNodeSeparateXYZ")
            k.l.new(lage, trenn.inputs[0])
            welle = k.bereich(k.rauschen(1.8, 2, (0.6, 1, 0.2), saat), 0.3, 0.7, -0.025, 0.025)
            tief = k.mathe("ADD", trenn.outputs["Y"], welle)
            rampe = k.neu("ShaderNodeValToRGB")
            rampe.color_ramp.interpolation = "CONSTANT"
            stufen = [(0.0, (0.62, 0.42, 0.22)), (0.19, (0.10, 0.05, 0.022)), (0.24, (0.36, 0.20, 0.09)),
                      (0.40, (0.11, 0.055, 0.024)), (0.45, (0.66, 0.46, 0.25)), (0.57, (0.10, 0.05, 0.022)),
                      (0.62, (0.34, 0.19, 0.085)), (0.78, (0.11, 0.055, 0.024)), (0.83, (0.58, 0.39, 0.20))]
            e = rampe.color_ramp.elements
            e[0].position, e[0].color = stufen[0][0], (*stufen[0][1], 1)
            e[1].position, e[1].color = stufen[1][0], (*stufen[1][1], 1)
            for pos, f in stufen[2:]:
                e.new(pos).color = (*f, 1)
            k.l.new(tief, rampe.inputs["Fac"])
            poren = k.bereich(k.rauschen(5.0, 3, saat=saat + 4), 0.3, 0.7, 0.7, 1.25)
            hs = k.neu("ShaderNodeHueSaturation")
            k.l.new(rampe.outputs["Color"], hs.inputs["Color"])
            k.l.new(poren, hs.inputs["Value"])
            grund = hs.outputs["Color"]
            rauheit = 0.6
        else:
            fleck = k.bereich(k.rauschen(0.16, 5, saat=saat + 5), 0.35, 0.68, 0.84, 1.08)
            hs = k.neu("ShaderNodeHueSaturation")
            k.l.new(grund, hs.inputs["Color"])
            k.l.new(fleck, hs.inputs["Value"])
            grund = hs.outputs["Color"]
            k.normale(karten["nor"], 0.8)
        if ziellinie is not None:
            g = k.neu("ShaderNodeNewGeometry")
            p = k.neu("ShaderNodeSeparateXYZ")
            k.l.new(g.outputs["Position"], p.inputs[0])
            ab = k.mathe("ABSOLUTE", k.mathe("SUBTRACT", p.outputs["X"], ziellinie))
            maske = k.mathe("LESS_THAN", ab, 2.5)
            felder = [k.mathe("FLOOR", k.mathe("DIVIDE", k.mathe("ADD", p.outputs[a], v), w))
                      for a, v, w in (("X", 2.5 - ziellinie, 1.25), ("Y", 0.01, 1.25), ("Z", 40.02, 1.25))]
            summe = k.mathe("ADD", k.mathe("ADD", felder[0], felder[1]), felder[2])
            schwarz = k.mathe("GREATER_THAN", k.mathe("PINGPONG", summe, 1.0), 0.5)
            karo = k.misch((0.74, 0.72, 0.66), (0.018, 0.017, 0.016), schwarz)
            grund = k.misch(grund, karo, maske)
        ergebnis.append(k.fertig(grund, rauheit, 0.08))
    return ergebnis


def leinen(name, farbe, wert=1.0, kachel_saat=0):
    k = Knoten(name)
    karten = sz.polyhaven_textur("rough_linen", "1k")
    uv = k.neu("ShaderNodeTexCoord").outputs["UV"]
    grau = k.farbe(k.bild(karten["diff"], uv=uv), saettigung=0.0, wert=1.55 * wert)
    grund = k.misch(grau, farbe, 1.0, "MULTIPLY")
    alt = k.bereich(k.rauschen(0.45, 5, saat=kachel_saat), 0.35, 0.7, 0.0, 0.3)
    grund = k.misch(grund, (0.45, 0.38, 0.28), k.mathe("MULTIPLY", alt, 0.5))
    abgestossen = k.mathe("MULTIPLY", k.kanten(0.2), k.bereich(k.rauschen(1.6, 4, saat=kachel_saat), 0.45, 0.6))
    grund = k.misch(grund, (0.5, 0.42, 0.3), k.mathe("MULTIPLY", abgestossen, 0.7))
    k.normale(karten["nor"], 1.0)
    return k.fertig(grund, 0.72)


def papier(name, saat=0):
    """Buchschnitt: cremefarben mit feinen waagrechten Blattlinien."""
    k = Knoten(name)
    linien = k.bereich(k.rauschen(1.0, 2, (0.15, 0.15, 13), saat), 0.35, 0.65, 0.0, 1.0)
    grund = k.misch((0.36, 0.28, 0.17), (0.80, 0.72, 0.55), linien)
    rand = k.bereich(k.rauschen(0.3, 3, saat=saat + 1), 0.35, 0.7)
    grund = k.misch(grund, (0.5, 0.36, 0.18), k.mathe("MULTIPLY", rand, 0.25))
    return k.fertig(grund, 0.85)


def glatt(name, farbe, rauheit=0.4, metall=0.0, saat=0):
    k = Knoten(name)
    k.bsdf.inputs["Metallic"].default_value = metall
    hs = k.neu("ShaderNodeHueSaturation")
    hs.inputs["Color"].default_value = (*farbe, 1)
    k.l.new(k.bereich(k.rauschen(1.4, 4, saat=saat), 0.3, 0.7, 0.75, 1.2), hs.inputs["Value"])
    return k.fertig(hs.outputs["Color"], k.bereich(k.rauschen(2.3, 3, saat=saat + 1), 0.3, 0.7,
                                                   rauheit * 0.8, rauheit * 1.25))


# ---------------------------------------------------------------- Bahn
def unterseite(linie):
    """Punkte der Unterkante: je Stuetzpunkt DICKE senkrecht zur Bahn nach unten."""
    p = np.array(linie, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    return p + np.stack([t[:, 1], -t[:, 0]], axis=1) * DICKE


def brett(linie, mats, versatz=0.0, name="Bahn"):
    oben = np.array(linie, float)
    unten = unterseite(linie)
    weg = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(oben, axis=0), axis=1))])
    n = len(oben)
    punkte = []
    for i in range(n):
        (x, z), (a, b) = oben[i], unten[i]
        punkte += [(x, 0, z), (x, TIEFE, z), (a, 0, b), (a, TIEFE, b)]
    flaechen, uv, lage, slot = [], [], [], []

    def flaeche(ecken, u, l, m):
        flaechen.append(ecken)
        uv.append(u)
        lage.append(l)
        slot.append(m)

    for i in range(n - 1):
        o, p = 4 * i, 4 * (i + 1)
        u0, u1 = (weg[i] + versatz) / 45, (weg[i + 1] + versatz) / 45
        null = [(0, 0)] * 4
        flaeche((o, p, p + 1, o + 1), [(u0, 0), (u1, 0), (u1, TIEFE / 45), (u0, TIEFE / 45)], null, 0)
        flaeche((o + 2, o + 3, p + 3, p + 2), [(u0, 0.5), (u0, 0.8), (u1, 0.8), (u1, 0.5)], null, 0)
        kant = [(u0, 0.62), (u1, 0.62), (u1, 0.65), (u0, 0.65)]
        flaeche((o + 2, p + 2, p, o), kant, [(u0, 1), (u1, 1), (u1, 0), (u0, 0)], 1)
        flaeche((o + 1, p + 1, p + 3, o + 3), kant, [(u0, 0), (u1, 0), (u1, 1), (u0, 1)], 1)
    ende = [(0, 0.1), (TIEFE / 45, 0.1), (TIEFE / 45, 0.13), (0, 0.13)]
    flaeche((0, 1, 3, 2), ende, [(0, 0), (1, 0), (1, 1), (0, 1)], 1)
    e = 4 * (n - 1)
    flaeche((e, e + 2, e + 3, e + 1), ende, [(0, 0), (0, 1), (1, 1), (1, 0)], 1)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(punkte, [], flaechen)
    mesh.update()
    for ebene, werte in (("UVMap", uv), ("Lage", lage)):
        schicht = mesh.uv_layers.new(name=ebene)
        for f, w in zip(mesh.polygons, werte):
            for li, wert in zip(f.loop_indices, w):
                schicht.data[li].uv = wert
    for m in mats:
        mesh.materials.append(m)
    for f, m in zip(mesh.polygons, slot):
        f.material_index = m
        f.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(40))
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    b = o.modifiers.new("Fase", "BEVEL")
    b.width, b.segments, b.limit_method, b.harden_normals = 0.09, 2, "ANGLE", True
    b.angle_limit = math.radians(40)
    return o


def linien_von(name):
    if name == "leer":
        return [[(x, 0) for x in range(0, 101, 2)]]
    if name == "start":
        return [[(x, 0) for x in range(0, 61, 2)]]
    if name == "ziel":
        return [[(x, 0) for x in range(0, 161, 2)]]
    return TEILE[name]["linien"]


def bahn(name):
    """Bretter samt Fortsetzung links und rechts (ausserhalb des Bildes, fuer gleiche Schatten)."""
    random.seed(SAAT[name])
    laenge = {"start": 60, "ziel": 160}.get(name, 100)
    mats = sperrholz(f"Sperr-{name}", SAAT[name], 60.0 if name == "ziel" else None)
    linien = linien_von(name)
    for i, linie in enumerate(linien):
        pts = [list(p) for p in linie]
        if i == 0 and name != "start":
            pts[0][0] = 0.03
        if i == len(linien) - 1 and name != "ziel":
            pts[-1][0] = laenge - 0.03
        brett(pts, mats, versatz=random.uniform(0, 45) + i * 17)
    weiter = sperrholz(f"Weiter-{name}", 5)
    if name != "start":
        brett([(x, 0) for x in range(-40, 0, 4)] + [(-0.03, 0)], weiter, 7)
    if name != "ziel":
        brett([(laenge + 0.03, 0)] + [(laenge + x, 0) for x in range(4, 41, 4)], weiter, 23)
    return laenge


def tiefster(name, x0, x1):
    """Unterkante der Bahn zwischen x0 und x1: (Stuetzstellen, kleinste, groesste Hoehe)."""
    xs = np.linspace(x0, x1, 24)
    zs = np.full(len(xs), np.inf)
    for linie in linien_von(name):
        u = unterseite(linie)
        drin = (xs >= u[0, 0] - 0.4) & (xs <= u[-1, 0] + 0.4)
        zs[drin] = np.minimum(zs[drin], np.interp(xs[drin], u[:, 0], u[:, 1]))
    da = np.isfinite(zs)
    return list(zip(xs[da], zs[da])), float(zs[da].min()), float(zs[da].max())


# ---------------------------------------------------------------- Buecher und Kloetze
STOFFE = [(0.10, 0.20, 0.13), (0.34, 0.07, 0.05), (0.06, 0.11, 0.24), (0.55, 0.34, 0.07),
          (0.62, 0.55, 0.40), (0.17, 0.27, 0.34), (0.20, 0.13, 0.09), (0.45, 0.19, 0.08)]
LACKE = [(0.42, 0.065, 0.040), (0.045, 0.14, 0.33), (0.62, 0.36, 0.030), (0.07, 0.23, 0.12)]


def kiste(sx, sy, sz_, mat, ort, fase=0.2, kachel=14.0, dreh=0.0, name="Klotz"):
    o = sz.quader(name, sx, sy, sz_, mat, ort=ort, fase=fase, kachel=kachel)
    o.rotation_euler.z = math.radians(dreh)
    return o


def buch(x, z, breite, hoehe, saat, matsatz):
    """Gebundenes Buch: zwei Deckel, Ruecken und Seitenblock; mal Ruecken, mal Schnitt vorn."""
    stoff, seiten, gold, schild = matsatz
    tiefe = random.uniform(9.6, 10.8)
    y0 = random.uniform(0.7, 1.5)
    dreh = random.uniform(-2.2, 2.2)
    schnitt_vorn = random.random() < 0.3
    deckel = min(0.28, hoehe * 0.16)
    mitte = Matrix.Translation((x, y0 + tiefe / 2, z)) @ Matrix.Rotation(math.radians(dreh), 4, "Z")
    teile = []

    def stueck(sx, sy, sh, mat, lx, ly, lz, fase, kachel=9.0):
        o = sz.quader("Buch", sx, sy, sh, mat, fase=fase, kachel=kachel, segmente=3)
        o.matrix_world = mitte @ Matrix.Translation((lx, ly, lz))
        teile.append(o)

    ruecken = tiefe / 2 - 0.3 if schnitt_vorn else -tiefe / 2 + 0.3
    stueck(breite, tiefe, deckel, stoff, 0, 0, 0, 0.1)
    stueck(breite, tiefe, deckel, stoff, 0, 0, hoehe - deckel, 0.1)
    stueck(breite, 0.6, hoehe, stoff, 0, ruecken, 0, min(0.28, hoehe * 0.2))
    stueck(breite - 0.55, tiefe - 0.75, hoehe - 2 * deckel + 0.02, seiten, 0,
           -0.12 if schnitt_vorn else 0.12, deckel - 0.01, 0.12)
    if not schnitt_vorn and hoehe > 1.3:
        mit_schild = random.random() < 0.65
        vorn = -tiefe / 2 - 0.015
        for seite in (-1, 1):
            for d, dick in ((0.9, 0.16), (1.35, 0.07)):
                stueck(dick, 0.04, hoehe - 0.5, gold, seite * (breite / 2 - d), vorn, 0.25, 0.01)
        if not mit_schild:
            for dz in (0.3, hoehe - 0.42):
                stueck(breite - 3.0, 0.03, 0.08, gold, 0, vorn, dz, 0.0)
            return
        sl = breite * random.uniform(0.22, 0.48)
        sh = hoehe * random.uniform(0.5, 0.66)
        versatz = random.choice((0.0, -breite * 0.08, breite * 0.08))
        stueck(sl, 0.05, sh, schild, versatz, vorn, (hoehe - sh) / 2, 0.02)
        for dz in (0.1, sh - 0.16):
            stueck(sl - 0.3, 0.03, 0.06, gold, versatz, vorn - 0.035, (hoehe - sh) / 2 + dz, 0.0)


def buecherstapel(x, breite, z0, z1, matsaetze):
    """Stapel von z0 bis genau z1."""
    z = z0
    letzte = -1
    while z1 - z > 0.45:
        rest = z1 - z
        h = random.uniform(1.7, 3.4)
        if rest < 3.8:
            h = rest
        elif rest - h < 1.5:
            h = rest / 2
        i = random.choice([i for i in range(len(matsaetze)) if i != letzte])
        letzte = i
        b = breite + random.uniform(-1.0, 1.2) + (1.2 if z == z0 else 0)
        buch(x + random.uniform(-0.6, 0.6), z, b, h - 0.012, i, matsaetze[i])
        z += h


def klotzturm(x, breite, z0, z1, mats):
    z = z0
    letzte = None
    while z1 - z > 0.25:
        rest = z1 - z
        h = random.choice((2.5, 3.0, 4.0, 5.0))
        if rest < 4.6:
            h = rest
        elif rest - h < 1.8:
            h = rest / 2
        mat = random.choice([m for m in mats if m != letzte])
        letzte = mat
        b = breite + random.uniform(-0.2, 0.6)
        tiefe = random.uniform(7.0, 9.5)
        if breite <= 6 and h >= 4 and random.random() < 0.3:
            walze(x, z, b / 2, h - 0.01, mat)
        else:
            kiste(b, tiefe, h - 0.012, mat, (x + random.uniform(-0.25, 0.25), random.uniform(0.8, 1.6) + tiefe / 2, z),
                  fase=0.24, dreh=random.uniform(-3, 3))
        z += h


def walze(x, z, radius, hoehe, mat, liegend=False):
    n = 40
    umriss = [(math.cos(2 * math.pi * i / n) * radius, math.sin(2 * math.pi * i / n) * radius) for i in range(n)]
    o = sz.prisma("Walze", umriss, 0, hoehe, mat, fase=0.18, kachel=14)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    if liegend:
        o.rotation_euler.x = math.radians(-90)
        o.location = (x, 0.9, z)
    else:
        o.location = (x, 1.2 + radius, z)
    return o


def keil(punkte_unten, z0, breite_y, mat):
    """Passstueck zwischen ebenem Stapel und schraeger Bahn."""
    umriss = [(punkte_unten[0][0], z0), (punkte_unten[-1][0], z0)]
    umriss += [(x, max(z - 0.02, z0 + 0.03)) for x, z in reversed(punkte_unten)]
    n = len(umriss)
    y0, y1 = 1.1, 1.1 + breite_y
    punkte = [(x, y0, z) for x, z in umriss] + [(x, y1, z) for x, z in umriss]
    flaechen = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    flaechen += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = sz.objekt("Keil", punkte, flaechen, mat, kachel=14)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    for f in o.data.polygons:
        f.use_smooth = True
    b = o.modifiers.new("Fase", "BEVEL")
    b.width, b.segments, b.limit_method, b.harden_normals = 0.15, 2, "ANGLE", True
    return o


def werkstoffe(saat):
    natur = [buche(f"Buche{i}", w, saat=saat + i) for i, w in enumerate((0.88, 0.74))]
    bunt = [lackiert(f"Lack{i}", f, saat=saat + i * 5) for i, f in enumerate(LACKE)]
    gold = glatt("Gold", (0.55, 0.38, 0.12), 0.32, metall=1.0, saat=saat)
    saetze = []
    for i, farbe in enumerate(random.sample(STOFFE, 5)):
        schild = glatt(f"Schild{i}", random.choice(((0.66, 0.57, 0.39), (0.16, 0.04, 0.03), (0.03, 0.035, 0.03))),
                       0.55, saat=saat + i)
        saetze.append((leinen(f"Stoff{i}", farbe, kachel_saat=saat + i), papier(f"Papier{i}", saat + i), gold, schild))
    return natur, bunt, saetze


def stuetzen(name):
    random.seed(SAAT[name] + 1)
    natur, bunt, saetze = werkstoffe(SAAT[name])
    kloetze = natur * 2 + bunt
    for art, x, breite in STUETZEN[name]:
        unten, z_min, z_max = tiefster(name, x - breite / 2, x + breite / 2)
        oben = z_min
        schraeg = z_max - z_min > (0.5 if art != "b" else 2.2)
        if art == "r":
            r = 1.5
            klotzturm(x, breite, BODEN_Z, unten[len(unten) // 2][1] - 2 * r, kloetze)
            walze(x, unten[len(unten) // 2][1] - r - 0.01, r, 9.5, random.choice(natur), liegend=True)
            continue
        if art == "b":
            buecherstapel(x, breite, BODEN_Z, oben, saetze)
        else:
            klotzturm(x, breite, BODEN_Z, oben, kloetze)
        if schraeg and art == "k":
            keil(unten, oben, 7.5, random.choice(natur))


# ---------------------------------------------------------------- Start und Ziel
def startbrett():
    mat = lackiert("Startlack", (0.42, 0.065, 0.040), saat=61)
    kiste(1.6, TIEFE + 0.6, 4.6, mat, (2.6, TIEFE / 2, 0.0), fase=0.3)
    nagel = glatt("Nagel", (0.18, 0.15, 0.12), 0.35, metall=1.0)
    fo.nagel((2.6, -0.32, 2.3), nagel, 0.32)


def karolappen():
    """Ende des karierten Bandes, ueber die Vorderkante geschlagen."""
    hell = glatt("Karohell", (0.74, 0.72, 0.66), 0.7)
    dunkel = glatt("Karodunkel", (0.02, 0.018, 0.017), 0.7)
    for i in range(4):
        for j in range(3):
            x, z = 57.5 + i * 1.25, -0.04 - (j + 1) * 1.05
            sz.objekt("Karo", [(x, -0.07, z), (x + 1.25, -0.07, z), (x + 1.25, -0.07, z + 1.05),
                               (x, -0.07, z + 1.05)], [(0, 1, 2, 3)], dunkel if (i + j) % 2 else hell)


def zielband():
    karolappen()
    holz = buche("Stab", 0.82, saat=71)
    for x in (49.0, 71.0):
        o = walze(x, BODEN_Z, 0.55, 28.4, holz)
        o.location.y = TIEFE + 1.6
        fuss = walze(x, BODEN_Z, 1.9, 1.6, holz)
        fuss.location.y = TIEFE + 2.6
        knauf = walze(x, BODEN_Z + 28.3, 0.85, 1.1, holz)
        knauf.location.y = TIEFE + 1.6
    stoff = leinen("Band", (0.52, 0.055, 0.035), 1.1, 3)
    hell = leinen("Borte", (0.78, 0.72, 0.58), 1.1, 4)
    n = 60
    for z0, z1, mat in ((11.4, 16.0, stoff), (12.1, 12.7, hell), (14.7, 15.3, hell)):
        punkte, flaechen, uv = [], [], []
        vor = 0.0 if mat is stoff else -0.06
        for i in range(n + 1):
            t = i / n
            x = 49.3 + 21.4 * t
            durch = -0.55 * math.sin(math.pi * t)
            y = TIEFE + 0.9 + 0.35 * math.sin(t * 17) * math.sin(math.pi * t) + vor
            punkte += [(x, y, z0 + durch), (x, y, z1 + durch)]
        for i in range(n):
            flaechen.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        o = sz.objekt("Band", punkte, flaechen, mat, kachel=7)
        for f in o.data.polygons:
            f.use_smooth = True


# ---------------------------------------------------------------- Bahnbilder
NAHT = 34          # px, in denen der Bodenschatten in den der leeren Bahn uebergeht


def schatten_richten(bild, name, g):
    """Schatten etwas heller, unten auslaufend und an den Fugen bei allen Teilen gleich."""
    a = np.asarray(bild).astype(np.float32)
    alpha = a[..., 3]
    # nur Halbdurchsichtiges ist Schatten
    schatten = np.clip((235 - alpha) / 35, 0, 1)
    alpha = np.where(alpha < 6, 0, alpha) * (1 - 0.18 * schatten)
    ref_pfad = sz.WORK / "ue-bahn-leer.png"
    if name != "leer" and ref_pfad.exists():
        ref = np.asarray(Image.open(ref_pfad).convert("RGBA")).astype(np.float32)
        if ref.shape[0] == a.shape[0]:
            spalte = ref[:, ref.shape[1] // 2]
            sa = np.where(spalte[:, 3] < 6, 0, spalte[:, 3]) * (1 - 0.18 * np.clip((235 - spalte[:, 3]) / 35, 0, 1))
            n = round(NAHT * g)
            t = np.linspace(0, 1, n)
            t = (t * t * (3 - 2 * t))[None, :]
            for seite in ([slice(0, n)] if name != "start" else []) + ([slice(-n, None)] if name != "ziel" else []):
                tt = t if seite.start == 0 else t[:, ::-1]
                weg = (1 - tt) * schatten[:, seite]
                alpha[:, seite] = alpha[:, seite] * (1 - weg) + sa[:, None] * weg
                a[:, seite, :3] = a[:, seite, :3] * (1 - weg[..., None]) + spalte[:, None, :3] * weg[..., None]
    rand = round(34 * g)
    alpha[-rand:] *= np.linspace(1, 0, rand)[:, None]
    a[..., 3] = alpha
    a[alpha < 0.5] = 0
    return Image.fromarray(a.round().clip(0, 255).astype(np.uint8), "RGBA")


def bild_bahn(name, args):
    laenge = {"start": 60, "ziel": 160}.get(name, 100)
    b, h = laenge * PPCM, round((OBEN - UNTEN) * PPCM)
    szene(b, h, args)
    bahn(name)
    if name != "leer":
        stuetzen(name)
    if name == "start":
        startbrett()
    if name == "ziel":
        zielband()
    f = sz.faenger(z=BODEN_Z, kante=600.0)
    f.location.x = 80
    kamera(0, laenge, UNTEN, OBEN)
    bild = schatten_richten(rendern(f"bahn-{name}", args), name, args.groesse)
    if name != "leer":
        bild.save(sz.WORK / f"ue-teil-{name}.png")


def bild_bahnen():
    """Alle fertigen Teile in ein Bild (bahnen.avif). Fehlt eines, erst alle Teile rendern."""
    fehlt = [n for n in STUETZEN if not (sz.WORK / f"ue-teil-{n}.png").exists()]
    if fehlt:
        print(f"bahnen.avif nicht neu: noch nicht gerendert: {', '.join(fehlt)}")
        return
    teile = {n: Image.open(sz.WORK / f"ue-teil-{n}.png").convert("RGBA") for n in STUETZEN}
    blatt, _ = bildformat.sammelbild(teile)
    bildformat.speichern(blatt, "ueberschlag/bahnen")


# ---------------------------------------------------------------- Boden
BODEN_B, BODEN_OBEN, BODEN_UNTEN = 200.0, -3.0, -71.0
BODEN_NEIGUNG = 27.0


def parkett(wert=0.74, spiegel=0.1, auslauf=None):
    """auslauf = (y0, y1): dazwischen wird der Boden durchsichtig und geht ins Zimmer ueber."""
    karten = sz.polyhaven_textur("herringbone_parquet")
    mat = sz.material("Parkett", karten, hsv=(0.5, 1.2, wert), rauheit_mal=0.9, rauheit_plus=0.18,
                      normal=0.7)
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bsdf = n["Principled BSDF"]
    # flacher Blick: ohne Daempfung spiegelt der Boden alles weiss
    bsdf.inputs["Specular IOR Level"].default_value = spiegel
    if auslauf:
        lage = n.new("ShaderNodeNewGeometry")
        trenn = n.new("ShaderNodeSeparateXYZ")
        weich = n.new("ShaderNodeMapRange")
        weich.interpolation_type = "SMOOTHSTEP"
        for schluessel, w in (("From Min", auslauf[0]), ("From Max", auslauf[1]), ("To Min", 1.0), ("To Max", 0.0)):
            weich.inputs[schluessel].default_value = w
        l.new(lage.outputs["Position"], trenn.inputs[0])
        l.new(trenn.outputs["Y"], weich.inputs["Value"])
        l.new(weich.outputs["Result"], bsdf.inputs["Alpha"])
    return mat


def bodenplatte(x0, x1, mat, kachel=100.0, y1=120.0):
    y0 = -420.0
    o = sz.objekt("Boden", [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [(0, 1, 2, 3)], mat,
                  ort=(0, 0, BODEN_Z), kachel=kachel, versatz=(0, 0))
    return o


def bild_boden(args):
    b, h = round(BODEN_B * PPCM), round((BODEN_OBEN - BODEN_UNTEN) * PPCM)
    s = szene(b, h, args, transparent=False)
    s.view_settings.exposure = BELICHTUNG
    bodenplatte(-100, 300, parkett())
    # Kamera steiler als bei der Bahn, damit das Parkett als Boden lesbar bleibt.
    el = math.radians(BODEN_NEIGUNG)
    zeile_mitte = (BODEN_OBEN + BODEN_UNTEN) / 2
    y_mitte = (zeile_mitte - BODEN_Z) / math.sin(el)
    k = sz.kamera_ortho(BODEN_B, ziel=(BODEN_B / 2, y_mitte, BODEN_Z), neigung=BODEN_NEIGUNG)
    k.data.clip_end = 2000
    k.location = Vector((BODEN_B / 2, y_mitte, BODEN_Z)) + Vector((0, -math.cos(el), math.sin(el))) * 600
    bild = np.asarray(rendern("boden", args).convert("RGB"), np.float32)
    bild = weich_unten(bild, args.groesse)
    alpha = np.ones(bild.shape[:2], np.float32)
    rand = round(70 * args.groesse)
    t = np.linspace(0, 1, rand)
    alpha[:rand] = (t * t * (3 - 2 * t))[:, None]
    aus = Image.fromarray(np.dstack([bild, alpha * 255]).round().astype(np.uint8), "RGBA")
    sz.als_bild(aus, BILDER / "boden.avif", 74, 110)


def weich_wrap(rgb, radius):
    """Gauss, waagrecht umlaufend, damit das Band nahtlos bleibt."""
    rand = int(radius * 3) + 2
    breit = np.concatenate([rgb[:, -rand:], rgb, rgb[:, :rand]], axis=1)
    im = Image.fromarray(breit.round().clip(0, 255).astype(np.uint8))
    im = im.filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(im, np.float32)[:, rand:-rand]


def weich_unten(bild, g):
    """Vorn (unten) leicht unscharf: stufenlos ab der Bildmitte."""
    h = bild.shape[0]
    t = np.clip((np.arange(h) / h - 0.3) / 0.7, 0, 1)[:, None, None]
    halb, voll = weich_wrap(bild, 1.6 * g), weich_wrap(bild, 4.5 * g)
    a = np.where(t < 0.5, bild + (halb - bild) * t * 2, halb + (voll - halb) * (t * 2 - 1))
    return a


# ---------------------------------------------------------------- Zimmer
def panorama(u_mitte, breite, hoehe, bogen, horizont, radius):
    """Zylinderausschnitt aus dem Zimmer-HDRI, unscharf, lineares Licht."""
    bild = bpy.data.images.load(str(sz.hdri(ZIMMER, "4k")), check_existing=True)
    w, h = bild.size
    a = np.empty(w * h * 4, np.float32)
    bild.pixels.foreach_get(a)
    pano = a.reshape(h, w, 4)[::-1, :, :3]
    f = breite / bogen
    x, y = np.meshgrid(np.arange(breite) - breite / 2, horizont - np.arange(hoehe))
    u = (u_mitte + x / f / (2 * math.pi)) % 1 * w - 0.5
    v = (0.5 - np.arctan(y / f) / math.pi) * h - 0.5
    u0, v0 = np.floor(u).astype(int), np.clip(np.floor(v).astype(int), 0, h - 2)
    du, dv = (u - u0)[..., None], (v - np.floor(v))[..., None]
    oben = pano[v0, u0 % w] * (1 - du) + pano[v0, (u0 + 1) % w] * du
    unten = pano[v0 + 1, u0 % w] * (1 - du) + pano[v0 + 1, (u0 + 1) % w] * du
    rgb = np.minimum(oben * (1 - dv) + unten * dv, 5.0)
    return fo.unschaerfe(rgb, radius)


def bild_raum(args):
    g = args.groesse
    b, h, ueber = round(2400 * g), round(1000 * g), round(440 * g)
    sz.neue_szene(8, 8, args)
    bogen = math.radians(160) * (b + ueber) / b
    rgb = panorama(ZIMMER_BLICK, b + ueber, h, bogen, horizont=520 * g, radius=15 * g)
    # Enden ueberblenden: das Band laeuft rundum.
    t = np.linspace(0, 1, ueber)[None, :, None]
    t = t * t * (3 - 2 * t)
    band = rgb[:, :b].copy()
    band[:, :ueber] = rgb[:, b:] * (1 - t) + rgb[:, :ueber] * t
    fo.entwickeln(band, "ue-raum", 0.45)
    raum_fertig(args)


def weich_fein(a, sigma):
    """Gauss in Gleitkomma (ohne neue Stufen), waagrecht umlaufend, oben und unten fortgesetzt."""
    r = int(3 * sigma) + 1
    kern = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    kern /= kern.sum()
    for achse, art in ((1, "wrap"), (0, "edge")):
        rand = [(0, 0)] * a.ndim
        rand[achse] = (r, r)
        breit = np.pad(a, rand, mode=art)
        n = a.shape[achse]
        a = sum(w * breit.take(range(i, i + n), axis=achse) for i, w in enumerate(kern))
    return a


def raum_fertig(args):
    """raum.avif aus dem entwickelten Bild (ue-raum.png), auch ohne neu zu rendern."""
    a = np.asarray(Image.open(sz.WORK / "ue-raum.png").convert("RGB"), np.float32)
    grau = a @ np.array([0.25, 0.65, 0.10], np.float32)
    a = grau[..., None] + (a - grau[..., None]) * 0.8      # ruhigere Farben
    a = 200 + (a - 185) * 0.66                              # hell, wenig Kontrast
    a = weich_fein(a.astype(np.float32), 3.0 * args.groesse)  # vergroessert keine Kloetzchen
    # sehr feines Rauschen (ohne Farbstich) gegen Farbstufen
    a += np.random.default_rng(3).normal(0, 1.1, a.shape[:2])[..., None]
    bild = Image.fromarray(a.clip(0, 255).round().astype(np.uint8))
    sz.als_bild(bild, BILDER / "raum.avif", 90, 90)


# ---------------------------------------------------------------- Auto
AUTO_PX = 18
AUTO_KANTE = 236      # Bildkante je Drehbild, Drehpunkt in der Mitte
RAD_KANTE = 68
AUTO_BREITE = 4.6
RAD_R = 1.75


def rundum(punkte, je=8):
    """Catmull-Rom durch einen geschlossenen Umriss."""
    p = [Vector((x, z)) for x, z in punkte]
    n = len(p)
    aus = []
    for i in range(n):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
        for k in range(je):
            t = k / je
            aus.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t**3))
    return [(v.x, v.y) for v in aus]


def drehkoerper(name, profil, mat, mitte=(0, 0), n=48):
    """Gedrechseltes Teil um die Hochachse; profil = [(radius, z), ...] von unten nach oben."""
    punkte = []
    for r, z in profil:
        punkte += [(mitte[0] + r * math.cos(2 * math.pi * i / n), mitte[1] + r * math.sin(2 * math.pi * i / n), z)
                   for i in range(n)]
    flaechen = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
                for j in range(len(profil) - 1) for i in range(n)]
    flaechen.append(tuple(range(n - 1, -1, -1)))
    flaechen.append(tuple(range((len(profil) - 1) * n, len(profil) * n)))
    o = sz.objekt(name, punkte, flaechen, mat, kachel=9, versatz=(0.3, 0.2))
    for f in o.data.polygons:
        f.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(50))
    return o


def bau_auto():
    """Holzrennwagen; Ursprung mitten zwischen den Achsen, z = ueber der Achslinie."""
    blau = lackiert("Blau", (0.022, 0.12, 0.36), abrieb=1.25, saat=81, radius=0.42)
    umriss = rundum([(-5.45, -0.45), (-2.0, -0.5), (2.0, -0.5), (5.1, -0.45), (5.72, 0.35), (5.75, 1.25),
                     (5.2, 1.85), (3.6, 2.3), (1.9, 2.55), (0.0, 2.6), (-2.0, 2.65), (-2.9, 3.35),
                     (-4.3, 3.55), (-5.35, 2.95), (-5.75, 1.6), (-5.72, 0.3)], 6)
    n = len(umriss)
    y = AUTO_BREITE / 2
    punkte = [(x, -y, z) for x, z in umriss] + [(x, y, z) for x, z in umriss]
    flaechen = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    flaechen += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    koerper = sz.objekt("Koerper", punkte, flaechen, blau, kachel=13, versatz=(0.1, 0.4))
    for f in koerper.data.polygons:
        f.use_smooth = True
    koerper.data.set_sharp_from_angle(angle=math.radians(40))
    loch = drehkoerper("Loch", [(1.45, 1.55), (1.45, 4.5)], blau)
    loch.hide_render = True
    b = koerper.modifiers.new("Cockpit", "BOOLEAN")
    b.operation, b.object, b.solver = "DIFFERENCE", loch, "EXACT"
    f = koerper.modifiers.new("Fase", "BEVEL")
    f.width, f.segments, f.limit_method, f.harden_normals = 0.42, 4, "ANGLE", True
    f.angle_limit = math.radians(40)

    hell = buche("Kopfholz", 1.05, saat=83)
    weste = lackiert("Weste", (0.50, 0.075, 0.035), saat=84, radius=0.2)
    rumpf = drehkoerper("Rumpf", [(1.2, 1.7), (1.18, 2.4), (0.95, 3.1), (0.68, 3.65), (0.42, 3.85)], weste)
    hals = drehkoerper("Hals", [(0.36, 3.75), (0.36, 3.98)], hell)
    r, z = 0.9, 4.5
    kopf = drehkoerper("Kopf", [(r * math.cos(a), z + r * math.sin(a))
                                for a in np.linspace(-math.pi / 2 + 0.3, math.pi / 2 - 0.08, 16)], hell)
    ring = drehkoerper("Kragen", [(0.5, 3.7), (0.62, 3.78), (0.5, 3.88)], glatt("Kordel", (0.6, 0.5, 0.3), 0.7))

    creme = lackiert("Creme", (0.78, 0.72, 0.56), abrieb=0.6, saat=85, radius=0.1)
    schwarz = glatt("Ring", (0.02, 0.018, 0.016), 0.4)
    teile = [koerper, loch, rumpf, hals, kopf, ring]
    for radius, dicke, mat, vor in ((1.28, 0.05, schwarz, 0.0), (1.13, 0.05, creme, 0.03)):
        o = walze(0, 0, radius, dicke, mat)
        o.rotation_euler.x = math.radians(90)
        o.location = (-0.3, -y - vor, 1.15)
        teile.append(o)
    stift = glatt("Stift", (0.35, 0.3, 0.24), 0.35, metall=1.0)
    for x, hoch in ((4.45, 1.0), (-4.7, 2.1)):
        teile.append(fo.nagel((x, -y - 0.02, hoch), stift, 0.2))
    # Zierstreifen
    o = sz.quader("Streifen", 3.2, 0.03, 0.22, creme, ort=(3.0, -y - 0.005, 0.72), fase=0.01)
    teile.append(o)
    return teile


def bau_rad():
    """Holzrad mit Gummiring, Achse in y, Mitte im Ursprung."""
    holz = buche("Radholz", 0.95, saat=91)
    gummi = glatt("Gummi", (0.014, 0.013, 0.012), 0.62, saat=92)
    teile = []
    scheibe = walze(0, 0, 1.42, 1.0, holz)
    scheibe.rotation_euler.x = math.radians(90)
    scheibe.location = (0, 0.5, 0)
    teile.append(scheibe)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.46, minor_radius=0.29, major_segments=96,
                                     minor_segments=20, rotation=(math.radians(90), 0, 0))
    t = bpy.context.object
    t.data.materials.append(gummi)
    bpy.ops.object.shade_smooth()
    teile.append(t)
    nabe = walze(0, 0, 0.46, 0.34, lackiert("Nabe", (0.42, 0.065, 0.040), saat=93, radius=0.12))
    nabe.rotation_euler.x = math.radians(90)
    nabe.location = (0, -0.42, 0)
    teile.append(nabe)
    dunkel = glatt("Duebel", (0.13, 0.06, 0.028), 0.55, saat=94)
    for winkel, radius in ((math.pi / 2, 0.21), (math.pi * 1.5, 0.12)):
        d = walze(0, 0, radius, 0.05, dunkel)
        d.rotation_euler.x = math.radians(90)
        d.location = (math.cos(winkel) * 0.91, -0.5, math.sin(winkel) * 0.91)
        teile.append(d)
    return teile


def an_drehpunkt(teile, ort=(0, 0, 0)):
    halter = bpy.data.objects.new("Halter", None)
    bpy.context.scene.collection.objects.link(halter)
    halter.location = ort
    for o in teile:
        o.parent = halter
    return halter


def drehbilder(name, bauen, anzahl, kante, spalten, args, qualitaet, max_kb):
    ueber = 2
    szene(kante * ueber, kante * ueber, args)
    halter = an_drehpunkt(bauen())
    cm = kante / AUTO_PX
    kamera(-cm / 2, cm / 2, -cm / 2, cm / 2)
    k = round(kante * args.groesse)
    blatt = Image.new("RGBA", (k * spalten, k * math.ceil(anzahl / spalten)), (0, 0, 0, 0))
    for i in range(anzahl):
        halter.rotation_euler.y = -2 * math.pi * i / anzahl
        bild = klein(rendern(f"{name}-{i}", args), args, kante, kante)
        blatt.paste(bild, (i % spalten * k, i // spalten * k))
    sz.als_bild(blatt, BILDER / f"{name}.avif", qualitaet, max_kb)


def bild_auto(args):
    drehbilder("auto", bau_auto, 16, AUTO_KANTE, 4, args, 82, 110)
    drehbilder("raeder", bau_rad, 12, RAD_KANTE, 6, args, 86, 30)


def bild_schatten(args):
    w, h = 240, 48
    x, y = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, (np.arange(h) + 0.5) / h * 2 - 1)
    kern = np.clip(1 - np.sqrt((x / 0.8) ** 2 + (y / 0.55) ** 2), 0, 1) ** 0.8
    hof = np.clip(1 - np.sqrt(x * x + y * y), 0, 1) ** 1.6
    a = np.clip(kern * 120 + hof * 95, 0, 200)
    bild = Image.new("RGBA", (w, h), (24, 14, 6, 0))
    bild.putalpha(Image.fromarray(a.round().astype(np.uint8)))
    sz.als_bild(bild, BILDER / "schatten.webp", 90)


# ---------------------------------------------------------------- Vorschaubild
def bild_vorschau(args):
    s = szene(720, 540, args)
    bahn("schanze")
    stuetzen("schanze")
    bodenplatte(-600, 700, parkett(1.1, 0.3, (45.0, 170.0)), y1=171.0)
    auto = an_drehpunkt(bau_auto(), (55.0, 2.4, 17.6))
    auto.rotation_euler.y = math.radians(-9)
    cos, sin = math.cos(math.radians(9)), math.sin(math.radians(9))
    for dx in (-3.7, 3.7):
        for y in (-3.0, 3.0):
            rad = an_drehpunkt(bau_rad(), (55.0 + dx * cos, 2.4 + y, 17.6 + dx * sin))
            rad.rotation_euler.y = math.radians(40 + dx * 11)
    s.view_settings.exposure = BELICHTUNG + 0.1
    sz.kamera_persp((-8, -150, 45), (52, 4, 8), brennweite=88, blende=1.3, schaerfe=(55, 0, 17))
    vorn = rendern("vorschau", args)
    g = args.groesse
    fern = panorama(ZIMMER_BLICK - 0.03, *vorn.size, math.radians(52), horizont=60 * g, radius=11 * g)
    bild = fo.entwickeln(fern, "ue-vorschau-raum", 0.5).convert("RGBA")
    bild.alpha_composite(vorn)
    sz.als_bild(bild.convert("RGB"), BILDER / "vorschau.avif", 90, 45)


# ---------------------------------------------------------------- Masse
def masse(args):
    laengen = {n: {"start": 60, "ziel": 160}.get(n, 100) for n in STUETZEN}
    hoehe = round((OBEN - UNTEN) * PPCM)
    orte = bildformat.plaetze({n: (laenge * PPCM, hoehe) for n, laenge in laengen.items()})

    def teilbild(name):
        x, y, breite, _ = orte[name]
        return {"breite": breite, "hoehe": hoehe, "laenge": laengen[name], "x": x, "y": y}

    sz.masse_schreiben("ueberschlag", {
        "einheit": "cm, y nach oben; Bildpixel: (0|0) links oben",
        "ebenen": ["raum", "boden", "bahn", "schatten", "auto", "raeder"],
        "bahn": {"datei": "bahnen.avif", "pxJeCm": PPCM, "x0": 0, "yOben": OBEN, "yUnten": UNTEN, "bodenY": BODEN_Z,
                 "lage": "linke Bildkante = linke Kante des Teils; Zeile = (yOben - y) * pxJeCm",
                 "teile": {n: teilbild(n) for n in STUETZEN}},
        "boden": {"datei": "boden.avif", "breite": round(BODEN_B * PPCM),
                  "hoehe": round((BODEN_OBEN - BODEN_UNTEN) * PPCM), "pxJeCm": PPCM,
                  "yOben": BODEN_OBEN, "yUnten": BODEN_UNTEN, "wiederholung": "waagrecht alle 200 cm"},
        "raum": {"datei": "raum.avif", "breite": 2400, "hoehe": 1000, "horizontZeile": 520,
                 "wiederholung": "waagrecht nahtlos",
                 "empfehlung": "auf Bildschirmhoehe skalieren, mit 0.15- bis 0.3-fachem Weg verschieben"},
        "auto": {"datei": "auto.avif", "pxJeCm": AUTO_PX, "bildBreite": AUTO_KANTE, "bildHoehe": AUTO_KANTE,
                 "spalten": 4, "anzahl": 16, "drehpunkt": [AUTO_KANTE / 2, AUTO_KANTE / 2],
                 "drehpunktWelt": "Mitte zwischen den Achsen (Ride.x, Ride.y)",
                 "reihenfolge": "zeilenweise; Bild i = i * 22.5 Grad gegen den Uhrzeigersinn (Ride.angle)"},
        "raeder": {"datei": "raeder.avif", "pxJeCm": AUTO_PX, "bildBreite": RAD_KANTE, "bildHoehe": RAD_KANTE,
                   "spalten": 6, "anzahl": 12, "radius": RAD_R,
                   "drehpunkt": [RAD_KANTE / 2, RAD_KANTE / 2], "achsen": [[-3.7, 0], [3.7, 0]],
                   "reihenfolge": "zeilenweise; Bild i = i * 30 Grad gegen den Uhrzeigersinn; "
                                  "vorwaerts rollen laeuft rueckwaerts durch die Bilder"},
        "schatten": {"datei": "schatten.webp", "breite": 240, "hoehe": 48, "breiteCm": 13.0, "hoeheCm": 2.2,
                     "lage": "Mitte auf der Bahnlinie unter dem Auto, entlang der Bahn gedreht"},
    })


# ---------------------------------------------------------------- Montage zur Pruefung
def montage(args):
    m = json.loads((BILDER / "masse.json").read_text())

    def lade(name):
        return Image.open(BILDER / name).convert("RGBA")

    def skaliert(bild, b, h):
        return bild.convert("RGBa").resize((b, h), Image.LANCZOS).convert("RGBA")

    def szenenbild(breite, hoehe, s, x_links, z_linie, teile, autos, ziel):
        """s = Schirmpixel je cm, z_linie = Zeile der Bahnhoehe 0."""
        bild = Image.new("RGBA", (breite, hoehe))
        raum = lade("raum.avif")
        horizont = round(z_linie - 9 * s)
        f = max(horizont / m["raum"]["horizontZeile"], (hoehe - horizont) / (1000 - m["raum"]["horizontZeile"]))
        raum = skaliert(raum, round(2400 * f), round(1000 * f))
        for x in range(-int(raum.width * 0.3), breite, raum.width):
            bild.alpha_composite(raum, (x, 0), (0, max(0, round(m["raum"]["horizontZeile"] * f - horizont))))
        boden = lade("boden.avif")
        bb, bh = round(200 * s), round(boden.height / boden.width * 200 * s)
        boden = skaliert(boden, bb, bh)
        oben = round(z_linie - BODEN_OBEN * s)
        x = -round((x_links % 200) * s)
        while x < breite:
            bild.alpha_composite(boden, (x, oben))
            x += bb
        x = 0.0
        for name in teile:
            laenge = m["bahn"]["teile"][name]["laenge"]
            links = round((x - x_links) * s)
            rechts = round((x + laenge - x_links) * s)
            if rechts > 0 and links < breite:
                teil = m["bahn"]["teile"][name]
                ausschnitt = lade("bahnen.avif").crop(
                    (teil["x"], teil["y"], teil["x"] + teil["breite"], teil["y"] + teil["hoehe"]))
                t = skaliert(ausschnitt, rechts - links, round((OBEN - UNTEN) * s))
                bild.alpha_composite(t, (max(links, 0), round(z_linie - OBEN * s)), (max(-links, 0), 0))
            x += laenge
        auto, rad, schatten = lade("auto.avif"), lade("raeder.avif"), lade("schatten.webp")
        k = round(auto.width / 4)
        r = round(rad.width / 6)
        for ax, ay, grad, boden_y in autos:
            px, py = (ax - x_links) * s, z_linie - ay * s
            if boden_y is not None:
                sch = skaliert(schatten, round(13 * s), round(2.2 * s))
                sch = sch.rotate(grad, Image.BICUBIC, expand=True)
                bild.alpha_composite(sch, (round(px - sch.width / 2),
                                           round(z_linie - boden_y * s - sch.height / 2)))
            i = round(grad / 22.5) % 16
            teil = auto.crop((i % 4 * k, i // 4 * k, i % 4 * k + k, i // 4 * k + k))
            ks = round(k / AUTO_PX * s)
            teil = skaliert(teil, ks, ks).rotate(grad - 22.5 * round(grad / 22.5), Image.BICUBIC)
            bild.alpha_composite(teil, (round(px - ks / 2), round(py - ks / 2)))
            for j, dx in enumerate((-3.7, 3.7)):
                wx = px + dx * math.cos(math.radians(grad)) * s
                wy = py - dx * math.sin(math.radians(grad)) * s
                n = (j * 5) % 12
                w = rad.crop((n % 6 * r, n // 6 * r, n % 6 * r + r, n // 6 * r + r))
                rs = round(r / AUTO_PX * s)
                bild.alpha_composite(skaliert(w, rs, rs), (round(wx - rs / 2), round(wy - rs / 2)))
        bild.convert("RGB").save(ziel)

    def auf_bahn(name, anfang, x):
        """Auto mit beiden Raedern auf der Bahn bei Weltstelle x: (x, y, Grad, Bahnhoehe)."""
        linie = np.array(next(l for l in linien_von(name) if l[0][0] <= x - anfang <= l[-1][0]), float)
        hinten, vorn = (np.interp(x - anfang + d, linie[:, 0], linie[:, 1]) for d in (-3.5, 3.5))
        w = math.atan2(vorn - hinten, 7.0)
        boden = (hinten + vorn) / 2
        return x - 1.75 * math.sin(w), boden + 1.75 / math.cos(w), math.degrees(w), boden

    ordner = Path("/tmp/68b")
    ordner.mkdir(parents=True, exist_ok=True)
    teile = ["start", "welle", "schanze", "plateau", "halfpipe", "ziel"]
    # Start 0..60, Welle 60..160, Schanze 160..260; Luecke der Schanze 202..226
    szenenbild(780, 1520, 13.0, 182.0, 1000, teile, [auf_bahn("schanze", 160, 190), (214.5, 19.0, 33, None)],
               ordner / "montage-hoch.png")
    szenenbild(1280, 700, 10.5, 110.0, 500, teile, [auf_bahn("welle", 60, 131), (213.0, 20.0, 27, None)],
               ordner / "montage-quer.png")
    szenenbild(1280, 700, 10.5, 0.0, 500, teile, [(12, 1.75, 0, 0.0)], ordner / "montage-start.png")
    szenenbild(1280, 700, 10.5, 440.0, 500, teile, [(505, 1.75, 0, 0.0)], ordner / "montage-ziel.png")


if __name__ == "__main__":
    args = argumente()
    nur = [n for n in args.nur.split(",") if n] or ["leer", *STUETZEN]
    for teil in args.teile:
        if teil == "bahn":
            for name in nur:
                bild_bahn(name, args)
            bild_bahnen()
        else:
            {"boden": bild_boden, "raum": bild_raum, "auto": bild_auto, "schatten": bild_schatten,
             "vorschau": bild_vorschau, "masse": masse, "montage": montage}[teil](args)
