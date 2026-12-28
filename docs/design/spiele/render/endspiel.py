"""Bilder fuer "Endspiel": Brett, Figurenblatt, Vorschaubild.

Aufruf: python endspiel.py [brett quer figuren vorschau] [--groesse 0.5] [--samples 48]
"""
import math
import random

import bpy
from mathutils import Matrix, Vector
from PIL import Image

import szene as sz

NEIGUNG = 53.0
FELD = 5.79                     # cm
BRETT = 55.32
BRETT_Z = 1.73
BREITE, HOEHE = 1600, 2900
BILD_CM = 68.6                  # Bildbreite von brett.webp in cm
PX_CM = BREITE / BILD_CM
# Querformat (PC, Handy quer): derselbe Massstab, nur ein anderer Ausschnitt des Tischs
QUER = (2900, 1600)
ZELLE = (256, 328)              # Sprite-Zelle
FUSS = (84, 222)                # Fusspunkt (Feldmitte) in der Zelle
FIGUR = 1.1                     # etwas groesser als original, damit sie am Handy lesbar sind
ARTEN = ["king", "queen", "rook", "bishop", "knight", "pawn"]
LICHT = {"welt": 0.66, "flaeche": 1.5, "hoehe": 60.0, "abstand": 110.0, "groesse": 30.0}


def _einfuegen(mat, eingang, knoten_aus, knoten_ein):
    """Haengt einen Knoten in die vorhandene Verbindung zu bsdf[eingang]."""
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    alt = bsdf.inputs[eingang].links[0].from_socket
    mat.node_tree.links.new(alt, knoten_ein)
    mat.node_tree.links.new(knoten_aus, bsdf.inputs[eingang])


def brettfarben(mat):
    """Dunkle Felder heller und warm, helle Felder gedaempft; der Rand bleibt dunkel.
    So hebt sich schwarzer wie weisser Stein von beiden Feldfarben ab."""
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bw = n.new("ShaderNodeRGBToBW")
    rampe = n.new("ShaderNodeValToRGB")
    stufen = [(0.0, (0.085, 0.045, 0.022)), (0.02, (0.135, 0.075, 0.038)),
              (0.12, (0.19, 0.115, 0.062)), (0.45, (0.36, 0.27, 0.165)), (0.85, (0.56, 0.46, 0.31))]
    r = rampe.color_ramp
    while len(r.elements) < len(stufen):
        r.elements.new(0.5)
    for element, (ort, farbe) in zip(r.elements, stufen):
        element.position = ort
        element.color = (*farbe, 1)
    pos = n.new("ShaderNodeNewGeometry")
    betrag = n.new("ShaderNodeVectorMath")
    betrag.operation = "ABSOLUTE"
    trenn = n.new("ShaderNodeSeparateXYZ")
    groesst = n.new("ShaderNodeMath")
    groesst.operation = "MAXIMUM"
    rand = n.new("ShaderNodeMath")
    rand.operation = "GREATER_THAN"
    rand.inputs[1].default_value = FELD * 4 + 0.04
    l.new(pos.outputs["Position"], betrag.inputs[0])
    l.new(betrag.outputs[0], trenn.inputs[0])
    l.new(trenn.outputs["X"], groesst.inputs[0])
    l.new(trenn.outputs["Y"], groesst.inputs[1])
    l.new(groesst.outputs[0], rand.inputs[0])
    misch = n.new("ShaderNodeMix")
    misch.data_type = "RGBA"
    dunkel = n.new("ShaderNodeHueSaturation")
    dunkel.inputs["Value"].default_value = 0.9
    l.new(rand.outputs[0], misch.inputs["Factor"])
    l.new(rampe.outputs["Color"], misch.inputs["A"])
    l.new(dunkel.outputs["Color"], misch.inputs["B"])
    bsdf = next(k for k in n if k.type == "BSDF_PRINCIPLED")
    alt = bsdf.inputs["Base Color"].links[0].from_socket
    l.new(alt, bw.inputs["Color"])
    l.new(alt, dunkel.inputs["Color"])
    l.new(bw.outputs["Val"], rampe.inputs["Fac"])
    l.new(misch.outputs["Result"], bsdf.inputs["Base Color"])


