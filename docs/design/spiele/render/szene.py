"""Gemeinsame Szene der Minispiel-Bilder: Assets laden, Licht, Kamera, Material, Ausgabe.

Einheit in Blender: 1 = 1 cm. Ablage von Assets und Zwischenbildern: $SPIELE_RENDER
(Vorgabe /home/user/render).
"""
import argparse
import json
import math
import os
import random
import urllib.request
import zipfile
from pathlib import Path

import bpy
import numpy
from mathutils import Vector
from PIL import Image

import bildformat

ABLAGE = Path(os.environ.get("SPIELE_RENDER", "/home/user/render"))
ASSETS = ABLAGE / "assets"
WORK = ABLAGE / "work"
REPO = Path(__file__).resolve().parents[4]
SPIELE = REPO / "client/src/components/duel/games"
HDRI = "brown_photostudio_02"
TISCH = "oak_veneer_01"


# ---------------------------------------------------------------- Assets
def _hole(url, ziel):
    ziel = Path(ziel)
    if ziel.exists() and ziel.stat().st_size:
        return ziel
    ziel.parent.mkdir(parents=True, exist_ok=True)
    anfrage = urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})
    tmp = ziel.with_name(ziel.name + ".teil")
    with urllib.request.urlopen(anfrage, timeout=300) as antwort, open(tmp, "wb") as datei:
        datei.write(antwort.read())
    tmp.rename(ziel)
    return ziel


def _dateien(asset):
    ziel = _hole(f"https://api.polyhaven.com/files/{asset}", ASSETS / asset / "files.json")
    return json.loads(ziel.read_text())


def hdri(asset=HDRI, res="2k"):
    url = _dateien(asset)["hdri"][res]["hdr"]["url"]
    return _hole(url, ASSETS / asset / url.rsplit("/", 1)[1])


def polyhaven_textur(asset, res="2k"):
    daten = _dateien(asset)
    karten = {}
    for name, schluessel in (("diff", "Diffuse"), ("rough", "Rough"), ("nor", "nor_gl")):
        url = daten[schluessel][res]["jpg"]["url"]
        karten[name] = _hole(url, ASSETS / asset / url.rsplit("/", 1)[1])
    return karten


def ambientcg(asset):
    ordner = ASSETS / asset
    archiv = _hole(f"https://ambientcg.com/get?file={asset}_2K-JPG.zip", ordner / "a.zip")
    with zipfile.ZipFile(archiv) as z:
        for name in z.namelist():
            if name.endswith(".jpg") and not (ordner / Path(name).name).exists():
                (ordner / Path(name).name).write_bytes(z.read(name))
    karten = {}
    for name, teil in (("diff", "Color"), ("rough", "Roughness"), ("nor", "NormalGL")):
        pfad = ordner / f"{asset}_2K-JPG_{teil}.jpg"
        if pfad.exists():
            karten[name] = pfad
    return karten


def polyhaven_modell(asset, res="2k"):
    """Laedt die glTF-Fassung samt Beilagen und gibt den Pfad der .gltf zurueck."""
    eintrag = _dateien(asset)["gltf"][res]["gltf"]
    ordner = ASSETS / asset / res
    haupt = _hole(eintrag["url"], ordner / eintrag["url"].rsplit("/", 1)[1])
    for rel, info in eintrag.get("include", {}).items():
        if ".." in Path(rel).parts or Path(rel).is_absolute():
            raise ValueError(f"Unerwarteter Pfad: {rel}")
        _hole(info["url"], ordner / rel)
    return haupt


# ---------------------------------------------------------------- Aufruf
def argumente(teile, samples=256):
    p = argparse.ArgumentParser()
    p.add_argument("teile", nargs="*", default=teile, help=" ".join(teile))
    p.add_argument("--groesse", type=float, default=1.0, help="Faktor zur Endgroesse")
    p.add_argument("--samples", type=int, default=samples)
    return p.parse_args()


