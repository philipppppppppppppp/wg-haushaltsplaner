"""Vorschaubild fuer Schere, Stein, Papier: Schneiderschere, Flusskiesel, zerknittertes Blatt.

Schere, Kiesel und Blatt sind selbst modelliert. Aufruf: python ssp.py [--groesse 0.5] [--samples 48]
"""
import math
import random

import bpy  # vor bmesh: erst bpy macht das Modul verfuegbar
import bmesh
from mathutils import Vector, noise
from mathutils.geometry import delaunay_2d_cdt, intersect_point_tri_2d
from PIL import Image

import szene as sz


def _catmull(punkte, schritte=10, zu=False):
    n = len(punkte)
    aus = []
    for i in range(n if zu else n - 1):
        p = [Vector(punkte[(i + k) % n] if zu else punkte[min(max(i + k, 0), n - 1)]) for k in (-1, 0, 1, 2)]
        for s in range(schritte):
            t = s / schritte
            aus.append(0.5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t
                              + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3))
    if not zu:
        aus.append(Vector(punkte[-1]))
    return aus


def _band(name, punkte, radien, mat, zu=False, flach=0.75):
    """Rundstab entlang einer Kurve, in z etwas abgeflacht."""
    kurve = bpy.data.curves.new(name, "CURVE")
    kurve.dimensions = "3D"
    kurve.bevel_depth = 1.0
    kurve.bevel_resolution = 8
    kurve.use_fill_caps = True
    linie = _catmull(punkte, 12, zu)
    spline = kurve.splines.new("POLY")
    spline.points.add(len(linie) - 1)
    for i, (p, ziel) in enumerate(zip(linie, spline.points)):
        ziel.co = (p.x, p.y, 0, 1)
        f = i / max(1, len(linie) - 1) * (len(radien) - 1)
        a = min(int(f), len(radien) - 2) if len(radien) > 1 else 0
        ziel.radius = radien[a] + (radien[min(a + 1, len(radien) - 1)] - radien[a]) * (f - a)
    spline.use_cyclic_u = zu
    kurve.materials.append(mat)
    o = bpy.data.objects.new(name, kurve)
    o.scale.z = flach
    bpy.context.scene.collection.objects.link(o)
    return o


def schere(ort, drehung):
    """Zwei gekreuzte Haelften, Drehpunkt im Ursprung, Spitzen nach +x."""
    stahl = sz.material("Stahl", farbe=(0.50, 0.49, 0.47), metall=1.0, rauheit=0.3, kratzer=0.6,
                        flecken=0.25, saat=2)
    schliff = sz.material("Schliff", farbe=(0.62, 0.61, 0.59), metall=1.0, rauheit=0.2, saat=3)
    lack = sz.material("Lack", farbe=(0.012, 0.011, 0.01), rauheit=0.26, kratzer=0.5, saat=4)
    wurzel = bpy.data.objects.new("Schere", None)
    bpy.context.scene.collection.objects.link(wurzel)
    wurzel.location = ort
    wurzel.rotation_euler.z = drehung
    for seite, z in ((1, 0.36), (-1, 0.63)):
        halb = bpy.data.objects.new("Haelfte", None)
        bpy.context.scene.collection.objects.link(halb)
        halb.parent = wurzel
        halb.location.z = z
        halb.rotation_euler.z = seite * math.radians(10)
        m = lambda pts: [(x, y * seite) for x, y in pts]
        ruecken = _catmull(m([(10.6, 0.02), (8.0, 0.62), (4.5, 0.96), (1.2, 1.05), (-0.2, 0.85)]), 8)
        umriss = [(p.x, p.y) for p in ruecken]
        umriss += m([(-1.0, 0.35), (-0.9, -0.45), (0.3, -0.35), (1.3, -0.04), (10.4, -0.04)])
        if seite < 0:  # gespiegelt: Umlaufsinn wieder gegen den Uhrzeiger
            umriss.reverse()
        blatt = sz.prisma("Blatt", umriss, -0.12, 0.12, stahl, fase=0.07, kachel=8)
        blatt.parent = halb
        grat = m([(10.3, 0.02), (1.4, 0.04), (1.4, 0.42), (5.5, 0.34)])
        if seite < 0:
            grat.reverse()
        fase = sz.prisma("Schneide", grat, 0.11, 0.128, schliff, fase=0.006, kachel=8)
        fase.parent = halb
        hals = _band("Hals", m([(-0.4, 0.22), (-2.2, -0.35), (-3.7, -1.05), (-4.5, -1.45)]),
                     [0.5, 0.36, 0.33, 0.36], lack, flach=0.55)
        hals.parent = halb
        gross = 1.0 if seite > 0 else 0.86  # Daumen- und Fingerauge verschieden gross
        mx, my = -6.0, -2.25
        ring = [(mx + gross * 1.85 * math.cos(a) * 1.0 - gross * 0.35 * math.sin(a),
                 my + gross * 1.25 * math.sin(a) + gross * 0.55 * math.cos(a))
                for a in (i * math.tau / 10 for i in range(10))]
        auge = _band("Auge", m(ring), [0.34, 0.34], lack, zu=True, flach=0.72)
        auge.parent = halb
    schraube = bpy.data.meshes.new("Schraube")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=48, radius1=0.42, radius2=0.42, depth=0.34, cap_ends=True)
    bm.to_mesh(schraube)
    bm.free()
    schraube.materials.append(schliff)
    kopf = bpy.data.objects.new("Schraube", schraube)
    kopf.location = (0, 0, 0.75)
    b = kopf.modifiers.new("Fase", "BEVEL")
    b.width, b.segments = 0.09, 3
    kopf.parent = wurzel
    bpy.context.scene.collection.objects.link(kopf)
    schlitz = sz.quader("Schlitz", 0.6, 0.09, 0.04, lack, ort=(0, 0, 0.90))
    schlitz.rotation_euler.z = 0.7
    schlitz.parent = wurzel


