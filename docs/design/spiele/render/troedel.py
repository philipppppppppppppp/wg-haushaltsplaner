"""Bilder fuer "Troedelschlacht": zwei Flohmarkttische, Figuren, Scheiben, Uhren, Karten.

Aufruf: python troedel.py [buehne figuren scheiben uhren karten kugel vorschau masse montage]
        [--groesse 0.25] [--samples 32] [--montage-ordner /tmp/69b]

Achsen: x = nach rechts, y = zum Gegner, z = Hoehe. 1 Fach = 4 cm. Das Feld ist 72 x 128 cm.
"""
import argparse
import json
import math
import random
from pathlib import Path

import bpy
import bmesh  # erst nach bpy verfuegbar
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

import fallobst as fo
import szene as sz

BILDER = sz.SPIELE / "troedelschlacht/bilder"
FACH = 4.0                  # cm
NEIGUNG = 55.0              # Kamera ueber der Waagrechten, Grad
PXF = 40                    # Pixel je Fach in der Breite
PPCM = PXF / FACH
SIN, COS = math.sin(math.radians(NEIGUNG)), math.cos(math.radians(NEIGUNG))
RAND_X, RAND_Y = 16, 5      # Faecher Rand um das Feld
BREITE = (18 + 2 * RAND_X) * PXF
HOEHE = round((32 + 2 * RAND_Y) * PXF * SIN)
X0, Y0 = RAND_X * PXF, (32 + RAND_Y) * PXF * SIN
BODEN = -10.0               # Pflaster unter den Tischen
BRETT_Z = 0.8               # Oberseite der Bretter
SCHEIBE_Z = 0.35
SONNE = (-0.58, 0.21, 0.82)  # Richtung zur Sonne: links, etwas hinten; Schatten nach rechts vorn
RICHTUNGEN = 8
UEBER = 1.5

# Name: (Quelle, Mass in cm, Achse des Masses, Blickrichtung des Modells in Grad)
FIGUREN = {
    "elefant": ("carved_wooden_elephant", 9.4, "laengs", 180.0),
    "pferd": ("horse_statue_01", 8.8, "laengs", 180.0),
    "ente": ("rubber_duck_toy", 4.5, "laengs", 270.0),
    "katze": ("concrete_cat_statue", 7.2, "hoch", 270.0),
    "kanone": ("cannon_01", 8.6, "laengs", 270.0),
}
# Durchmesser in Faechern; die kleine liegt ueber 0,8, sonst verschwindet sie ganz unter der Ente
SCHEIBEN = (1.15, 1.5, 2.6, 3.8)


# ---------------------------------------------------------------- Szene und Licht
def szene(breite, hoehe, args, transparent=True, samples=None):
    s = sz.neue_szene(breite, hoehe, args, transparent=transparent)
    if samples:
        s.cycles.samples = min(samples, args.samples)
    s.cycles.max_bounces = 6
    s.cycles.adaptive_threshold = 0.025
    licht()
    return s


def licht():
    """Tageslicht im Freien: entschaerfter Himmel als Fuellung, weiche Sonne von links oben."""
    pano = np.minimum(fo._panorama(), 1.6)
    grau = pano @ np.array([0.21, 0.72, 0.07], np.float32)
    pano = pano * 0.3 + grau[..., None] * 0.7 * np.array([1.04, 1.0, 0.95], np.float32)
    fo.welt(fo._float_bild("himmel", pano), 1.3)
    sonne = bpy.data.lights.new("Sonne", "SUN")
    sonne.energy = 3.1
    sonne.angle = math.radians(14)
    sonne.color = (1.0, 0.93, 0.83)
    o = bpy.data.objects.new("Sonne", sonne)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (-Vector(SONNE)).to_track_quat("-Z", "Y").to_euler()


def kamera(breite_px, ziel=(0, 0, 0)):
    k = sz.kamera_ortho(breite_px / PPCM, ziel=ziel, neigung=NEIGUNG)
    k.data.ortho_scale = breite_px / PPCM
    return k


def klein(pfad, groesse):
    """Verkleinert mit vormultipliziertem Alpha, damit keine hellen Saeume entstehen."""
    bild = Image.open(pfad).convert("RGBA")
    return bild.convert("RGBa").resize(groesse, Image.LANCZOS).convert("RGBA")


# ---------------------------------------------------------------- Modelle und Material
def netze_seit(vorher):
    return [o for o in bpy.data.objects if o not in vorher and o.type == "MESH"]


def lade(asset, res="2k", weg=(), ohne_material=(), ab_z=None):
    """Modell laden, Transformationen einbacken, Hilfsteile und Flaechen entfernen."""
    vorher = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(sz.polyhaven_modell(asset, res)))
    bpy.context.view_layer.update()
    neu = [o for o in bpy.data.objects if o not in vorher]
    netze = [o for o in neu if o.type == "MESH" and not any(w in o.name for w in weg)]
    welten = [(o, o.matrix_world.copy()) for o in netze]
    for o, m in welten:
        if o.data.users > 1:
            o.data = o.data.copy()
        o.parent = None
        if o.data.shape_keys:  # sonst bleibt die unskalierte Form sichtbar (Pferd)
            o.shape_key_clear()
        o.data.transform(m)
        o.rotation_mode = "XYZ"
        o.matrix_world = Matrix.Identity(4)
    for o in neu:
        if o not in netze:
            bpy.data.objects.remove(o)
    for o in netze:
        loesche_material(o, ohne_material)
        if ab_z:
            kappen(o, ab_z)
    return [o for o in netze if len(o.data.polygons)]


def loesche_material(o, namen):
    idx = {i for i, m in enumerate(o.data.materials) if m and any(n in m.name for n in namen)}
    if not idx:
        return
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context="FACES")
    bm.to_mesh(o.data)
    bm.free()
    o.data.update_tag()