# ---------------------------------------------------------------- Szene
def neue_szene(breite, hoehe, args, transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = args.samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces = 8
    c.sample_clamp_indirect = 8.0
    s.render.threads_mode = "FIXED"
    s.render.threads = 4
    s.render.use_persistent_data = True
    s.render.resolution_x = round(breite * args.groesse)
    s.render.resolution_y = round(hoehe * args.groesse)
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    return s


def _fensterwinkel(bild):
    """Azimut (rad) des hellsten Bereichs oberhalb des Horizonts im HDRI."""
    breite, hoehe = bild.size
    pixel = numpy.empty(breite * hoehe * 4, dtype=numpy.float32)
    bild.pixels.foreach_get(pixel)
    lum = pixel.reshape(hoehe, breite, 4)[..., :3] @ numpy.array([0.21, 0.72, 0.07], numpy.float32)
    lum = lum[hoehe // 2 : int(hoehe * 0.85)]  # Zeile 0 ist unten
    hell = numpy.where(lum >= numpy.quantile(lum, 0.975), numpy.minimum(lum, 20), 0).sum(axis=0)
    # Blender: u = 0.5 - atan2(y, x) / (2 pi)
    a = (0.5 - numpy.arange(breite) / breite) * 2 * math.pi
    return math.atan2(float(hell @ numpy.sin(a)), float(hell @ numpy.cos(a)))


def licht(welt=0.62, flaeche=1.6, azimut=135.0, hoehe=46.0, abstand=90.0, groesse=24.0):
    """Fensterlicht von links oben: HDRI passend gedreht und ein weiches Flaechenlicht."""
    s = bpy.context.scene
    w = bpy.data.worlds.new("Welt")
    s.world = w
    nt = w.node_tree
    nt.nodes.clear()
    bild = bpy.data.images.load(str(hdri()))
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bild
    koord = nt.nodes.new("ShaderNodeTexCoord")
    dreh = nt.nodes.new("ShaderNodeMapping")
    dreh.inputs["Rotation"].default_value[2] = _fensterwinkel(bild) - math.radians(azimut)
    hg = nt.nodes.new("ShaderNodeBackground")
    hg.inputs["Strength"].default_value = welt
    aus = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(koord.outputs["Generated"], dreh.inputs["Vector"])
    nt.links.new(dreh.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], hg.inputs["Color"])
    nt.links.new(hg.outputs["Background"], aus.inputs["Surface"])
    lampe = bpy.data.lights.new("Fenster", "AREA")
    lampe.size = groesse
    lampe.energy = flaeche * 3.2 * abstand**2
    lampe.color = (1.0, 0.95, 0.88)
    o = bpy.data.objects.new("Fenster", lampe)
    s.collection.objects.link(o)
    az, el = math.radians(azimut), math.radians(hoehe)
    o.location = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))) * abstand
    o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()


def kamera_ortho(breite_cm, ziel=(0, 0, 0), neigung=90.0):
    """neigung: Grad ueber der Tischflaeche, 90 = senkrecht von oben. breite_cm = Bildbreite."""
    s = bpy.context.scene
    k = bpy.data.cameras.new("Kamera")
    k.type = "ORTHO"
    k.ortho_scale = breite_cm
    k.sensor_fit = "HORIZONTAL"
    o = bpy.data.objects.new("Kamera", k)
    s.collection.objects.link(o)
    el = math.radians(neigung)
    o.location = Vector(ziel) + Vector((0, -math.cos(el), math.sin(el))) * 200
    o.rotation_euler = (math.radians(90 - neigung), 0, 0)
    s.camera = o
    bpy.context.view_layer.update()
    return o


def kamera_persp(ort, ziel, brennweite=70.0, blende=2.8, schaerfe=None):
    s = bpy.context.scene
    k = bpy.data.cameras.new("Kamera")
    k.lens = brennweite
    o = bpy.data.objects.new("Kamera", k)
    s.collection.objects.link(o)
    o.location = ort
    richtung = Vector(ziel) - Vector(ort)
    o.rotation_euler = richtung.to_track_quat("-Z", "Y").to_euler()
    k.dof.use_dof = True
    k.dof.focus_distance = (Vector(schaerfe or ziel) - Vector(ort)).length
    # Blender rechnet in Metern; 1 Einheit ist hier 1 cm, deshalb Blendenzahl durch 100.
    k.dof.aperture_fstop = blende / 100.0
    s.camera = o
    bpy.context.view_layer.update()
    return o