def figurfarben(mat, weiss):
    n = mat.node_tree.nodes
    hs = n.new("ShaderNodeHueSaturation")
    hs.inputs["Value"].default_value = 0.92 if weiss else 0.55
    hs.inputs["Saturation"].default_value = 1.0 if weiss else 0.8
    if weiss:  # leicht elfenbeinfarben
        misch = n.new("ShaderNodeMix")
        misch.data_type = "RGBA"
        misch.blend_type = "MULTIPLY"
        misch.inputs["Factor"].default_value = 1.0
        misch.inputs["B"].default_value = (1.0, 0.94, 0.82, 1)
        mat.node_tree.links.new(hs.outputs["Color"], misch.inputs["A"])
        _einfuegen(mat, "Base Color", misch.outputs["Result"], hs.inputs["Color"])
    else:
        _einfuegen(mat, "Base Color", hs.outputs["Color"], hs.inputs["Color"])
    # polierter Stein: Glanzkanten zeichnen die Form auch auf dunklem Grund
    rau = n.new("ShaderNodeMath")
    rau.operation = "MULTIPLY"
    rau.inputs[1].default_value = 0.9 if weiss else 0.6
    _einfuegen(mat, "Roughness", rau.outputs[0], rau.inputs[0])


def schachsatz():
    """Laedt Brett und Figuren in cm, Weiss zeigt nach vorn (-y)."""
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(sz.polyhaven_modell("chess_set")))
    neu = [o for o in bpy.data.objects if o not in vorher]
    bpy.context.view_layer.update()
    wandel = Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Scale(100, 4)
    welt = {o: o.matrix_world.copy() for o in neu}
    teile = {}
    for o in neu:
        if o.type != "MESH":
            continue
        m = wandel @ welt[o]
        o.parent = None
        o.matrix_world = m
        teile[o.name] = o
    brettfarben(teile["board"].data.materials[0])
    figurfarben(teile["piece_king_white"].data.materials[0], True)
    figurfarben(teile["piece_king_black"].data.materials[0], False)
    return teile


def vorlage(teile, art, weiss):
    """Eine Figur als Vorlage, Fusspunkt im Ursprung."""
    farbe = "white" if weiss else "black"
    name = f"piece_{art}_{farbe}" + ("" if art in ("king", "queen") else "_01")
    return teile[name]


def stellen(teile, art, weiss, x, y, dreh=None):
    o = vorlage(teile, art, weiss).copy()
    bpy.context.scene.collection.objects.link(o)
    lage, rot, mass = o.matrix_world.decompose()
    mass = mass * FIGUR
    if dreh is None:
        dreh = random.uniform(-0.02, 0.02)
        if art == "knight":  # Pferdekopf leicht zur Seite, damit die Silhouette erkennbar ist
            dreh = math.radians(62 if weiss else 118)
    ecken = [rot @ (Vector(c) * mass.x) for c in o.bound_box]
    fuss = min(e.z for e in ecken)
    o.matrix_world = Matrix.LocRotScale(Vector((x, y, BRETT_Z - fuss)),
                                        Matrix.Rotation(dreh, 3, "Z").to_quaternion() @ rot, mass)
    o.hide_render = False
    return o


def mitte(spalte, reihe):
    """spalte 0..7 = a..h, reihe 0..7 = 1..8."""
    return (spalte - 3.5) * FELD, (reihe - 3.5) * FELD


def leeren(teile):
    for name, o in teile.items():
        o.hide_render = name != "board"


def bild_brett(args, breite=BREITE, hoehe=HOEHE, name="brett"):
    random.seed(3)
    sz.neue_szene(breite, hoehe, args)
    sz.licht(**LICHT)
    sz.tisch(breite=190, hoehe=190, versatz=(0.52, 0.18), wert=1.15)
    leeren(schachsatz())
    sz.kamera_ortho(breite / PX_CM, ziel=(0, 0, BRETT_Z), neigung=NEIGUNG)
    pfad = sz.rendern(f"es-{name}")
    sz.als_webp(Image.open(pfad).convert("RGB"), sz.SPIELE / f"endspiel/bilder/{name}.webp", 76, 230)


def bild_quer(args):
    bild_brett(args, *QUER, name="brett-quer")


def lage(breite, hoehe):
    """Wo die Felder in einem Brettbild liegen, in Anteilen der Bildbreite und Bildhoehe."""
    breite_cm = breite / PX_CM
    hoehe_cm = hoehe / PX_CM
    steil = math.sin(math.radians(NEIGUNG))

    def anteil(x, y):  # orthografisch, Bildmitte = Brettmitte auf der Oberflaeche
        return [0.5 + x / breite_cm, 0.5 - y * steil / hoehe_cm]

    rund = lambda werte: [round(w, 6) for w in werte]
    a8 = anteil(-4 * FELD, 4 * FELD)
    rechts = anteil(-3 * FELD, 4 * FELD)
    runter = anteil(-4 * FELD, 3 * FELD)
    return {"breite": breite, "hoehe": hoehe, "ursprung": rund(a8),
            "spalte": rund([rechts[0] - a8[0], rechts[1] - a8[1]]),
            "reihe": rund([runter[0] - a8[0], runter[1] - a8[1]])}