def sprenkel(mat, skala, dunkel, hell):
    """Koerner im Gestein: feines Rauschen auf der Helligkeit."""
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    ko = nt.nodes.new("ShaderNodeTexCoord")
    korn = nt.nodes.new("ShaderNodeTexNoise")
    korn.inputs["Scale"].default_value = skala
    korn.inputs["Detail"].default_value = 3
    nt.links.new(ko.outputs["Object"], korn.inputs["Vector"])
    bereich = nt.nodes.new("ShaderNodeMapRange")
    for name, wert in (("From Min", 0.38), ("From Max", 0.62), ("To Min", dunkel), ("To Max", hell)):
        bereich.inputs[name].default_value = wert
    nt.links.new(korn.outputs["Fac"], bereich.inputs["Value"])
    hs = nt.nodes.new("ShaderNodeHueSaturation")
    nt.links.new(bsdf.inputs["Base Color"].links[0].from_socket, hs.inputs["Color"])
    nt.links.new(bereich.outputs["Result"], hs.inputs["Value"])
    nt.links.new(hs.outputs["Color"], bsdf.inputs["Base Color"])


def kiesel(ort):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    for v in bm.verts:
        n = v.co.normalized()
        d = 1 + 0.2 * noise.noise(n * 1.1 + Vector((3, 1, 7))) + 0.05 * noise.noise(n * 3.0) \
            + 0.008 * noise.noise(n * 11.0)
        v.co = Vector((n.x * 3.3, n.y * 2.55, n.z * 1.7)) * d
    tief = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= tief * 0.93
        v.co.z = max(v.co.z, 0)
    mesh = bpy.data.meshes.new("Kiesel")
    bm.to_mesh(mesh)
    bm.free()
    for f in mesh.polygons:
        f.use_smooth = True
    sz.uv_wuerfel(mesh, 9.0)
    k = sz.ambientcg("Marble012")  # feine Adern wie im Flusskiesel
    mat = sz.material("Kiesel", {"diff": k["diff"]}, hsv=(0.5, 0.5, 0.62), toenung=(0.8, 0.74, 0.66),
                      rauheit=0.55, flecken=0.4, saat=6)
    sprenkel(mat, 6.5, 0.55, 1.5)
    mesh.materials.append(mat)
    o = bpy.data.objects.new("Kiesel", mesh)
    o.location = ort
    o.rotation_euler.z = 0.5
    bpy.context.scene.collection.objects.link(o)