# ---------------------------------------------------------------- Material
def material(name, karten=None, farbe=(0.5, 0.5, 0.5), rauheit=0.5, hsv=(0.5, 1.0, 1.0),
             toenung=None, rauheit_mal=1.0, rauheit_plus=0.0, normal=1.0, metall=0.0,
             lack=0.0, kratzer=0.0, flecken=0.0, saat=0):
    """Principled-Material. UVs sind in Texturkacheln angegeben (siehe uv_wuerfel)."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = metall
    bsdf.inputs["Coat Weight"].default_value = lack
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    karten = karten or {}

    def bild(pfad, daten):
        k = n.new("ShaderNodeTexImage")
        k.image = bpy.data.images.load(str(pfad), check_existing=True)
        if daten:
            k.image.colorspace_settings.name = "Non-Color"
        return k

    def mathe(op, a, b):
        k = n.new("ShaderNodeMath")
        k.operation = op
        for i, w in enumerate((a, b)):
            if isinstance(w, (int, float)):
                k.inputs[i].default_value = w
            else:
                l.new(w, k.inputs[i])
        return k.outputs[0]

    def rauschen(skala, detail, streck=(1, 1, 1)):
        k = n.new("ShaderNodeTexNoise")
        k.inputs["Scale"].default_value = skala
        k.inputs["Detail"].default_value = detail
        t = n.new("ShaderNodeTexCoord")
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Location"].default_value = (saat * 7.3, saat * 3.1, saat * 5.7)
        mp.inputs["Scale"].default_value = streck
        l.new(t.outputs["Object"], mp.inputs["Vector"])
        l.new(mp.outputs["Vector"], k.inputs["Vector"])
        return k.outputs["Fac"]

    def bereich(wert, von, bis, nach0=0.0, nach1=1.0):
        k = n.new("ShaderNodeMapRange")
        for schluessel, w in (("From Min", von), ("From Max", bis), ("To Min", nach0), ("To Max", nach1)):
            k.inputs[schluessel].default_value = w
        l.new(wert, k.inputs["Value"])
        return k.outputs["Result"]

    def misch(a, b, faktor, art="MIX"):
        k = n.new("ShaderNodeMix")
        k.data_type = "RGBA"
        k.blend_type = art
        for eingang, w in ((k.inputs["A"], a), (k.inputs["B"], b)):
            if isinstance(w, tuple):
                eingang.default_value = (*w, 1)
            else:
                l.new(w, eingang)
        if isinstance(faktor, (int, float)):
            k.inputs["Factor"].default_value = faktor
        else:
            l.new(faktor, k.inputs["Factor"])
        return k.outputs["Result"]

    if "diff" in karten:
        hs = n.new("ShaderNodeHueSaturation")
        hs.inputs["Hue"].default_value = hsv[0]
        hs.inputs["Saturation"].default_value = hsv[1]
        hs.inputs["Value"].default_value = hsv[2]
        l.new(bild(karten["diff"], False).outputs["Color"], hs.inputs["Color"])
        grund = hs.outputs["Color"]
    else:
        rgb = n.new("ShaderNodeRGB")
        rgb.outputs[0].default_value = (*farbe, 1)
        grund = rgb.outputs[0]
    if toenung:
        grund = misch(grund, toenung, 1.0, "MULTIPLY")
    if flecken:
        fl = bereich(rauschen(0.55, 4), 0.35, 0.7, 1 - flecken, 1 + flecken * 0.4)
        k = n.new("ShaderNodeHueSaturation")
        l.new(grund, k.inputs["Color"])
        l.new(fl, k.inputs["Value"])
        grund = k.outputs["Color"]
    if "rough" in karten:
        r = mathe("ADD", mathe("MULTIPLY", bild(karten["rough"], True).outputs["Color"], rauheit_mal), rauheit_plus)
    else:
        r = bereich(rauschen(1.3, 5), 0.3, 0.7, rauheit * 0.75, rauheit * 1.25)
    if kratzer:
        striche = None
        for i, streck in enumerate(((1, 38, 1), (31, 0.8, 1), (14, 22, 1))):
            st = bereich(rauschen(0.9 + i * 0.31, 1, streck), 0.69, 0.72)
            maske = bereich(rauschen(0.7, 2, (1.7 + i, 1.3, 1)), 0.5, 0.62)
            st = mathe("MULTIPLY", st, maske)
            striche = st if striche is None else mathe("MAXIMUM", striche, st)
        r = mathe("ADD", r, mathe("MULTIPLY", striche, 0.3 * kratzer))
        grund = misch(grund, misch(grund, (0.75, 0.7, 0.62), 0.12), mathe("MULTIPLY", striche, kratzer))
    l.new(grund, bsdf.inputs["Base Color"])
    l.new(r, bsdf.inputs["Roughness"])
    if "nor" in karten and normal:
        nm = n.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = normal
        l.new(bild(karten["nor"], True).outputs["Color"], nm.inputs["Color"])
        l.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ---------------------------------------------------------------- Geometrie
def uv_wuerfel(mesh, kachel, versatz=(0, 0), drehung=0.0):
    """Ebene Abwicklung je Flaeche; kachel = Kantenlaenge der Textur in cm."""
    ebene = mesh.uv_layers.new(name="UVMap") if not mesh.uv_layers else mesh.uv_layers[0]
    c, s = math.cos(drehung), math.sin(drehung)
    for f in mesh.polygons:
        nx, ny, nz = (abs(v) for v in f.normal)
        for li in f.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            if nz >= nx and nz >= ny:
                u, v = co.x, co.y
            elif nx >= ny:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            ebene.data[li].uv = ((u * c - v * s) / kachel + versatz[0], (u * s + v * c) / kachel + versatz[1])


def objekt(name, punkte, flaechen, mat=None, ort=(0, 0, 0), fase=0.0, kachel=20.0,
           versatz=None, drehung=0.0, segmente=3):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(punkte, [], flaechen)
    mesh.update()
    uv_wuerfel(mesh, kachel, versatz or (random.random(), random.random()), drehung)
    if mat:
        mesh.materials.append(mat)
    o = bpy.data.objects.new(name, mesh)
    o.location = ort
    bpy.context.scene.collection.objects.link(o)
    if fase:
        for f in mesh.polygons:
            f.use_smooth = True
        b = o.modifiers.new("Fase", "BEVEL")
        b.width = fase
        b.segments = segmente
        b.limit_method = "ANGLE"
        b.harden_normals = True
    return o


def prisma(name, umriss, z0, z1, mat=None, **kw):
    """Senkrechtes Prisma ueber einem Vieleck (gegen den Uhrzeigersinn)."""
    n = len(umriss)
    punkte = [(x, y, z0) for x, y in umriss] + [(x, y, z1) for x, y in umriss]
    flaechen = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    flaechen += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return objekt(name, punkte, flaechen, mat, **kw)


def quader(name, sx, sy, sz, mat=None, ort=(0, 0, 0), **kw):
    """Quader, Ursprung in der Mitte der Unterseite."""
    umriss = [(-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2)]
    return prisma(name, umriss, 0, sz, mat, ort=ort, **kw)


def faenger(z=0.0, kante=400.0):
    o = quader("Faenger", kante, kante, 0.1, ort=(0, 0, z - 0.1))
    o.is_shadow_catcher = True
    return o


def tisch(breite=160.0, hoehe=160.0, z=0.0, versatz=(0.13, 0.31), drehung=math.radians(90), wert=1.25):
    """Helle Eichenplatte; die Oberseite liegt bei z."""
    mat = material("Tisch", polyhaven_textur(TISCH, "4k"), hsv=(0.5, 0.8, wert * 1.2),
                   rauheit_mal=0.95, rauheit_plus=0.02, normal=0.8, kratzer=0.15, flecken=0.1)
    return quader("Tisch", breite, hoehe, 2.0, mat, ort=(0, 0, z - 2.0), kachel=80.0,
                  versatz=versatz, drehung=drehung, fase=0.3)


# ---------------------------------------------------------------- Ausgabe
def rendern(name):
    WORK.mkdir(parents=True, exist_ok=True)
    pfad = WORK / f"{name}.png"
    bpy.context.scene.render.filepath = str(pfad)
    bpy.ops.render.render(write_still=True)
    return pfad


def als_bild(bild, ziel, qualitaet=82, max_kb=None):
    """Speichert als AVIF, wenn das Bild in bildformat.py steht (Stufe von dort). Sonst als WebP
    und senkt die Qualitaet, bis max_kb eingehalten ist."""
    ziel = Path(ziel)
    name = f"{ziel.parent.parent.name}/{ziel.stem}"
    if name in bildformat.AVIF:
        bildformat.speichern(bild, name)
        return
    ziel.parent.mkdir(parents=True, exist_ok=True)
    while True:
        bild.save(ziel, "WEBP", quality=qualitaet, method=6, alpha_quality=90)
        if not max_kb or ziel.stat().st_size <= max_kb * 1000 or qualitaet <= 40:
            break
        qualitaet -= 4
    print(f"{ziel.relative_to(REPO)}: {ziel.stat().st_size / 1000:.0f} KB (q{qualitaet})")


def saeubern(bild, rand=6):
    """Schattenschleier unter der Sichtbarkeit entfernen und zum Bildrand ausblenden."""
    r, g, b, a = bild.convert("RGBA").split()
    a = a.point(lambda v: 0 if v < 4 else round((v - 3) * 255 / 252))
    if rand:
        w, h = a.size
        px = a.load()
        for y in range(h):
            for x in range(w):
                d = min(x, y, w - 1 - x, h - 1 - y)
                if d < rand:
                    px[x, y] = round(px[x, y] * d / rand)
    return Image.merge("RGBA", (r, g, b, a))


def masse_schreiben(spiel, daten):
    pfad = SPIELE / spiel / "bilder/masse.json"
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps(daten, indent=2) + "\n")