def masse():
    sz.masse_schreiben("endspiel", {
        "brett": {**lage(BREITE, HOEHE),
                  "hinweis": "Anteile von Bildbreite (x) und Bildhoehe (y); ursprung = linke obere "
                             "Ecke von a8, spalte = ein Feld nach h, reihe = ein Feld nach Reihe 1"},
        "quer": lage(*QUER),
        "figuren": {"datei": "figuren.webp", "zelle": list(ZELLE), "fuss": list(FUSS),
                    "spalten": ["K", "Q", "R", "B", "N", "P"], "zeilen": ["weiss", "schwarz"],
                    "massstab": FIGUR,
                    "feldbreitePx": round(FELD * PX_CM, 3),
                    "hinweis": "Zelle mit Faktor (angezeigte Feldbreite / feldbreitePx) zeichnen, "
                               "fuss liegt auf der Feldmitte; von Reihe 8 nach Reihe 1 zeichnen"},
    })


def bild_figuren(args):
    random.seed(4)
    sz.neue_szene(*ZELLE, args, transparent=True)
    sz.licht(**LICHT)
    teile = schachsatz()
    for o in teile.values():
        o.hide_render = True
    sz.faenger(z=BRETT_Z)
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = (round(v * 2 * args.groesse) for v in ZELLE)
    # Bildmitte so verschieben, dass die Feldmitte auf FUSS liegt
    dx = (ZELLE[0] / 2 - FUSS[0]) / PX_CM
    dy = (FUSS[1] - ZELLE[1] / 2) / PX_CM  # Bildhoehe ueber dem Fusspunkt
    hoch = Vector((0, math.sin(math.radians(NEIGUNG)), math.cos(math.radians(NEIGUNG))))
    ziel = Vector((dx, 0, BRETT_Z)) + hoch * dy
    kam = sz.kamera_ortho(ZELLE[0] / PX_CM, ziel=ziel, neigung=NEIGUNG)
    blatt = Image.new("RGBA", (6 * ZELLE[0], 2 * ZELLE[1]), (0, 0, 0, 0))
    for zeile, weiss in enumerate((True, False)):
        for spalte, art in enumerate(ARTEN):
            o = stellen(teile, art, weiss, 0, 0)
            pfad = sz.rendern(f"es-{art}-{zeile}")
            bild = Image.open(pfad).convert("RGBa").resize(ZELLE, Image.LANCZOS).convert("RGBA")
            blatt.paste(sz.saeubern(bild, rand=26), (spalte * ZELLE[0], zeile * ZELLE[1]))
            bpy.data.objects.remove(o)
    blatt.save(sz.WORK / "es-figuren.png")
    sz.als_webp(blatt, sz.SPIELE / "endspiel/bilder/figuren.webp", 84, 280)


PARTIE = ["..r..rk.", "pp...ppp", "..n.pn..", "...p....", "...P.B..", "..PBPN..", "P....PPP",
          "R...R.K."]
NAMEN = dict(zip("kqrbnp", ARTEN))


def bild_vorschau(args):
    random.seed(9)
    sz.neue_szene(720, 540, args)
    sz.licht(welt=0.66, flaeche=1.2, hoehe=44, abstand=110, groesse=30)
    sz.tisch(breite=260, hoehe=260, versatz=(0.52, 0.18), wert=1.15)
    teile = schachsatz()
    leeren(teile)
    for i, zeile in enumerate(PARTIE):
        for spalte, z in enumerate(zeile):
            if z != ".":
                x, y = mitte(spalte, 7 - i)
                dreh = None if z.lower() != "n" else math.radians(random.uniform(30, 60) if z.isupper() else 125)
                stellen(teile, NAMEN[z.lower()], z.isupper(), x + random.uniform(-0.25, 0.25),
                        y + random.uniform(-0.25, 0.25), dreh)
    bpy.context.scene.view_settings.exposure = 0.25
    ziel = (6, -9, 4.5)
    sz.kamera_persp((34, -92, 52), ziel, brennweite=75, blende=2.8, schaerfe=(8, -15, 6))
    pfad = sz.rendern("es-vorschau")
    sz.als_webp(Image.open(pfad).convert("RGB"), sz.SPIELE / "endspiel/bilder/vorschau.webp", 82, 45)


if __name__ == "__main__":
    args = sz.argumente(["brett", "quer", "figuren", "vorschau"])
    for teil in args.teile:
        {"brett": bild_brett, "quer": bild_quer, "figuren": bild_figuren, "vorschau": bild_vorschau}[teil](args)
    masse()
