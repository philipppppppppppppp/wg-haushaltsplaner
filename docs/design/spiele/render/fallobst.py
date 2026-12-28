"""Bilder fuer "Fallobst": Gartentisch, Gegenstaende, Schleuder, Schatten, Vorschaubild.

Aufruf: python fallobst.py [buehne sprites schleuder vorschau montage] [--groesse 0.5] [--samples 40]

Achsen: x = Spielfeld nach rechts, z = Hoehe (im Spiel y), y = Tiefe (Kamera blickt nach +y).
"""
import json
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise
from PIL import Image, ImageDraw, ImageFilter

import szene as sz

HDRI = "studio_garden"
BLICK = 0.325                 # Ausschnitt des HDRI hinter der Buehne (u im Panorama)
BILDER = sz.SPIELE / "fallobst/bilder"
NEIGUNG = 4.0                 # Kamera der Buehne ueber der Tischflaeche, Grad
BELICHTUNG = 1.0             # Gegenstaende und Tisch
HIMMEL = 1.85                 # Belichtung des unscharfen Hintergrunds

# Buehnenbild in cm: links/rechts neben dem 170er Feld, ueber und unter y=0
PPCM = 6.0
LINKS, RECHTS, OBEN, UNTEN = 45.0, 45.0, 245.0, 135.0

PX = 9.0                      # Sprites, Pixel je cm
UEBER = 1.5                   # Ueberabtastung der Sprites
PX_SCHLEUDER = 10.0


# ---------------------------------------------------------------- Licht
def _panorama():
    bild = bpy.data.images.load(str(sz.hdri(HDRI, "4k")), check_existing=True)
    w, h = bild.size
    a = np.empty(w * h * 4, np.float32)
    bild.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1, :, :3]  # Zeile 0 oben


def _float_bild(name, rgb):
    h, w = rgb.shape[:2]
    o = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
    o.pixels.foreach_set(np.dstack([rgb, np.ones((h, w))])[::-1].astype(np.float32).ravel())
    o.pack()
    return o


def welt(bild, staerke):
    """Umgebung so gedreht, dass BLICK in Kamerarichtung (+y) liegt."""
    w = bpy.data.worlds.new("Welt")
    bpy.context.scene.world = w
    nt = w.node_tree
    nt.nodes.clear()
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bild
    koord = nt.nodes.new("ShaderNodeTexCoord")
    dreh = nt.nodes.new("ShaderNodeMapping")
    dreh.inputs["Rotation"].default_value[2] = math.radians((0.5 - BLICK) * 360 - 90)
    hg = nt.nodes.new("ShaderNodeBackground")
    hg.inputs["Strength"].default_value = staerke
    aus = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(koord.outputs["Generated"], dreh.inputs["Vector"])
    nt.links.new(dreh.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], hg.inputs["Color"])
    nt.links.new(hg.outputs["Background"], aus.inputs["Surface"])


def lampe(name, richtung, staerke, groesse, farbe, abstand=150.0):
    l = bpy.data.lights.new(name, "AREA")
    l.size = groesse
    l.energy = staerke * 3.2 * abstand**2
    l.color = farbe
    o = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = Vector(richtung).normalized() * abstand
    o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()


def licht():
    """Heller Vormittag: Garten ohne die harte Sonne, weiches Hauptlicht von links oben."""
    welt(_float_bild("weich", np.minimum(_panorama(), 3.0)), 1.25)
    lampe("Sonne", (-0.65, -0.6, 0.65), 1.25, 45, (1.0, 0.94, 0.85))
    lampe("Kante", (0.8, 0.45, 0.45), 0.3, 40, (0.9, 0.95, 1.0))


def szene(breite, hoehe, args, transparent=True):
    s = sz.neue_szene(breite, hoehe, args, transparent=transparent)
    s.view_settings.exposure = BELICHTUNG
    licht()
    return s


# ---------------------------------------------------------------- Material
def holz(name, wert=1.0, saettigung=0.9, farbton=0.5, saat=0, toenung=None, flecken=0.3):
    return sz.material(name, sz.polyhaven_textur("rough_wood"), hsv=(farbton, saettigung, wert),
                       rauheit_mal=0.9, rauheit_plus=0.08, normal=1.1, flecken=flecken,
                       toenung=toenung, saat=saat)