def kappen(o, z):
    """Flaechen unterhalb von z (Meter, wie geladen) samt liegen gebliebenen Scherben entfernen."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < z], context="FACES")
    scherben = [v for teil in inseln(bm) if max(v.co.z for v in teil) < z * 2 for v in teil]
    bmesh.ops.delete(bm, geom=scherben, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.data.update_tag()


def inseln(bm):
    """Zusammenhaengende Teile eines Netzes."""
    gesehen = set()
    for start in list(bm.verts):
        if start in gesehen:
            continue
        stapel, teil = [start], []
        gesehen.add(start)
        while stapel:
            a = stapel.pop()
            teil.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in gesehen:
                    gesehen.add(b)
                    stapel.append(b)
        yield teil


def punkte(netze):
    return np.vstack([np.array([v.co for v in o.data.vertices]) for o in netze])


def forme(netze, matrix):
    for o in netze:
        o.data.transform(matrix)
        o.data.update()
        o.data.update_tag()


def stelle(netze, mass, achse, z=0.0):
    """Skaliert auf das Mass (cm) und stellt die Grundflaeche mittig auf z."""
    p = punkte(netze)
    d = p.max(0) - p.min(0)
    f = mass / {"laengs": max(d[0], d[1]), "hoch": d[2], "breit": d[0]}[achse]
    forme(netze, Matrix.Scale(f, 4))
    p = punkte(netze)
    mitte = (p.max(0) + p.min(0)) / 2
    forme(netze, Matrix.Translation((-mitte[0], -mitte[1], z - p.min(0)[2])))
    return netze


def faerbe(netze, teil="", farbton=0.5, saettigung=1.0, wert=1.0, mal=None, rauheit=None):
    """Schiebt die Grundfarbe geladener Materialien."""
    for m in {m for o in netze for m in o.data.materials if m and teil in m.name}:
        nt = m.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        eingang = bsdf.inputs["Base Color"]
        if not eingang.links:
            continue
        hs = nt.nodes.new("ShaderNodeHueSaturation")
        hs.inputs["Hue"].default_value = farbton
        hs.inputs["Saturation"].default_value = saettigung
        hs.inputs["Value"].default_value = wert
        nt.links.new(eingang.links[0].from_socket, hs.inputs["Color"])
        aus = hs.outputs["Color"]
        if mal:
            k = nt.nodes.new("ShaderNodeVectorMath")
            k.operation = "MULTIPLY"
            k.inputs[1].default_value = mal
            nt.links.new(aus, k.inputs[0])
            aus = k.outputs["Vector"]
        nt.links.new(aus, eingang)
        if rauheit is not None:
            for link in list(bsdf.inputs["Roughness"].links):
                nt.links.remove(link)
            bsdf.inputs["Roughness"].default_value = rauheit


def figur(name):
    quelle, mass, achse, _ = FIGUREN[name]
    if name == "kanone":
        netze = lade(quelle, weg=("ball", "Icosphere"))
        forme(netze, Matrix.Diagonal((1.35, 1.0, 1.1, 1)))
        faerbe(netze, saettigung=1.1, wert=2.1, mal=(1.25, 1.0, 0.72), rauheit=None)
    elif name == "pferd":
        netze = lade(quelle, ohne_material=("base",), ab_z=0.021)  # ohne Porzellansockel
        faerbe(netze, wert=0.96)
    else:
        netze = lade(quelle)
    if name == "elefant":
        faerbe(netze, saettigung=0.86, wert=1.2)
    if name == "ente":
        faerbe(netze, farbton=0.535, saettigung=1.45, wert=1.02)
    if name == "katze":
        faerbe(netze, saettigung=0.45, wert=0.9, mal=(0.95, 0.99, 1.06))
    return stelle(netze, mass, achse)


def drehe(netze, name, richtung):
    """richtung 0 = nach oben zum Gegner, dann im Uhrzeigersinn in 45-Grad-Schritten."""
    winkel = math.radians(90 - 45 * richtung - FIGUREN[name][3])
    for o in netze:
        o.rotation_euler = (0, 0, winkel)


def falle(zu):
    netze = lade("mousetrap")
    o = netze[0]
    if zu:
        schnappen(o)
    forme(netze, Matrix.Diagonal((1.05, 1.0, 1.5, 1)))
    faerbe(netze, saettigung=1.15, wert=1.3, mal=(1.08, 1.0, 0.86))
    return stelle(netze, 6.2, "laengs")


def schnappen(o):
    """Buegel um die Federachse umlegen, Haltestift zur Seite."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for teil in list(inseln(bm)):
        p = np.array([v.co for v in teil])
        breit, lang = p[:, 0].max() - p[:, 0].min(), p[:, 1].max() - p[:, 1].min()
        if breit > 0.04 and lang > 0.035 and p[:, 2].min() > 0.003:  # der Schlagbuegel
            achse = Vector((0, 0.0022, 0.0064))
            dreh = Matrix.Translation(achse) @ Matrix.Rotation(math.radians(-173), 4, "X") @ Matrix.Translation(-achse)
            bmesh.ops.transform(bm, matrix=dreh, verts=teil)
        elif breit < 0.002 and lang > 0.04:  # Haltestift
            angel = Vector((0, 0.0099, 0.006))
            dreh = Matrix.Translation(angel) @ Matrix.Rotation(math.radians(-62), 4, "Z") @ Matrix.Translation(-angel)
            bmesh.ops.transform(bm, matrix=dreh, verts=teil)
    bm.to_mesh(o.data)
    bm.free()


def stoff(name, farbe, kachel_saat=0, normal=1.6):
    karten = sz.polyhaven_textur("rough_linen")
    m = sz.material(name, {"nor": karten["nor"], "rough": karten["rough"]}, farbe=farbe, normal=normal,
                    rauheit_mal=1.0, rauheit_plus=0.1, flecken=0.35, saat=kachel_saat)
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bild = nt.nodes.new("ShaderNodeTexImage")
    bild.image = bpy.data.images.load(str(karten["diff"]), check_existing=True)
    grau = nt.nodes.new("ShaderNodeRGBToBW")
    hell = nt.nodes.new("ShaderNodeMath")
    hell.operation = "MULTIPLY"
    hell.inputs[1].default_value = 2.2
    mal = nt.nodes.new("ShaderNodeVectorMath")
    mal.operation = "SCALE"
    nt.links.new(bild.outputs["Color"], grau.inputs["Color"])
    nt.links.new(grau.outputs["Val"], hell.inputs[0])
    nt.links.new(bsdf.inputs["Base Color"].links[0].from_socket, mal.inputs[0])
    nt.links.new(hell.outputs[0], mal.inputs["Scale"])
    nt.links.new(mal.outputs["Vector"], bsdf.inputs["Base Color"])
    return m


def decke(name, x0, y0, x1, y1, z, mat, falten=0.7, drehung=0.0, saat=0):
    """Gewelltes Tuch als Gitter."""
    nx, ny = 70, 70
    rnd = random.Random(saat)
    ph = [rnd.uniform(0, 6.3) for _ in range(6)]
    pts, flaechen = [], []
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    c, s = math.cos(drehung), math.sin(drehung)
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (x0 + (x1 - x0) * i / nx) - cx
            y = (y0 + (y1 - y0) * j / ny) - cy
            w = (math.sin(x * 0.19 + ph[0]) * math.sin(y * 0.13 + ph[1])
                 + 0.5 * math.sin((x + y) * 0.41 + ph[2]) * math.sin(y * 0.27 + ph[3]))
            pts.append((cx + x * c - y * s, cy + x * s + y * c, z + falten * max(w, -0.12)))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            flaechen.append((a, a + 1, a + nx + 2, a + nx + 1))
    o = sz.objekt(name, pts, flaechen, mat, kachel=16.0)
    for f in o.data.polygons:
        f.use_smooth = True
    return o