def _falten(breite, hoehe, anzahl, hub, saat):
    """Stueckweise ebene Hoehe ueber einer zufaelligen Dreiecksteilung: scharfe Knicke."""
    z = random.Random(saat)
    punkte = [Vector((x, y)) for x in (-breite, 0, breite) for y in (-hoehe, 0, hoehe)]
    punkte += [Vector((z.uniform(-1, 1) * breite * 0.62, z.uniform(-1, 1) * hoehe * 0.62))
               for _ in range(anzahl)]
    ecken, _, dreiecke, *_ = delaunay_2d_cdt(punkte, [], [], 0, 1e-6)
    werte = [z.uniform(-hub, hub) for _ in ecken]

    def bei(p):
        for d in dreiecke:
            a, b, c = (ecken[i] for i in d)
            if intersect_point_tri_2d(p, a, b, c):
                det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y)
                u = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / det
                v = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / det
                return u * werte[d[0]] + v * werte[d[1]] + (1 - u - v) * werte[d[2]]
        return 0.0

    return bei


def blatt(ort, drehung, breite=13.0, hoehe=17.0, nx=170, ny=220):
    """Kariertes Blatt, einmal zerknuellt und wieder glatt gestrichen."""
    grob = _falten(breite, hoehe, 22, 0.6, 11)
    fein = _falten(breite, hoehe, 110, 0.17, 12)
    knitter = _falten(breite, hoehe, 500, 0.045, 13)
    punkte = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            p = Vector(((i / nx - 0.5) * breite, (j / ny - 0.5) * hoehe))
            punkte.append((p.x, p.y, grob(p) + fein(p) + knitter(p)))
    tief = min(p[2] for p in punkte)
    punkte = [(x, y, z - tief + 0.02) for x, y, z in punkte]
    flaechen = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
                for j in range(ny) for i in range(nx)]
    k = sz.ambientcg("Paper001")
    mat = sz.material("Papier", {"nor": k["nor"]}, farbe=(0.74, 0.72, 0.66), rauheit=0.75,
                      normal=0.5, saat=8)
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    uv = nt.nodes.new("ShaderNodeTexCoord")
    trenn = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs["Object"], trenn.inputs[0])
    linien = None
    for achse in ("X", "Y"):  # Karos mit 5 mm, als Linien von 0,3 mm
        m = nt.nodes.new("ShaderNodeMath")
        m.operation = "PINGPONG"
        m.inputs[1].default_value = 0.25
        nt.links.new(trenn.outputs[achse], m.inputs[0])
        g = nt.nodes.new("ShaderNodeMath")
        g.operation = "LESS_THAN"
        g.inputs[1].default_value = 0.016
        nt.links.new(m.outputs[0], g.inputs[0])
        if linien is None:
            linien = g.outputs[0]
        else:
            zus = nt.nodes.new("ShaderNodeMath")
            zus.operation = "MAXIMUM"
            nt.links.new(linien, zus.inputs[0])
            nt.links.new(g.outputs[0], zus.inputs[1])
            linien = zus.outputs[0]
    misch = nt.nodes.new("ShaderNodeMix")
    misch.data_type = "RGBA"
    misch.inputs["A"].default_value = (0.74, 0.72, 0.66, 1)
    misch.inputs["B"].default_value = (0.36, 0.48, 0.62, 1)
    nt.links.new(linien, misch.inputs["Factor"])
    nt.links.new(misch.outputs["Result"], bsdf.inputs["Base Color"])
    o = sz.objekt("Blatt", punkte, flaechen, mat, ort=ort, kachel=10.0)
    o.rotation_euler.z = drehung


def main():
    args = sz.argumente(["vorschau"])
    random.seed(2)
    sz.neue_szene(720, 540, args)
    sz.licht(welt=0.6, flaeche=1.25, hoehe=40)
    sz.tisch(versatz=(0.71, 0.44), wert=1.15)
    blatt((-5.6, 5.4, 0), math.radians(17))
    kiesel((8.2, 4.2, 0))
    schere((2.4, -6.4, 0), math.radians(22))
    bpy.context.scene.view_settings.exposure = 0.3
    sz.kamera_persp((5.4, -44, 46), (0.4, -0.9, 0.4), brennweite=72, blende=2.8, schaerfe=(1, -3, 1))
    pfad = sz.rendern("ssp-vorschau")
    sz.als_webp(Image.open(pfad).convert("RGB"), sz.SPIELE / "ssp/bilder/vorschau.webp", 82, 45)


if __name__ == "__main__":
    main()