def astloecher(mat, orte, radius):
    """Dunkle, leicht ovale Aeste an festen Objektkoordinaten (x, z) auf der Vorderseite."""
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bsdf = n["Principled BSDF"]
    grund = bsdf.inputs["Base Color"].links[0].from_socket
    for x, z in orte:
        t = n.new("ShaderNodeTexCoord")
        mp = n.new("ShaderNodeMapping")
        mp.vector_type = "TEXTURE"
        mp.inputs["Location"].default_value = (x, 0, z)
        mp.inputs["Scale"].default_value = (radius * 1.7, 100, radius)
        lang = n.new("ShaderNodeVectorMath")
        lang.operation = "LENGTH"
        rampe = n.new("ShaderNodeValToRGB")
        e = rampe.color_ramp.elements
        e[0].position, e[0].color = 0.45, (0.12, 0.08, 0.06, 1)
        e[1].position, e[1].color = 1.25, (1, 1, 1, 1)
        for pos, farbe in ((0.75, (0.5, 0.36, 0.26, 1)), (0.92, (0.28, 0.19, 0.13, 1))):
            rampe.color_ramp.elements.new(pos).color = farbe
        misch = n.new("ShaderNodeMix")
        misch.data_type = "RGBA"
        misch.blend_type = "MULTIPLY"
        misch.inputs["Factor"].default_value = 1.0
        l.new(t.outputs["Object"], mp.inputs["Vector"])
        l.new(mp.outputs["Vector"], lang.inputs[0])
        l.new(lang.outputs["Value"], rampe.inputs["Fac"])
        l.new(grund, misch.inputs["A"])
        l.new(rampe.outputs["Color"], misch.inputs["B"])
        grund = misch.outputs["Result"]
    l.new(grund, bsdf.inputs["Base Color"])
    return mat


def nagel(ort, mat, r=0.28):
    punkte = [(math.cos(a) * r, 0, math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, 11)[:-1]]
    punkte.append((0, -0.14, 0))
    flaechen = [(i, (i + 1) % 10, 10) for i in range(10)]
    return sz.objekt("Nagel", punkte, flaechen, mat, ort=ort)


def rost():
    return sz.material("Nagelrost", farbe=(0.055, 0.032, 0.022), rauheit=0.55, metall=0.7, flecken=0.5)


# ---------------------------------------------------------------- selbst modellierte Gegenstaende
def bau_kiste():
    """Obstkistchen aus Latten, 26 x 14 x 16."""
    eisen = rost()
    pfosten = holz("Eckholz", 0.8, 1.1, 0.49, saat=2)
    latten = [holz(f"Latte{i}", w, 1.15, 0.485, saat=i + 3) for i, w in enumerate((1.45, 1.2, 1.32))]
    for x in (-11.7, 11.7):
        for y in (-6.0, 6.0):
            sz.quader("Ecke", 2.0, 2.0, 13.8, pfosten, ort=(x, y, 0.05), fase=0.2, kachel=16,
                      drehung=math.pi / 2)
    for i, z in enumerate((0.0, 5.0, 10.0)):
        for y in (-7.5, 7.5):
            o = sz.quader("Latte", 26.0, 0.9, 4.0 - 0.1 * i, latten[i], ort=(0, y, z), fase=0.16,
                          kachel=30, drehung=math.pi / 2)
            o.rotation_euler.y = math.radians((-0.35, 0.3, -0.2)[i])
        for x in (-13.0, 13.0):
            sz.quader("Seite", 0.9, 14.0, 4.0, latten[(i + 1) % 3], ort=(x, 0, z), fase=0.14,
                      kachel=26)
        for x in (-11.7, 11.7):
            nagel((x + random.uniform(-0.2, 0.2), -7.98, z + 2.0 + random.uniform(-0.5, 0.5)), eisen)
    sz.quader("Boden", 24.0, 13.0, 0.8, pfosten, ort=(0, 0, 0.1), kachel=30)


def bau_brett():
    mat = holz("Brettholz", 1.45, 0.75, saat=11, flecken=0.25)
    astloecher(mat, ((-12.5, 1.45), (8.0, 1.7), (17.5, 0.9)), 0.75)
    sz.quader("Brett", 46.0, 9.0, 3.0, mat, fase=0.28, kachel=34, versatz=(0.2, 0.35),
              drehung=math.pi / 2)
    eisen = rost()
    for x in (-21.3, 21.3):
        nagel((x, -4.52, 1.5), eisen, 0.34)


def bau_pfosten():
    mat = holz("Kantholz", 1.15, 1.2, 0.485, saat=17)
    astloecher(mat, ((0.6, 14.5),), 0.8)
    sz.quader("Pfosten", 5.0, 5.0, 22.0, mat, fase=0.35, kachel=24, versatz=(0.55, 0.1))


def bau_leder():
    """Lederlasche der Schleuder, leicht gewoelbt, mit zwei Loechern fuer die Gummis."""
    mat = sz.material("Leder", sz.polyhaven_textur("brown_leather"), hsv=(0.5, 0.95, 1.25),
                      rauheit_mal=0.85, rauheit_plus=0.05, normal=1.4, flecken=0.45)
    umriss = []
    for i in range(48):
        a = 2 * math.pi * i / 48
        c, s = math.cos(a), math.sin(a)
        umriss.append((3.0 * math.copysign(abs(c) ** 0.7, c), 2.1 * math.copysign(abs(s) ** 0.75, s)))
    o = sz.prisma("Leder", umriss, 0, 0.45, mat, fase=0.15, kachel=9)
    o.data.transform(Matrix.Rotation(math.radians(90), 4, "X"))
    for v in o.data.vertices:
        v.co.y += 0.11 * v.co.x**2
    loch = sz.material("Loch", farbe=(0.02, 0.012, 0.008), rauheit=0.8)
    for x in (-2.1, 2.1):
        nagel((x, 0.11 * x * x - 0.47, 0), loch, 0.38)