def teller(ort, r, mat):
    """Flacher Teller oder Unterteller als Drehkoerper."""
    profil = [(0.0, 0.25), (0.62, 0.25), (0.75, 0.45), (1.0, 1.25), (1.04, 1.2), (0.78, 0.0), (0.0, 0.0)]
    n = 48
    pts = [(ort[0] + p * r * math.cos(2 * math.pi * k / n), ort[1] + p * r * math.sin(2 * math.pi * k / n),
            ort[2] + h * r / 7) for p, h in profil for k in range(n)]
    flaechen = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k)
                for i in range(len(profil) - 1) for k in range(n)]
    o = sz.objekt("Teller", pts, flaechen, mat)
    for f in o.data.polygons:
        f.use_smooth = True
    return o


def buch(ort, b, t, h, farbe, dreh):
    deckel = stoff("Buchdeckel", farbe, normal=0.8)
    seiten = sz.material("Seiten", farbe=(0.55, 0.47, 0.33), rauheit=0.8, flecken=0.25)
    teile = [sz.quader("Deckel", b, t, 0.45, deckel, ort=(ort[0], ort[1], ort[2]), fase=0.12),
             sz.quader("Block", b - 0.7, t - 0.7, h - 0.9, seiten,
                       ort=(ort[0] + 0.25, ort[1], ort[2] + 0.45), fase=0.05),
             sz.quader("Deckel", b, t, 0.45, deckel, ort=(ort[0], ort[1], ort[2] + h - 0.45), fase=0.12),
             sz.quader("Ruecken", 0.5, t, h, deckel, ort=(ort[0] - b / 2 + 0.25, ort[1], ort[2]), fase=0.2)]
    bpy.context.view_layer.update()
    drehung = Matrix.Translation(ort) @ Matrix.Rotation(math.radians(dreh), 4, "Z") @ Matrix.Translation(-Vector(ort))
    for o in teile:
        o.matrix_world = drehung @ o.matrix_world


def prop(asset, mass, achse, ort, dreh=0.0, res="1k", **farbe):
    netze = stelle(lade(asset, res, weg=("Icosphere",)), mass, achse)
    if farbe:
        faerbe(netze, **farbe)
    for o in netze:
        o.location = ort
        o.rotation_euler = (0, 0, math.radians(dreh))
    return netze


# ---------------------------------------------------------------- Tische und Umgebung
def holz(name, wert, saettigung, mal, saat, rauheit=0.14, kratzer=0.25):
    m = sz.material(name, sz.polyhaven_textur("rough_wood"), hsv=(0.5, saettigung, wert), rauheit_mal=0.85,
                    rauheit_plus=rauheit, normal=0.9, flecken=0.3, saat=saat, toenung=mal, kratzer=kratzer)
    return m


def nagel(x, y, z, mat, r=0.35):
    pts = [(math.cos(a) * r, math.sin(a) * r, 0) for a in np.linspace(0, 2 * math.pi, 11)[:-1]]
    pts.append((0, 0, 0.16))
    sz.objekt("Nagel", pts, [(i, (i + 1) % 10, 10) for i in range(10)], mat, ort=(x, y, z))


def tische():
    """Unterer Tisch: helle, ausgeblichene Laengsbretter. Oberer: dunkle Querbretter."""
    random.seed(5)
    eisen = sz.material("Eisen", farbe=(0.07, 0.045, 0.03), rauheit=0.5, metall=0.8, flecken=0.5)
    messing = sz.material("Beschlag", farbe=(0.42, 0.28, 0.1), rauheit=0.38, metall=1.0, flecken=0.45)
    # unten: y -4 .. 60
    x = -2.4
    for i, b in enumerate((11.2, 13.4, 12.1, 14.0, 11.6, 14.5)):
        wert = (2.1, 1.82, 2.22, 1.92, 2.14, 1.8)[i]
        mat = holz(f"Hell{i}", wert, 0.65, (1.0, 0.93, 0.8), saat=i)
        sz.quader("Brett", b - 0.18, 64.0 - (i % 3) * 0.12, 3.0, mat, ort=(x + b / 2, 28.0, -3.0 - (i % 2) * 0.03),
                  fase=0.22, kachel=52, versatz=(0.21 * i, 0.13 * i))
        for y in (-1.6, 57.6):
            nagel(x + b / 2 + random.uniform(-2, 2), y, -(i % 2) * 0.03, eisen)
        x += b
    # oben: y 68 .. 132
    y = 68.0
    for i, t in enumerate((10.4, 9.2, 11.3, 10.0, 12.2, 10.9)):
        wert = (0.78, 0.64, 0.84, 0.7, 0.6, 0.75)[i]
        mat = holz(f"Dunkel{i}", wert, 1.35, (1.0, 0.8, 0.62), saat=20 + i, rauheit=0.05)
        sz.quader("Brett", 76.8 - (i % 3) * 0.15, t - 0.15, 3.0, mat, ort=(36.0, y + t / 2, -3.0 - (i % 2) * 0.03),
                  fase=0.22, kachel=52, versatz=(0.33 * i, 0.19 * i), drehung=math.pi / 2)
        for nx in (-1.2, 73.2):
            nagel(nx, y + t / 2 + random.uniform(-2, 2), -(i % 2) * 0.03, eisen)
        y += t
    for ex, sx in ((-2.4, 1), (74.4, -1)):
        for ey, sy in ((132.0, -1), (68.0, 1)):
            for lx, ly in ((5.0, 1.5), (1.5, 5.0)):
                sz.quader("Ecke", lx, ly, 0.22, messing, ort=(ex + sx * (lx / 2 - 0.15), ey + sy * (ly / 2 - 0.15), -0.05), fase=0.08)
    zarge = holz("Zarge", 0.9, 1.0, (1.0, 0.85, 0.7), saat=40)
    for y0, y1 in ((-4.0, 60.0), (68.0, 132.0)):
        vorn = 15.0 if y0 > 60 else 3.0  # oben zurueckgesetzt, sonst verdeckt sie das Pflaster
        for y in (y0 + vorn, y1 - 3.0):
            sz.quader("Zarge", 70, 1.6, 3.6, zarge, ort=(36, y, -6.6), fase=0.2, kachel=40, drehung=math.pi / 2)
        for bx in (2.0, 70.0):
            for by in (y0 + vorn + 1.0, y1 - 4.0):
                sz.quader("Bein", 3.6, 3.6, -BODEN - 3.0, zarge, ort=(bx, by, BODEN), fase=0.4, kachel=30)
    laeufer()