# ---------------------------------------------------------------- geladene Modelle
def lade(asset):
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(sz.polyhaven_modell(asset, "2k")))
    return [o for o in bpy.data.objects if o not in vorher]


# Name: (Quelle, Breite, Hoehe, Drehung um die Hochachse in Grad, Form)
DINGE = {
    "zwerg": ("garden_gnome", None, 24.0, -24, "rechteck"),
    "kiste": (bau_kiste, 26.0, 14.0, 9, "rechteck"),
    "karton": ("cardboard_box_01", 20.0, 17.0, 12, "rechteck"),
    "dose": ("can_rusted", 10.0, 13.0, 0, "rechteck"),
    "dose2": ("cleaner_tin_01", 10.0, 14.0, 0, "rechteck"),
    "brett": (bau_brett, 46.0, 3.0, 0, "rechteck"),
    "pfosten": (bau_pfosten, 5.0, 22.0, 7, "rechteck"),
    "apfel": ("food_apple_01", 8.4, 8.4, 0, "kreis"),
    "limette": ("food_lime_01", 6.4, 6.4, 0, "kreis"),
    "zitrone": ("lemon", 7.8, 6.8, 0, "kreis"),
    "leder": (bau_leder, 6.0, 4.2, 0, "schmuck"),
}


def ding(name):
    """Baut den Gegenstand, passt ihn auf sein Mass an und legt die Mitte in den Ursprung.

    Gibt (Objekte, Breite, Hoehe) zurueck.
    """
    quelle, breite, hoehe, gier, _ = DINGE[name]
    vorher = set(bpy.data.objects)
    random.seed(len(name) * 31)
    if callable(quelle):
        quelle()
    else:
        lade(quelle)
    bpy.context.view_layer.update()
    neu = [o for o in bpy.data.objects if o not in vorher]
    netze = [o for o in neu if o.type == "MESH"]
    welten = [(o, o.matrix_world.copy()) for o in netze]
    for o, m in welten:
        if o.data.users > 1:
            o.data = o.data.copy()
        o.parent = None
        o.data.transform(m)
        o.rotation_mode = "XYZ"
        o.matrix_world = Matrix.Identity(4)
    for o in neu:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    if name == "zitrone":  # liegend, Spitzen links und rechts
        for o in netze:
            o.data.transform(Matrix.Rotation(math.radians(90), 4, "Y"))
    for o in netze:
        o.data.transform(Matrix.Rotation(math.radians(gier), 4, "Z"))
    mn, mx = grenzen(netze)
    fz = hoehe / (mx.z - mn.z)
    fx = breite / (mx.x - mn.x) if breite else fz
    mitte = (mn + mx) / 2
    skala = Matrix.Diagonal((fx, math.sqrt(fx * fz), fz, 1))
    for o in netze:
        o.data.transform(skala @ Matrix.Translation(-mitte))
    return netze, round((mx.x - mn.x) * fx, 2), round(hoehe, 2)


def grenzen(netze):
    n = [np.array([v.co for v in o.data.vertices]) for o in netze]
    alle = np.vstack(n)
    return Vector(alle.min(axis=0)), Vector(alle.max(axis=0))


# ---------------------------------------------------------------- Sprites
def bild_sprites(args):
    rahmen, daten = [], {}
    for name in DINGE:
        s = szene(64, 64, args)
        netze, b, h = ding(name)
        punkte = np.vstack([np.array([v.co for v in o.data.vertices]) for o in netze])
        kante = 2 * float(np.sqrt(punkte[:, 0] ** 2 + punkte[:, 2] ** 2).max()) + 0.8
        px = math.ceil(kante * PX / 2) * 2
        s.render.resolution_x = s.render.resolution_y = round(px * UEBER * args.groesse)
        sz.kamera_ortho(px / PX, neigung=0.0)
        daten[name] = {"breite": b, "hoehe": h, "form": DINGE[name][4], "bilder": []}
        for i in range(1 if name == "leder" else 8):
            for o in netze:
                o.rotation_euler = (0, math.radians(-45 * i), 0)  # gegen den Uhrzeigersinn
            pfad = sz.rendern(f"fo-{name}-{i}")
            bild = Image.open(pfad).convert("RGBa").resize((px, px), Image.LANCZOS).convert("RGBA")
            bild = sz.saeubern(bild, rand=0)
            x0, y0, x1, y1 = bild.getchannel("A").getbbox()
            x0, y0, x1, y1 = max(x0 - 1, 0), max(y0 - 1, 0), min(x1 + 1, px), min(y1 + 1, px)
            rahmen.append((name, i, bild.crop((x0, y0, x1, y1)), px / 2 - x0, px / 2 - y0))
    blatt = packen(rahmen, daten)
    blatt.save(sz.WORK / "fo-gegenstaende.png")
    sz.als_webp(blatt, BILDER / "gegenstaende.webp", 88, 450)
    (sz.WORK / "fo-sprites.json").write_text(json.dumps(daten))


def packen(rahmen, daten, breite=2048, luft=2):
    """Regalweise nach Hoehe; traegt Lage und Mittelpunkt je Bild in daten ein."""
    x = y = zeile = 0
    lagen = []
    for eintrag in sorted(rahmen, key=lambda r: -r[2].height):
        w, h = eintrag[2].size
        if x + w > breite:
            x, y, zeile = 0, y + zeile + luft, 0
        lagen.append((x, y, eintrag))
        x, zeile = x + w + luft, max(zeile, h)
    blatt = Image.new("RGBA", (breite, y + zeile), (0, 0, 0, 0))
    for x, y, (name, i, bild, mx, my) in lagen:
        blatt.paste(bild, (x, y))
        daten[name]["bilder"].append({"i": i, "x": x, "y": y, "w": bild.width, "h": bild.height,
                                      "mx": mx, "my": my})
    for d in daten.values():
        d["bilder"] = [{k: v for k, v in b.items() if k != "i"}
                       for b in sorted(d["bilder"], key=lambda b: b["i"])]
    return blatt


# ---------------------------------------------------------------- Schleuder
def ast(name, stuetzen, radien, mat, schnitt=None, saat=0, ecken=24):
    """Knorriger Ast entlang von Stuetzpunkten (Catmull-Rom), mit Rinden-Abwicklung."""
    p = [Vector(v) for v in stuetzen]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    r = [radien[0], *radien, radien[-1]]
    weg, dicke = [], []
    for i in range(1, len(p) - 2):
        for k in range(10):
            t = k / 10
            a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
            weg.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t**3))
            dicke.append(r[i] + (r[i + 1] - r[i]) * t)
    weg.append(p[-2])
    dicke.append(r[-2])
    punkte, uv, lauf = [], [], 0.0
    quer = Vector((1, 0, 0))
    for i, ort in enumerate(weg):
        richtung = (weg[min(i + 1, len(weg) - 1)] - weg[max(i - 1, 0)]).normalized()
        quer = (quer - richtung * quer.dot(richtung)).normalized()
        hoch = richtung.cross(quer)
        lauf += (ort - weg[max(i - 1, 0)]).length
        for k in range(ecken + 1):
            a = 2 * math.pi * (k % ecken) / ecken
            n = quer * math.cos(a) + hoch * math.sin(a)
            beule = 1 + 0.22 * noise.noise((ort + n * 1.3) * 0.75 + Vector((saat, 0, 0)))
            beule += 0.07 * noise.noise((ort + n) * 3.0)
            punkte.append(ort + n * dicke[i] * beule)
            uv.append((k / ecken, lauf / 11.0))
    n = ecken + 1
    flaechen = [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k)
                for i in range(len(weg) - 1) for k in range(ecken)]
    o = sz.objekt(name, punkte, flaechen, mat)
    ebene = o.data.uv_layers[0]
    for f in o.data.polygons:
        f.use_smooth = True
        for li in f.loop_indices:
            ebene.data[li].uv = uv[o.data.loops[li].vertex_index]
    kappen = []
    for start, idx in ((True, 0), (False, len(weg) - 1)):
        ring = [punkte[idx * n + k] for k in range(ecken)]
        mitte = sum(ring, Vector()) / ecken
        ordnung = range(ecken - 1, -1, -1) if start else range(ecken)
        kappen.append(sz.objekt(name + "Kappe", [ring[k] for k in ordnung], [tuple(range(ecken))],
                                schnitt or mat, kachel=7.0))
        kappen[-1]["mitte"] = tuple(mitte)
    return [o, *kappen]


def wickel(name, mitte, achse, radius, hoehe, dicke, mat, windungen):
    """Schnur- oder Lederwicklung als Spirale um einen Ast."""
    achse = Vector(achse).normalized()
    a = achse.orthogonal().normalized()
    b = achse.cross(a)
    schritte = int(windungen * 20)
    weg = []
    for i in range(schritte + 1):
        t = i / schritte
        w = t * windungen * 2 * math.pi
        weg.append(Vector(mitte) + achse * (t - 0.5) * hoehe + (a * math.cos(w) + b * math.sin(w)) * radius)
    return ast(name, weg[::3], [dicke] * len(weg[::3]), mat, saat=9, ecken=8)