def laeufer():
    """Leinenlaeufer mit zwei roten Streifen an der Vorderkante des unteren Tisches."""
    leinen = stoff("Leinen", (0.62, 0.56, 0.44), 3, normal=1.2)
    rot = stoff("Leinenrot", (0.28, 0.035, 0.025), 4, normal=1.2)
    for name, y0, y1, z, mat in (("Tuch", -4.35, -0.45, 0.14, leinen), ("Streifen", -1.45, -1.05, 0.17, rot),
                                 ("Streifen", -3.55, -2.75, 0.17, rot)):
        decke(name, -1.6, y0, 73.6, y1, z, mat, falten=0.07, saat=8)
    haengt = sz.quader("Ueberhang", 75.2, 0.14, 4.6, leinen, ort=(36, -4.42, -4.45), fase=0.05, kachel=16)
    haengt.rotation_euler.x = math.radians(-1.5)


def bretter():
    for i, fx in enumerate((3.5, 14.5)):
        x = fx * FACH
        eisen = sz.material("Brettnagel", farbe=(0.09, 0.055, 0.035), rauheit=0.45, metall=0.8, flecken=0.5)
        for k, dx in enumerate((-4.0, 0.0, 4.0)):
            mat = holz(f"Steg{i}{k}", (1.75, 1.5, 1.65)[k], 1.25, (1.0, 0.86, 0.64), saat=50 + 3 * i + k)
            lang = 15.2 - ((k + i) % 3) * 0.5
            sz.quader("Steg", 3.85, lang, BRETT_Z, mat, ort=(x + dx, 64.0 + ((k * 2 + i) % 3 - 1) * 0.25, 0.01),
                      fase=0.18, kachel=34, versatz=(0.37 * k + i * 0.5, 0.2 * k))
            for y in (57.6, 70.4):
                nagel(x + dx, y, BRETT_Z, eisen, 0.3)


def pflaster():
    karten = sz.polyhaven_textur("cobblestone_floor_08")
    mat = sz.material("Pflaster", karten, hsv=(0.5, 0.8, 0.72), rauheit_plus=0.1, normal=1.8, flecken=0.25,
                      toenung=(1.0, 0.95, 0.88))
    sz.quader("Pflaster", 420, 360, 1.0, mat, ort=(36, 64, BODEN - 1.0), kachel=66.0, versatz=(0.11, 0.07))


def troedel():
    """Flohmarkt links, rechts, vorn und hinten um die Tische."""
    rot = stoff("Deckerot", (0.23, 0.055, 0.04), 11)
    oliv = stoff("Deckeoliv", (0.09, 0.11, 0.055), 12)
    blau = stoff("Deckeblau", (0.045, 0.07, 0.12), 13)
    beige = stoff("Deckebeige", (0.36, 0.29, 0.18), 14)
    decke("D1", -62, -6, -9, 66, BODEN + 0.45, rot, 1.5, math.radians(5), 1)
    decke("D2", -66, 68, -12, 150, BODEN + 0.45, beige, 1.5, math.radians(-7), 2)
    decke("D3", 82, -28, 140, 50, BODEN + 0.45, oliv, 1.5, math.radians(-4), 3)
    decke("D4", 83, 60, 134, 140, BODEN + 0.45, blau, 1.5, math.radians(6), 4)
    b = BODEN + 1.0
    # links
    prop("vintage_suitcase", 34, "laengs", (-33, 16, b), 74)
    prop("wicker_basket_01", 21, "laengs", (-27, 52, b), 20)
    prop("vintage_oil_lamp", 19, "hoch", (-13, 37, b), 30)
    prop("brass_vase_01", 16, "hoch", (-50, 46, b))
    prop("wooden_crate_02", 26, "laengs", (-38, 100, b), 12)
    prop("ceramic_vase_01", 17, "hoch", (-18, 86, b))
    prop("ceramic_vase_02", 11, "hoch", (-52, 80, b))
    prop("vintage_video_camera", 19, "laengs", (-30, 128, b), 130)
    buch((-48, -2, b), 17, 12, 2.6, (0.05, 0.11, 0.09), 14)
    buch((-47, -1.4, b + 2.6), 15, 11, 2.2, (0.2, 0.04, 0.03), -9)
    buch((-19, 118, b), 16, 11.5, 3.0, (0.03, 0.05, 0.13), 68)
    porzellan = sz.material("Porzellan", farbe=(0.42, 0.4, 0.33), rauheit=0.18, lack=0.5, flecken=0.15)
    blaurand = sz.material("Kobalt", farbe=(0.03, 0.08, 0.25), rauheit=0.2, lack=0.5)
    for k in range(3):
        teller((-17, 4, b + 0.55 * k), 8.0, blaurand if k == 1 else porzellan)
    teller((-21, 70, b), 6.5, porzellan)
    teller((-48, 118, b), 9.0, blaurand)
    # rechts
    prop("wicker_basket_02", 26, "laengs", (101, 22, b), -30)
    prop("brass_vase_03", 18, "hoch", (86, 45, b))
    prop("vintage_suitcase", 30, "laengs", (112, 98, b), -68, saettigung=0.8, wert=0.8)
    prop("wooden_crate_02", 24, "laengs", (116, -8, b), -20)
    prop("ceramic_vase_02", 15, "hoch", (90, 74, b))
    prop("vintage_video_camera", 18, "laengs", (122, 48, b), 40)
    prop("vintage_oil_lamp", 20, "hoch", (90, 126, b), -40)
    prop("brass_vase_01", 13, "hoch", (118, 130, b))
    buch((94, -2, b), 16, 12, 2.8, (0.22, 0.1, 0.02), -24)
    buch((95, -1.2, b + 2.8), 14, 10, 2.0, (0.04, 0.06, 0.1), 6)
    buch((104, 62, b), 18, 13, 3.0, (0.16, 0.03, 0.05), 102)
    for k in range(2):
        teller((88, 105, b + 0.55 * k), 7.0, porzellan)
    teller((110, 76, b), 8.5, blaurand)
    # vorn und hinten
    buch((16, -17, BODEN), 17, 12, 2.8, (0.2, 0.05, 0.03), 8)
    teller((52, -17, BODEN), 7.5, porzellan)
    prop("brass_vase_03", 12, "hoch", (68, -20, BODEN))
    prop("wicker_basket_01", 18, "laengs", (20, 147, BODEN), 80)
    buch((56, 143, BODEN), 17, 12, 3.0, (0.05, 0.09, 0.07), -12)


def buehnenkamera(breite=BREITE):
    return kamera(breite, ziel=(36, 64, 0))


def bild_buehne(args):
    """Zwei Laeufe: Umgebung (klein, wird unscharf) und Tische (scharf, freigestellt)."""
    for lauf, faktor, samples in (("fern", 0.5, 48), ("tisch", 1.0, 80)):
        s = szene(BREITE, HOEHE, args, transparent=lauf == "tisch", samples=samples)
        s.render.resolution_x = round(BREITE * args.groesse * faktor)
        s.render.resolution_y = round(HOEHE * args.groesse * faktor)
        tische()
        bretter()
        nah = set(bpy.data.objects)
        pflaster()
        troedel()
        for o in bpy.data.objects:
            if o.type == "MESH" and (o in nah) != (lauf == "tisch"):
                o.visible_camera = False
        buehnenkamera()
        sz.rendern(f"td-{lauf}")
    zusammen(args)


def zusammen(args):
    g = args.groesse
    groesse = (round(BREITE * g), round(HOEHE * g))
    fern = Image.open(sz.WORK / "td-fern.png").convert("RGB").resize(groesse, Image.LANCZOS)
    stufen = [np.asarray(fern.filter(ImageFilter.GaussianBlur(r * g)), np.float32) for r in (1.0, 3.0, 6.0)]
    y, x = np.mgrid[0 : groesse[1], 0 : groesse[0]] / g
    dx = np.maximum(np.maximum(X0 - 30 - x, x - (X0 + 750)), 0)
    dy = np.maximum(np.maximum(RAND_Y * PXF * SIN - 40 - y, y - (Y0 + 40)), 0)
    d = np.hypot(dx, dy * 1.3)
    a = np.clip(d / 110, 0, 1)[..., None]
    b = np.clip((d - 110) / 340, 0, 1)[..., None]
    rgb = (stufen[0] * (1 - a) + stufen[1] * a) * (1 - b) + stufen[2] * b
    dunkel = 0.96 - 0.2 * a - 0.22 * b
    # das Pflaster in der Luecke liegt tief im Schatten und wird etwas aufgehellt
    oben, unten = Y0 - 17.2 * PXF * SIN, Y0 - 14.8 * PXF * SIN
    luecke = np.clip(np.minimum(y - oben, unten - y) / 6 + 1, 0, 1) * np.clip((350 - np.abs(x - BREITE / 2)) / 130, 0, 1)
    dunkel = dunkel * (1 + 1.2 * luecke[..., None])
    # am Bildrand noch etwas abdunkeln
    rx = np.clip(np.abs(x - BREITE / 2) / (BREITE / 2), 0, 1)[..., None]
    rgb = rgb * dunkel * (1 - 0.22 * rx**3)
    bild = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert("RGBA")
    vorn = sz.saeubern(Image.open(sz.WORK / "td-tisch.png"), rand=0)
    bild.alpha_composite(vorn)
    bild = bild.convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.0, percent=25, threshold=3))
    bild.save(sz.WORK / "td-buehne.png")
    sz.als_bild(bild, BILDER / "buehne.avif", 90, 318)


# ---------------------------------------------------------------- Ausschnitte
def schnitt(pfad, px, args):
    """Zugeschnittenes Bild und Fusspunkt (Bildmitte = Ursprung am Boden)."""
    ziel = round(px * args.groesse)
    bild = sz.saeubern(klein(pfad, (ziel, ziel)), rand=0)
    # den weiten, fast unsichtbaren Schleier des Schattenfaengers abziehen
    a = bild.getchannel("A").point(lambda v: 0 if v < 22 else min(255, round((v - 22) * 255 / 233)))
    bild.putalpha(a)
    x0, y0, x1, y1 = a.getbbox()
    x0, y0, x1, y1 = max(x0 - 1, 0), max(y0 - 1, 0), min(x1 + 1, ziel), min(y1 + 1, ziel)
    return bild.crop((x0, y0, x1, y1)), ziel / 2 - x0, ziel / 2 - y0


def sprite_szene(px, args, samples=72):
    s = szene(64, 64, args, samples=samples)
    s.cycles.max_bounces = 4
    s.cycles.adaptive_threshold = 0.035
    s.render.resolution_x = s.render.resolution_y = round(px * args.groesse * UEBER)
    sz.faenger(0.0, 200)
    kamera(px)
    return s


def bogen(rahmen, datei, breite, qualitaet, max_kb, args):
    """Packt die Ausschnitte regalweise; gibt Lage und Fusspunkt je Name zurueck."""
    x = y = zeile = 0
    lagen, daten = [], {}
    for name, i, (bild, fx, fy) in sorted(rahmen, key=lambda r: -r[2][0].height):
        w, h = bild.size
        if x + w > breite:
            x, y, zeile = 0, y + zeile + 2, 0
        lagen.append((x, y, bild))
        daten.setdefault(name, {})[i] = {"x": x, "y": y, "w": w, "h": h, "fx": round(fx, 1), "fy": round(fy, 1)}
        x, zeile = x + w + 2, max(zeile, h)
    blatt = Image.new("RGBA", (breite, y + zeile), (0, 0, 0, 0))
    for x, y, bild in lagen:
        blatt.paste(bild, (x, y))
    blatt.save(sz.WORK / f"td-{Path(datei).stem}.png")
    sz.als_bild(blatt, BILDER / datei, qualitaet, max_kb)
    daten = {n: [d[i] for i in sorted(d)] for n, d in daten.items()}
    (sz.WORK / f"td-{Path(datei).stem}.json").write_text(json.dumps(daten))


def bild_figuren(args):
    rahmen = []
    for name in FIGUREN:
        sprite_szene(240, args)
        netze = figur(name)
        for i in range(RICHTUNGEN):
            drehe(netze, name, i)
            rahmen.append((name, i, schnitt(sz.rendern(f"td-{name}-{i}"), 240, args)))
    for i, name in enumerate(("falle", "falle")):
        sprite_szene(160, args)
        netze = falle(bool(i))
        for o in netze:
            o.rotation_euler.z = math.radians(-12)
        rahmen.append((name, i, schnitt(sz.rendern(f"td-falle-{i}"), 160, args)))
    bogen(rahmen, "figuren.avif", 768, 90, 235, args)