def bau_schleuder():
    """Astgabel, 30 cm. Rueckgabe: (hinterer Arm, Rest, Befestigungen (x, z))."""
    rinde = sz.material("Rinde", sz.polyhaven_textur("bark_brown_02"), hsv=(0.485, 0.7, 1.35),
                        rauheit_mal=0.95, rauheit_plus=0.05, normal=1.8)
    schnitt = holz("Schnittholz", 2.1, 1.5, 0.47, saat=21)
    schnur = sz.material("Schnur", farbe=(0.42, 0.3, 0.15), rauheit=0.85, flecken=0.5)
    leder = sz.material("Griffleder", sz.polyhaven_textur("brown_leather"), hsv=(0.5, 0.95, 1.1),
                        rauheit_mal=0.85, normal=1.5, flecken=0.4)
    stamm = ast("Stamm", [(0.2, 0, -0.1), (-0.2, 0, 6), (0.25, 0, 12), (0, 0, 17)],
                [2.15, 1.85, 1.9, 2.1], rinde, schnitt, saat=1)
    vorn = ast("Vorn", [(0, 0, 15), (-2.4, -1.0, 19), (-4.3, -2.0, 24), (-4.4, -2.1, 29.6)],
               [1.85, 1.5, 1.28, 1.15], rinde, schnitt, saat=2)
    hinten = ast("Hinten", [(0, 0, 15), (2.3, 1.2, 19.2), (3.8, 2.2, 23.5), (4.7, 2.5, 29.4)],
                 [1.75, 1.42, 1.22, 1.08], rinde, schnitt, saat=5)
    vorn += wickel("SchnurV", (-4.38, -2.08, 27.6), (0, 0, 1), 1.34, 1.9, 0.22, schnur, 6)
    hinten += wickel("SchnurH", (4.55, 2.45, 27.5), (0.14, 0.04, 1), 1.27, 1.9, 0.22, schnur, 6)
    stamm += wickel("Griff", (0.0, 0, 7.6), (0.03, 0, 1), 1.83, 6.0, 0.36, leder, 9)
    return hinten, stamm + vorn, {"hinten": (4.55, 27.6), "vorn": (-4.38, 27.6)}


def bild_schleuder(args):
    breite, hoehe, fuss = 16.0, 32.0, 0.8  # Bild in cm, Fusspunkt ueber der Unterkante
    s = szene(round(breite * PX_SCHLEUDER * UEBER), round(hoehe * PX_SCHLEUDER * UEBER), args)
    hinten, vorn, _ = bau_schleuder()
    k = sz.kamera_ortho(breite, ziel=(0, 0, hoehe / 2 - fuss), neigung=0.0)
    k.data.sensor_fit, k.data.ortho_scale = "VERTICAL", hoehe
    masse = (round(breite * PX_SCHLEUDER), round(hoehe * PX_SCHLEUDER))
    for name, sichtbar in (("hinten", hinten), ("vorn", vorn)):
        for o in hinten + vorn:
            o.visible_camera = o in sichtbar
        pfad = sz.rendern(f"fo-schleuder-{name}")
        ziel = tuple(round(v * args.groesse) for v in masse)
        bild = Image.open(pfad).convert("RGBa").resize(ziel, Image.LANCZOS).convert("RGBA")
        sz.als_webp(sz.saeubern(bild, rand=0), BILDER / f"schleuder-{name}.webp", 88, 30)
    del s


def schatten():
    w, h = 200, 40
    x, y = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, (np.arange(h) + 0.5) / h * 2 - 1)
    d = np.sqrt(x * x + y * y)
    a = np.clip(1 - d, 0, 1) ** 1.3 * 200
    bild = Image.new("RGBA", (w, h), (12, 10, 6, 0))
    bild.putalpha(Image.fromarray(a.round().astype(np.uint8)))
    sz.als_webp(bild, BILDER / "schatten.webp", 90)


# ---------------------------------------------------------------- Buehne
def gartentisch(links=-24.0, rechts=194.0):
    """Verwitterter Tisch; Oberseite bei z=0, Tiefe 52 cm."""
    bretter = [holz(f"Tischbrett{i}", w, 1.05, 0.485, saat=30 + i, flecken=0.4, toenung=(1.0, 0.9, 0.76))
               for i, w in enumerate((2.6, 2.2, 2.9, 2.4))]
    astloecher(bretter[0], ((33.0, -1.8), (121.0, -1.4)), 0.8)
    for i in range(4):
        y = -26 + 6.45 + i * 13.05
        sz.quader("Brett", rechts - links - i % 2 * 1.4, 12.7, 3.6, bretter[i],
                  ort=((links + rechts) / 2 + (i % 2) * 0.3, y, -3.6 - (i % 3) * 0.04), fase=0.45,
                  kachel=70, versatz=(0.17 * i, 0.29 * i), drehung=math.pi / 2)
    zarge = holz("Zarge", 1.3, 1.05, 0.485, saat=40)
    bein = holz("Bein", 1.5, 1.05, 0.485, saat=41)
    eisen = rost()
    for y in (-21.0, 21.0):
        sz.quader("Zarge", 160, 2.6, 8.0, zarge, ort=(85, y, -11.6), fase=0.3, kachel=60,
                  drehung=math.pi / 2)
    for x in (9.0, 161.0):
        for y in (-21.5, 19.0):
            sz.quader("Bein", 6.4, 6.4, 76.4, bein, ort=(x, y, -80), fase=0.6, kachel=45)
        sz.quader("Querholz", 3.0, 40.0, 4.0, zarge, ort=(x, 0, -52), fase=0.3, kachel=40)
        nagel((x, -24.75, -7.5), eisen, 0.6)
    for x in np.arange(links + 6, rechts, 33.0):
        nagel((float(x) + random.uniform(-1, 1), -26.05, -1.8 + random.uniform(-0.4, 0.4)), eisen, 0.42)