# ---------------------------------------------------------------- Scheiben
def lack(name, farbe, abrieb=1.0, saat=0):
    """Lackiertes Holz: an Kanten und in Flecken scheint das Holz durch."""
    m = sz.material(name, farbe=farbe, rauheit=0.38, flecken=0.18, saat=saat)
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    lackfarbe = bsdf.inputs["Base Color"].links[0].from_socket
    t = nt.nodes.new("ShaderNodeTexCoord")
    r = nt.nodes.new("ShaderNodeTexNoise")
    r.inputs["Scale"].default_value = 1.7
    r.inputs["Detail"].default_value = 9
    r.inputs["Roughness"].default_value = 0.72
    maske = nt.nodes.new("ShaderNodeMapRange")
    maske.inputs["From Min"].default_value = 0.6 + 0.08 * (1 - abrieb)
    maske.inputs["From Max"].default_value = 0.66 + 0.08 * (1 - abrieb)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["B"].default_value = (0.3, 0.18, 0.09, 1)
    nt.links.new(t.outputs["Object"], r.inputs["Vector"])
    nt.links.new(r.outputs["Fac"], maske.inputs["Value"])
    nt.links.new(maske.outputs["Result"], mix.inputs["Factor"])
    nt.links.new(lackfarbe, mix.inputs["A"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    return m


def scheibe(seite, d):
    """seite 0: rund und blau (Spieler). seite 1: achteckig, weiss mit rotem Rand (Gegner)."""
    r = d * FACH / 2
    random.seed(int(d * 10) + seite)
    n = 64 if seite == 0 else 8

    def vieleck(radius):
        return [(radius * math.cos(2 * math.pi * (k + 0.5) / n), radius * math.sin(2 * math.pi * (k + 0.5) / n))
                for k in range(n)]

    if seite == 0:
        blau = lack("Blau", (0.012, 0.11, 0.55), 0.8, saat=int(d * 10))
        hell = lack("Hellblau", (0.09, 0.3, 0.8), 0.5, saat=2)
        sz.prisma("Scheibe", vieleck(r), 0, SCHEIBE_Z, blau, fase=0.13)
        sz.prisma("Mitte", vieleck(r * 0.86), SCHEIBE_Z - 0.01, SCHEIBE_Z + 0.02, hell, fase=0.01)
        sz.prisma("Kern", vieleck(r * 0.78), SCHEIBE_Z, SCHEIBE_Z + 0.04, blau, fase=0.01)
    else:
        rot = lack("Rot", (0.45, 0.018, 0.012), 0.8, saat=int(d * 10))
        weiss = lack("Weiss", (0.72, 0.66, 0.52), 0.7, saat=3)
        sz.prisma("Scheibe", vieleck(r * 1.04), 0, SCHEIBE_Z, rot, fase=0.13)
        sz.prisma("Mitte", vieleck(r * 0.76), SCHEIBE_Z - 0.01, SCHEIBE_Z + 0.04, weiss, fase=0.02)


def bild_scheiben(args):
    rahmen = []
    for seite, name in enumerate(("spieler", "gegner")):
        for i, d in enumerate(SCHEIBEN):
            px = round(d * PXF * 1.5 / 8) * 8 + 16
            sprite_szene(px, args, samples=64)
            scheibe(seite, d)
            rahmen.append((name, i, schnitt(sz.rendern(f"td-scheibe-{seite}-{i}"), px, args)))
    bogen(rahmen, "scheiben.avif", 384, 86, 40, args)


# ---------------------------------------------------------------- Uhren, Kugel
def uhr(name):
    if name == "wecker":
        netze = lade("alarm_clock_01", ohne_material=("Glass",))
        faerbe(netze, saettigung=1.15, wert=1.05)
        return stelle(netze, 8.8, "breit")
    netze = lade("mantel_clock_01", ohne_material=("glass",))
    forme(netze, Matrix.Diagonal((1.0, 1.0, 1.25, 1)))
    faerbe(netze, saettigung=1.25, wert=2.0)
    return stelle(netze, 13.6, "breit")


def lege_um(netze, name):
    """Auf den Ruecken gefallen und verdreht, das Zifferblatt liegt nach oben."""
    hinten, gier = (-81, -27) if name == "wecker" else (-90, 33)
    forme(netze, Matrix.Rotation(math.radians(gier), 4, "Z") @ Matrix.Rotation(math.radians(hinten), 4, "X"))
    p = punkte(netze)
    mitte = (p.max(0) + p.min(0)) / 2
    forme(netze, Matrix.Translation((-mitte[0], -mitte[1], -p.min(0)[2])))


def bild_uhren(args):
    rahmen = []
    for name in ("wecker", "tischuhr"):
        for i in range(2):
            sprite_szene(240, args)
            netze = uhr(name)
            if i:
                lege_um(netze, name)
            else:  # leicht zurueckgelehnt, das Zifferblatt zeigt zur Kamera
                forme(netze, Matrix.Rotation(math.radians(-17), 4, "X"))
                forme(netze, Matrix.Translation((0, 0, -punkte(netze)[:, 2].min())))
            rahmen.append((name, i, schnitt(sz.rendern(f"td-{name}-{i}"), 240, args)))
    bogen(rahmen, "uhren.avif", 384, 92, 60, args)


def bild_kugel(args):
    sprite_szene(48, args, samples=64)
    eisen = sz.material("Kugeleisen", farbe=(0.075, 0.072, 0.07), rauheit=0.36, metall=1.0, flecken=0.4)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1.1, location=(0, 0, 1.1))
    o = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    o.data.materials.append(eisen)
    bild, fx, fy = schnitt(sz.rendern("td-kugel"), 48, args)
    sz.als_bild(bild, BILDER / "kugel.webp", 90)
    (sz.WORK / "td-kugel.json").write_text(json.dumps(
        {"w": bild.width, "h": bild.height, "fx": round(fx, 1), "fy": round(fy, 1)}))


# ---------------------------------------------------------------- Karten
def hohlkehle(farbe):
    """Papierbahn: Boden, gerundete Kehle, Rueckwand."""
    karten = sz.ambientcg("Paper001")
    mat = sz.material("Papier", {"nor": karten["nor"]} if "nor" in karten else None, farbe=farbe,
                      rauheit=0.85, normal=0.5, flecken=0.06)
    profil = [(-60.0, 0.0), (6.0, 0.0)]
    for k in range(1, 13):
        a = math.radians(90 * k / 12)
        profil.append((6.0 + 14 * math.sin(a), 14 * (1 - math.cos(a))))
    profil.append((20.0, 80.0))
    pts = [(x, y, z) for y, z in profil for x in (-60.0, 60.0)]
    flaechen = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(profil) - 1)]
    o = sz.objekt("Kehle", pts, flaechen, mat, kachel=30.0)
    for f in o.data.polygons:
        f.use_smooth = True


KARTEN = (("elefant", (0.13, 0.19, 0.19)), ("pferd", (0.1, 0.13, 0.19)), ("enten", (0.11, 0.2, 0.24)),
          ("kanone", (0.3, 0.23, 0.14)), ("katze", (0.24, 0.13, 0.09)), ("falle", (0.14, 0.17, 0.11)))