def unschaerfe(rgb, radius):
    """Weiche Kreisblende im linearen Licht (Faltung per FFT)."""
    r = math.ceil(radius) + 1
    y, x = np.mgrid[-r : r + 1, -r : r + 1]
    kern = np.clip((radius - np.sqrt(x * x + y * y)) / 3 + 0.5, 0, 1)
    kern /= kern.sum()
    gross = np.pad(rgb, ((r, r), (r, r), (0, 0)), mode="edge")
    form = [n + 2 * r for n in gross.shape[:2]]
    fk = np.fft.rfft2(kern, form)
    aus = np.empty_like(rgb)
    for k in range(3):
        v = np.fft.irfft2(np.fft.rfft2(gross[..., k], form) * fk, form)
        aus[..., k] = v[2 * r : 2 * r + rgb.shape[0], 2 * r : 2 * r + rgb.shape[1]]
    return np.clip(aus, 0, None)


def hintergrund(w, h, horizont_px, radius):
    """Lochkamera ins Panorama, Senkrechte bleiben senkrecht, danach unscharf."""
    pano = _panorama()
    ph, pw = pano.shape[:2]
    f = h / 2 / math.tan(math.radians(36))
    x, y = np.meshgrid(np.arange(w) - w / 2, horizont_px - np.arange(h))
    u = (BLICK + np.arctan(x / f) / (2 * math.pi)) % 1 * pw - 0.5
    v = (0.5 - np.arctan(y / np.hypot(x, f)) / math.pi) * ph - 0.5
    u0, v0 = np.floor(u).astype(int), np.clip(np.floor(v).astype(int), 0, ph - 2)
    du, dv = (u - u0)[..., None], (v - np.floor(v))[..., None]
    oben = pano[v0, u0 % pw] * (1 - du) + pano[v0, (u0 + 1) % pw] * du
    unten = pano[v0 + 1, u0 % pw] * (1 - du) + pano[v0 + 1, (u0 + 1) % pw] * du
    rgb = np.minimum(oben * (1 - dv) + unten * dv, 6.0)
    return unschaerfe(rgb, radius)


def entwickeln(rgb, name, belichtung):
    """Lineares Licht mit derselben AgX-Wandlung wie die Renderbilder."""
    s = bpy.context.scene
    s.view_settings.exposure = belichtung
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGB"
    pfad = sz.WORK / f"{name}.png"
    _float_bild(name, rgb).save_render(str(pfad))
    return Image.open(pfad).convert("RGB")


def bild_buehne(args):
    random.seed(12)
    w = round((LINKS + 170 + RECHTS) * PPCM)
    h = round((OBEN + UNTEN) * PPCM)
    s = szene(w, h, args)
    gartentisch()
    c = math.cos(math.radians(NEIGUNG))
    k = sz.kamera_ortho(LINKS + 170 + RECHTS, ziel=(85 + (RECHTS - LINKS) / 2, 0, (OBEN - UNTEN) / 2 / c),
                        neigung=NEIGUNG)
    k.data.ortho_scale = LINKS + 170 + RECHTS
    pfad = sz.rendern("fo-tisch")
    vorn = sz.saeubern(Image.open(pfad), rand=0)
    g = args.groesse
    fern = hintergrund(*vorn.size, horizont_px=(OBEN - 42) * PPCM * g, radius=17 * g)
    bild = entwickeln(fern, "fo-garten", HIMMEL).convert("RGBA")
    # weicher Schatten des Tisches im Gras unter den Beinen
    boden = Image.new("L", bild.size, 0)
    zeichnen = ImageDraw.Draw(boden)
    f = PPCM * g
    for x in (9, 161):
        mx, my = (x + LINKS) * f, (OBEN + 80.5) * f
        zeichnen.ellipse((mx - 13 * f, my - 3.5 * f, mx + 18 * f, my + 3.5 * f), fill=255)
    zeichnen.ellipse(((LINKS - 10) * f, (OBEN + 72) * f, (LINKS + 190) * f, (OBEN + 92) * f), fill=75)
    boden = boden.filter(ImageFilter.GaussianBlur(2.0 * f))
    bild.paste((14, 18, 8, 255), (0, 0), boden)
    kontakt = Image.new("L", bild.size, 0)
    zeichnen = ImageDraw.Draw(kontakt)
    for x in (9, 161):
        mx, my = (x + LINKS) * f, (OBEN + 81.6) * f
        zeichnen.ellipse((mx - 8 * f, my - 2.2 * f, mx + 12 * f, my + 2.2 * f), fill=205)
    bild.paste((10, 12, 5, 255), (0, 0), kontakt.filter(ImageFilter.GaussianBlur(1.6 * f)))
    bild.alpha_composite(vorn)
    sz.als_webp(bild.convert("RGB"), BILDER / "buehne.webp", 92, 258)
    del s