def karte_motiv(name):
    """Stellt das Motiv auf und gibt die Objekte zurueck."""
    if name == "falle":
        netze = falle(False)
        forme(netze, Matrix.Rotation(math.radians(-58), 4, "Z"))
        return netze
    if name != "enten":
        netze = figur(name)
        dreh = {"elefant": 5.25, "pferd": 5.5, "katze": 4.7, "kanone": 5.35}[name]
        drehe(netze, name, dreh)
        bpy.context.view_layer.update()
        for o in netze:
            o.data.transform(o.matrix_world)
            o.matrix_world = Matrix.Identity(4)
        return netze
    alle = []
    for i, (x, y, r) in enumerate(((-2.7, -1.4, 4.6), (2.4, -0.4, 5.3), (-0.4, 3.6, 4.2), (4.6, 4.4, 4.8))):
        netze = figur("ente")
        drehe(netze, "ente", r)
        for o in netze:
            o.name = f"Ente{i}"
            o.location = (x, y, 0)
        alle += netze
    bpy.context.view_layer.update()
    for o in alle:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    return alle


def bild_karten(args):
    for name, farbe in KARTEN:
        s = szene(480, 640, args, transparent=False, samples=96)
        hohlkehle(farbe)
        netze = karte_motiv(name)
        p = punkte(netze)
        mn, mx = p.min(0), p.max(0)
        ziel = Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2))
        el = math.radians(48 if name == "falle" else 17)
        richtung = Vector((0, -math.cos(el), math.sin(el)))
        k = sz.kamera_persp(ziel + richtung * 100, ziel, brennweite=100, blende=6.0, schaerfe=ziel)
        k.data.sensor_fit, k.data.sensor_height = "VERTICAL", 36.0
        # Abstand so, dass das Motiv 80 % der Breite oder 70 % der Hoehe fuellt
        breit = mx[0] - mn[0]
        hoch = (mx[2] - mn[2]) * math.cos(el) + (mx[1] - mn[1]) * math.sin(el)
        feld = max(breit / 0.86 / 0.75, hoch / 0.76)
        abstand = feld * 100 / 36
        k.location = ziel + richtung * abstand
        k.data.dof.focus_distance = abstand - (mx[1] - mn[1]) * 0.25
        k.data.shift_y = 0.02
        s.view_settings.exposure = 0.55
        for o in bpy.data.objects:
            if o.name == "Sonne":  # fuer die Karten etwas mehr von vorn
                o.rotation_euler = Vector((0.55, 0.45, -0.7)).to_track_quat("-Z", "Y").to_euler()
        bild = Image.open(sz.rendern(f"td-karte-{name}")).convert("RGB")
        bild.resize((round(240 * args.groesse), round(320 * args.groesse)), Image.LANCZOS).save(
            sz.WORK / f"td-karte-{name}-k.png")
    blatt = Image.new("RGB", (round(720 * args.groesse), round(640 * args.groesse)))
    for i, (name, _) in enumerate(KARTEN):
        blatt.paste(Image.open(sz.WORK / f"td-karte-{name}-k.png"),
                    (round(240 * args.groesse) * (i % 3), round(320 * args.groesse) * (i // 3)))
    blatt.save(sz.WORK / "td-karten.png")
    sz.als_bild(blatt, BILDER / "karten.avif", 92, 75)


# ---------------------------------------------------------------- Vorschaubild
def bild_vorschau(args):
    s = szene(720, 540, args, transparent=False, samples=128)
    tische()
    bretter()
    pflaster()
    troedel()
    netze = figur("elefant")
    drehe(netze, "elefant", 4.6)
    for o in netze:
        o.location = (14.0, 60.5, BRETT_Z)
    for x, y, r in ((8.0, 49.0, 0.4), (15.5, 46.0, 7.6), (21.5, 52.0, 7.3)):
        ente = figur("ente")
        drehe(ente, "ente", r)
        for o in ente:
            o.location = (x, y, 0)
    wecker = uhr("wecker")
    for o in wecker:
        o.location = (21.0, 80.0, 0)
        o.rotation_euler = (0, 0, math.radians(10))
    s.view_settings.exposure = 0.4
    ziel = (15.0, 58.0, 4.0)
    sz.kamera_persp((38.0, 2.0, 30.0), ziel, brennweite=74, blende=3.0, schaerfe=(14.0, 57.0, 6.0))
    bild = Image.open(sz.rendern("td-vorschau")).convert("RGB")
    sz.als_bild(bild, BILDER / "vorschau.avif", 92, 45)


# ---------------------------------------------------------------- Masse
def masse_json():
    def lies(name):
        return json.loads((sz.WORK / f"td-{name}.json").read_text())

    hoch = lambda cm: round(cm * PPCM * COS, 2)
    daten = {
        "massstab": {"pxJeFach": PXF, "pxJeFachTiefe": round(PXF * SIN, 4), "pxJeFachHoehe": round(PXF * COS, 4),
                     "cmJeFach": FACH, "kameraGrad": NEIGUNG},
        "buehne": {"datei": "buehne.avif", "breite": BREITE, "hoehe": HOEHE, "x0": X0, "y0": round(Y0, 2),
                   "formel": "px = x0 + x * pxJeFach; py = y0 - y * pxJeFachTiefe - z * pxJeFachHoehe "
                             "(x, y, z in Faechern, y = 0 unten beim Spieler)"},
        "hoehen": {"brett": hoch(BRETT_Z), "scheibe": hoch(SCHEIBE_Z),
                   "erklaerung": "um so viele Bildpunkte hoeher zeichnen: auf dem Brett (y 14,2 bis 17,8) "
                                 "die Figur samt Scheibe, auf einer Scheibe die Figur selbst"},
        "fusspunkt": "fx/fy: Punkt am Boden unter der Mitte, in Pixeln ab linker oberer Ecke des Ausschnitts",
        "blickrichtungen": ["oben", "oben-rechts", "rechts", "unten-rechts", "unten", "unten-links", "links",
                            "oben-links"],
        "figuren": {"datei": "figuren.avif", "teile": lies("figuren"),
                    "falle": "Bild 0 gespannt, Bild 1 zugeschnappt; Namen: elefant, pferd, ente, katze, kanone, falle"},
        "scheiben": {"datei": "scheiben.avif", "durchmesserFach": list(SCHEIBEN), "teile": lies("scheiben")},
        "uhren": {"datei": "uhren.avif", "teile": lies("uhren"), "reihenfolge": "Bild 0 steht, Bild 1 umgefallen"},
        "kugel": {"datei": "kugel.webp", **lies("kugel")},
        "karten": {"datei": "karten.avif", "breite": 240, "hoehe": 320,
                   "teile": {n: {"x": 240 * (i % 3), "y": 320 * (i // 3)} for i, (n, _) in enumerate(KARTEN)}},
        "vorschau": {"datei": "vorschau.avif", "breite": 720, "hoehe": 540},
    }
    sz.masse_schreiben("troedelschlacht", daten)


# ---------------------------------------------------------------- Montage zur Pruefung
UHREN = (("wecker", 3.5, 6.5), ("wecker", 14.5, 6.5), ("tischuhr", 9, 2.5))
# (Figur, x, y, Richtung, Seite)
AUFBAU = (("elefant", 3.5, 13.2, 0, 0), ("ente", 13.6, 11.4, 0, 0), ("ente", 15.2, 11.0, 0, 0),
          ("ente", 14.3, 12.6, 0, 0), ("ente", 15.6, 12.8, 1, 0), ("katze", 6.6, 9.2, 7, 0),
          ("kanone", 11.0, 8.0, 0, 0), ("pferd", 14.5, 16.0, 4, 1), ("katze", 3.5, 19.6, 4, 1),
          ("elefant", 14.5, 22.0, 4, 1), ("pferd", 6.5, 18.8, 5, 1), ("kanone", 8.0, 24.0, 4, 1),
          ("ente", 3.0, 22.4, 3, 1), ("ente", 4.4, 23.0, 5, 1), ("falle", 9.0, 12.0, 0, 0),
          ("falle", 11.5, 20.5, 1, 1))


def aus(blatt, r):
    return blatt.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))


def spielbild():
    """Die Buehne in voller Groesse mit Uhren, Scheiben und Figuren, wie im Spiel."""
    m = json.loads((BILDER / "masse.json").read_text())
    bild = Image.open(BILDER / "buehne.avif").convert("RGBA")
    if bild.width != BREITE:
        bild = bild.resize((BREITE, HOEHE), Image.LANCZOS)
    blaetter = {n: Image.open(BILDER / (f"{n}.webp" if n == "kugel" else f"{n}.avif")).convert("RGBA")
                for n in ("figuren", "scheiben", "uhren", "kugel")}
    k = m["massstab"]

    def ort(x, y):
        return m["buehne"]["x0"] + x * k["pxJeFach"], m["buehne"]["y0"] - y * k["pxJeFachTiefe"]

    def lege(blatt, r, px, py):
        bild.alpha_composite(aus(blatt, r), (round(px - r["fx"]), round(py - r["fy"])))

    dinge = [(n, x, y, 0, s) for s in (0, 1) for n, x, y in UHREN for y in [32 - y if s else y]]
    dinge = sorted(dinge + list(AUFBAU), key=lambda d: -d[2])
    for name, x, y, i, seite in dinge:
        px, py = ort(x, y)
        py -= m["hoehen"]["brett"] if 14.2 < y < 17.8 else 0
        nr = {"ente": 0, "wecker": 2, "tischuhr": 3}.get(name, 1)
        lege(blaetter["scheiben"], m["scheiben"]["teile"]["spieler" if seite == 0 else "gegner"][nr], px, py)
        py -= m["hoehen"]["scheibe"]
        if name in ("wecker", "tischuhr"):
            fall = 1 if (name, x, seite) == ("wecker", 14.5, 1) else 0
            lege(blaetter["uhren"], m["uhren"]["teile"][name][fall], px, py)
        else:
            lege(blaetter["figuren"], m["figuren"]["teile"][name][i if name != "falle" else seite], px, py)
    px, py = ort(11.0, 11.0)
    k_ = m["kugel"]
    bild.alpha_composite(blaetter["kugel"], (round(px - k_["fx"]), round(py - k_["fy"])))
    return bild, m


def kartenreihe(m, breite, abstand):
    blatt = Image.open(BILDER / "karten.avif").convert("RGB")
    karten = []
    for name, _ in KARTEN:
        t = m["karten"]["teile"][name]
        karten.append(blatt.crop((t["x"], t["y"], t["x"] + 240, t["y"] + 320)).resize(
            (breite, round(breite * 4 / 3)), Image.LANCZOS))
    reihe = Image.new("RGB", (6 * breite + 5 * abstand, round(breite * 4 / 3)), (28, 25, 22))
    for i, k in enumerate(karten):
        reihe.paste(k, (i * (breite + abstand), 0))
    return reihe


def montage(ordner):
    ordner = Path(ordner)
    ordner.mkdir(parents=True, exist_ok=True)
    bild, m = spielbild()
    bild.convert("RGB").save(ordner / "montage-voll.png")
    # hochkant: 390 px breit = 19 Faecher, Dichte 2
    s = 780 / (19 * PXF)
    links, rechts = X0 - 0.5 * PXF, X0 + 18.5 * PXF
    mitte = Y0 - 16 * PXF * SIN
    halb = min(700, mitte, HOEHE - mitte)
    ganz = bild.crop((round(links), round(mitte - halb), round(rechts), round(mitte + halb)))
    ganz = ganz.resize((780, round(2 * halb * s)), Image.LANCZOS)
    hoch = Image.new("RGB", (780, 1600), (28, 25, 22))
    hoch.paste(ganz.convert("RGB"), (0, 0))
    hoch.paste(kartenreihe(m, 122, 8), (4, 1600 - 172))
    hoch.save(ordner / "montage-hoch.png")
    # quer: 1280 x 800, Buehne fuellt die Breite, Karten darunter
    s = 1280 / BREITE
    voll = bild.resize((1280, round(HOEHE * s)), Image.LANCZOS)
    quer = Image.new("RGB", (1280, voll.height + 140), (28, 25, 22))
    quer.paste(voll.convert("RGB"), (0, 0))
    reihe = kartenreihe(m, 96, 10)
    quer.paste(reihe, ((1280 - reihe.width) // 2, voll.height + 6))
    quer.save(ordner / "montage-quer.png")
    gesamt = sum(p.stat().st_size for p in BILDER.iterdir() if p.suffix in (".avif", ".webp"))
    print(f"Bilder zusammen {gesamt / 1000:.0f} KB")


def main():
    teile = ["buehne", "figuren", "scheiben", "uhren", "karten", "kugel", "vorschau", "masse", "montage"]
    p = argparse.ArgumentParser()
    p.add_argument("teile", nargs="*", default=teile, help=" ".join(teile))
    p.add_argument("--groesse", type=float, default=1.0)
    p.add_argument("--samples", type=int, default=128)
    p.add_argument("--montage-ordner", default=str(sz.WORK))
    args = p.parse_args()
    for teil in args.teile:
        if teil == "masse":
            masse_json()
        elif teil == "montage":
            montage(args.montage_ordner)
        elif teil == "zusammen":
            zusammen(args)
        else:
            globals()[f"bild_{teil}"](args)
        print("fertig:", teil, flush=True)


if __name__ == "__main__":
    main()