# ---------------------------------------------------------------- Masse
def masse_json():
    sprites = json.loads((sz.WORK / "fo-sprites.json").read_text())
    leder = sprites.pop("leder")
    gesamt = LINKS + 170 + RECHTS
    for name, d in sprites.items():
        if d["form"] == "kreis":
            d["radius"] = round((d["breite"] + d["hoehe"]) / 4, 2)
    fx, fz = 8.0, 0.8
    punkt = lambda x, z: {"cm": [x, z], "px": [round((x + fx) * PX_SCHLEUDER), round((32 - fz - z) * PX_SCHLEUDER)]}
    sz.masse_schreiben("fallobst", {
        "buehne": {"datei": "buehne.webp", "breite": round(gesamt * PPCM),
                   "hoehe": round((OBEN + UNTEN) * PPCM), "pxJeCm": PPCM,
                   "x0": round(LINKS / gesamt, 6), "x170": round((LINKS + 170) / gesamt, 6),
                   "y0": round(OBEN / (OBEN + UNTEN), 6)},
        "gegenstaende": {"datei": "gegenstaende.webp", "pxJeCm": PX,
                         "drehung": "Bild i ist um i*45 Grad gegen den Uhrzeigersinn gedreht",
                         "mittelpunkt": "mx/my: Drehmitte in Pixeln ab linker oberer Ecke des Ausschnitts x,y,w,h",
                         "teile": sprites},
        "leder": {"datei": "gegenstaende.webp", "pxJeCm": PX, "breite": leder["breite"],
                  "hoehe": leder["hoehe"], **leder["bilder"][0]},
        "schleuder": {"hinten": "schleuder-hinten.webp", "vorn": "schleuder-vorn.webp",
                      "pxJeCm": PX_SCHLEUDER, "breite": 160, "hoehe": 320, "x": 22,
                      "fuss": punkt(0, 0), "befestigungHinten": punkt(4.55, 27.6),
                      "befestigungVorn": punkt(-4.38, 27.6), "ruhepunkt": punkt(0.1, 26.0),
                      "cmUrsprung": "x ab Schleudermitte nach rechts, y ab Tisch nach oben"},
        "schatten": {"datei": "schatten.webp", "breite": 200, "hoehe": 40},
    })


# ---------------------------------------------------------------- Montage zur Pruefung
def _cover(m, w, h, s, y0):
    """Buehnenbild wie im Spiel: s = Schirmpixel je cm, y0 = Zeile der Tischoberseite."""
    b = m["buehne"]
    bild = Image.open(BILDER / b["datei"]).convert("RGB")
    f = s / (b["pxJeCm"] * bild.width / b["breite"])
    bild = bild.resize((round(bild.width * f), round(bild.height * f)), Image.LANCZOS)
    links = w / 2 - 85 * s
    ecke = (round(links - b["x0"] * bild.width), round(y0 - b["y0"] * bild.height))
    assert ecke[0] <= 0 and ecke[1] <= 0 and ecke[0] + bild.width >= w and ecke[1] + bild.height >= h, ecke
    leinwand = Image.new("RGBA", (w, h))
    leinwand.paste(bild, ecke)
    return leinwand, links


def montage():
    m = json.loads((BILDER / "masse.json").read_text())
    blatt = Image.open(BILDER / "gegenstaende.webp").convert("RGBA")
    schatt = Image.open(BILDER / "schatten.webp").convert("RGBA")
    # (Teil, x, y der Mitte in cm, Drehung in Grad)
    aufbau = [("kiste", 98, 7, 0), ("kiste", 126, 7, 0), ("dose", 92, 20.5, 0), ("dose2", 105, 21, 0),
              ("dose", 130, 20.5, 0), ("brett", 111, 29.5, 0), ("zwerg", 98, 43, 0),
              ("zwerg", 124, 43, 0), ("zwerg", 146, 12, 0), ("karton", 67, 12.4, 30),
              ("pfosten", 160, 11, 0), ("limette", 47, 3.2, 0), ("zitrone", 55, 40, 135),
              ("apfel", 22.1, 26, 0)]
    for name, w, h, s, y0 in (("hoch", 780, 1688, 780 / 170, 1097),
                              ("quer", 1280, 740, 0.85 * 740 / 110, 660)):
        bild, links = _cover(m, w, h, s, y0)

        def lege(teil, x, y):
            gross = (max(1, round(teil.width * x)), max(1, round(teil.height * y)))
            return teil.resize(gross, Image.LANCZOS)

        def schleuder(seite):
            t = lege(Image.open(BILDER / f"schleuder-{seite}.webp").convert("RGBA"),
                     s / PX_SCHLEUDER, s / PX_SCHLEUDER)
            voll = m["schleuder"]["breite"]
            if t.width != round(voll * s / PX_SCHLEUDER):  # Probelauf mit --groesse
                t = lege(t, round(voll * s / PX_SCHLEUDER) / t.width, round(voll * s / PX_SCHLEUDER) / t.width)
            fx, fy = m["schleuder"]["fuss"]["px"]
            bild.alpha_composite(t, (round(links + 22 * s - fx * s / PX_SCHLEUDER),
                                     round(y0 - fy * s / PX_SCHLEUDER)))

        for x, breit in ((98, 30), (126, 30), (146, 13), (160, 8), (67, 24), (47, 8), (22, 9)):
            t = lege(schatt, breit * s / 200, breit * s / 200 * 0.7)
            bild.alpha_composite(t, (round(links + x * s - t.width / 2), round(y0 - t.height / 2)))
        schleuder("hinten")
        for teil, x, y, grad in aufbau:
            d = m["gegenstaende"]["teile"][teil]
            i = round(grad / 45) % 8
            r = d["bilder"][i]
            f = s / PX
            t = blatt.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
            voll = Image.new("RGBA", (1000, 1000))
            voll.alpha_composite(t, (round(500 - r["mx"]), round(500 - r["my"])))
            voll = voll.rotate(grad - 45 * round(grad / 45), Image.BICUBIC)
            voll = lege(voll, f, f)
            bild.alpha_composite(voll, (round(links + x * s - voll.width / 2),
                                        round(y0 - y * s - voll.height / 2)))
        schleuder("vorn")
        zeichnen = ImageDraw.Draw(bild)
        for seite in ("befestigungHinten", "befestigungVorn"):
            bx, by = m["schleuder"][seite]["cm"]
            zeichnen.line((links + (22 + bx) * s, y0 - by * s, links + 22.1 * s, y0 - 26 * s),
                          fill=(60, 30, 20), width=max(2, round(0.5 * s)))
        bild.convert("RGB").save(sz.WORK / f"fo-montage-{name}.png")


# ---------------------------------------------------------------- Vorschaubild
def setze(name, x, y, z, dreh=0.0):
    netze, _, h = ding(name)
    for o in netze:
        o.location = (x, y, z + h / 2)
        o.rotation_euler.z = math.radians(dreh)


def gummibaender(dreh):
    """Zwei Gummis mit haengender Lederlasche, nur fuer das Vorschaubild."""
    gummi = sz.material("Gummi", farbe=(0.32, 0.13, 0.045), rauheit=0.42, flecken=0.3)
    lasche = dreh @ Vector((0.2, -3.4, 15.5))
    for spitze, seite in (((-4.4, -3.4, 27.6), -1), ((4.55, 1.2, 27.6), 1)):
        a, e = dreh @ Vector(spitze), lasche + Vector((2.3 * seite, 0, 0))
        mitte = a.lerp(e, 0.5) + Vector((0.4 * seite, -0.5, -0.8))
        ast("Band", [a, mitte, e], [0.3, 0.27, 0.3], gummi, ecken=10)
    netze, _, _ = ding("leder")
    for o in netze:
        o.location = lasche


def bild_vorschau(args):
    random.seed(9)
    s = szene(720, 540, args, transparent=False)
    welt(_float_bild("garten", np.minimum(_panorama(), 6.0)), 1.25)
    gartentisch()
    setze("kiste", 88, 4, 0, -12)
    setze("zwerg", 85, 3, 14, -4)
    setze("dose", 108, 2, 0, 20)
    setze("dose2", 119, 7, 0, 0)
    setze("brett", 113.5, 5, 14, 4)
    setze("zwerg", 114, 4, 17, 8)
    setze("apfel", 66, -19, 0, 40)
    setze("limette", 101, -15, 0, 10)
    hinten, vorn, _ = bau_schleuder()
    dreh = Matrix.Translation((52, -6, -0.2)) @ Matrix.Rotation(math.radians(8), 4, "Z")
    for o in hinten + vorn:
        o.data.transform(dreh)
    gummibaender(dreh)
    s.view_settings.exposure = 1.65
    sz.kamera_persp((72, -183, 47), (85, 0, 18), brennweite=72, blende=2.0, schaerfe=(88, -3, 22))
    pfad = sz.rendern("fo-vorschau")
    sz.als_webp(Image.open(pfad).convert("RGB"), BILDER / "vorschau.webp", 82, 45)
    del s


if __name__ == "__main__":
    args = sz.argumente(["buehne", "sprites", "schleuder", "vorschau", "montage"], samples=112)
    for teil in args.teile:
        if teil == "montage":
            schatten()
            masse_json()
            montage()
        else:
            {"buehne": bild_buehne, "sprites": bild_sprites, "schleuder": bild_schleuder,
             "vorschau": bild_vorschau}[teil](args)
