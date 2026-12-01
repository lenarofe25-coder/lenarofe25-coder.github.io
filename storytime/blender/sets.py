"""Décors 3D de la série, construits à partir de primitives (aucun fichier externe).

Convention : la « scène » des personnages est la ligne y = 0, ils regardent vers -y (la caméra).
Les pièces sont ouvertes côté caméra ; le mur du fond est en y = +3.5.
"""
from __future__ import annotations

import math
import random

import bpy

from .toon import box, cylinder, hex2lin, material, sphere

BACK = 3.5


def text(body, loc, size, color, rot=(math.radians(90), 0, 0), emit=0.3, align="LEFT"):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.data.body = body
    t.data.size = size
    t.data.extrude = 0.002
    t.data.align_x = align
    t.data.materials.append(material(color, 0.9, emit=emit))
    return t


def world(strength=0.7, color="#DCE6F0"):
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = hex2lin(color)
    bg.inputs[1].default_value = strength


def sun(energy=3.5, rot=(50, 10, 35), color="#FFF4E0"):
    bpy.ops.object.light_add(type="SUN", rotation=tuple(math.radians(a) for a in rot))
    L = bpy.context.object
    L.data.energy = energy
    L.data.angle = math.radians(8)
    L.data.color = hex2lin(color)[:3]
    return L


def area(loc, energy, size, rot=(0, 0, 0), color="#FFFFFF"):
    bpy.ops.object.light_add(type="AREA", location=loc, rotation=tuple(math.radians(a) for a in rot))
    L = bpy.context.object
    L.data.energy = energy
    L.data.size = size
    L.data.color = hex2lin(color)[:3]
    return L


def point(loc, energy, color="#FFFFFF", radius=0.2):
    bpy.ops.object.light_add(type="POINT", location=loc)
    L = bpy.context.object
    L.data.energy = energy
    L.data.color = hex2lin(color)[:3]
    L.data.shadow_soft_size = radius
    return L


def room(w=8.0, h=3.2, wall="#EFE3B8", low="#C9B27A", floor="#A9A9A6", ceiling=True, rail="#8C6A3C"):
    front = -7.0
    d = BACK - front
    cy = (BACK + front) / 2
    box((0, cy, -0.05), (w, d, 0.1), floor, outline=False, bevel=0, rough=0.35)
    box((0, BACK, h / 2), (w, 0.1, h), wall, outline=False, bevel=0)
    for sx in (-1, 1):
        box((sx * w / 2, cy, h / 2), (0.1, d, h), wall, outline=False, bevel=0)
        box((sx * (w / 2 - 0.06), cy, 0.5), (0.04, d, 1.0), low, outline=False, bevel=0)
    box((0, BACK - 0.06, 0.5), (w, 0.04, 1.0), low, outline=False, bevel=0)
    box((0, BACK - 0.08, 1.02), (w, 0.06, 0.05), rail, outline=False, bevel=0)
    if ceiling:
        box((0, cy, h + 0.05), (w, d, 0.1), "#F5F2EA", outline=False, bevel=0)


def window(x_wall, y, z=1.8, ww=1.6, hh=1.4, energy=250, outside="#5E8C3A"):
    box((x_wall, y, z), (0.14, ww + 0.12, hh + 0.12), "#FFFFFF")
    box((x_wall, y, z), (0.15, ww, hh), "#BFE3F5", outline=False, bevel=0)
    box((x_wall, y, z), (0.16, 0.05, hh), "#FFFFFF", outline=False, bevel=0)
    box((x_wall, y, z), (0.16, ww, 0.05), "#FFFFFF", outline=False, bevel=0)
    s = 1 if x_wall > 0 else -1
    for k in range(3):
        sphere((x_wall + s * (2.5 + k), y - 1 + k, z + 0.2 + 0.3 * k), (0.9, 0.9, 1.0), outside, outline=False)
    return area((x_wall - s * 0.3, y, z), energy, ww, rot=(0, -90 * s, 0))


def desk(x, y, top="#E0B872", leg="#38404A", chair=True):
    box((x, y, 0.72), (1.1, 0.6, 0.05), top)
    for dx in (-0.48, 0.48):
        for dy in (-0.24, 0.24):
            cylinder((x + dx, y + dy, 0), (x + dx, y + dy, 0.7), 0.025, leg)
    if chair:
        box((x, y + 0.55, 0.44), (0.42, 0.4, 0.04), top)
        box((x, y + 0.76, 0.7), (0.42, 0.04, 0.32), top)
        for dx in (-0.18, 0.18):
            for dy in (0.38, 0.72):
                cylinder((x + dx, y + dy, 0), (x + dx, y + dy, 0.43), 0.018, leg)


def frame_on_wall(x, z, w, h, color, y=BACK - 0.06, inner="#FFFFFF"):
    box((x, y, z), (w, 0.04, h), color)
    box((x, y - 0.025, z), (w * 0.82, 0.02, h * 0.78), inner, outline=False, bevel=0)


def tree(x, y, s=1.0):
    cylinder((x, y, 0), (x, y, 1.6 * s), 0.14 * s, "#7A5534")
    sphere((x, y, 2.3 * s), (1.0 * s, 1.0 * s, 0.95 * s), "#5E9E3A")
    sphere((x + 0.5 * s, y + 0.2, 2.0 * s), (0.7 * s,) * 3, "#6DB043")


# ───────────────────────────── Décors ─────────────────────────────

def cour(mood):
    world(1.0, "#BFE3F7")
    box((0, -1.5, -0.05), (30, 30, 0.1), "#B9B4AA", outline=False, bevel=0, rough=0.8)
    # Bâtiment du collège
    box((0, BACK + 2.2, 3.0), (16, 1.0, 6.0), "#E6D3A8", outline=False, bevel=0)
    box((0, BACK + 1.68, 6.05), (16.2, 0.12, 0.25), "#B04A3A", outline=False, bevel=0)
    for r in range(2):
        for c in range(-4, 5):
            x, z = c * 1.7, 1.6 + r * 2.2
            box((x, BACK + 1.66, z), (0.9, 0.06, 1.3), "#8FB8D6", bevel=0.01)
            box((x - 0.6, BACK + 1.64, z), (0.25, 0.05, 1.3), "#3F6FA8", outline=False, bevel=0)
            box((x + 0.6, BACK + 1.64, z), (0.25, 0.05, 1.3), "#3F6FA8", outline=False, bevel=0)
    box((0, BACK + 1.6, 0.9), (1.6, 0.2, 1.8), "#6B4A2E")
    text("COLLÈGE DES TILLEULS", (0, BACK + 1.55, 5.1), 0.42, "#3A2A1A", align="CENTER", emit=0)
    cylinder((0, BACK + 1.62, 3.8), (0, BACK + 1.5, 3.8), 0.35, "#FFFFFF")
    for x in (-5.5, 5.5, -3.8, 4.2):
        tree(x, BACK + 0.4 + (0.5 if abs(x) > 5 else -0.8), 1.2)
    # Marelle et bancs
    for i in range(5):
        box((-1.6 + i * 0.5, -2.6, 0.005), (0.44, 0.44, 0.01), "#FFFFFF", outline=False, bevel=0)
        box((-1.6 + i * 0.5, -2.6, 0.007), (0.38, 0.38, 0.01), "#B9B4AA", outline=False, bevel=0)
    for x in (-3.2, 3.2):
        box((x, 1.6, 0.45), (1.6, 0.4, 0.06), "#9C6B3A")
        for dx in (-0.65, 0.65):
            box((x + dx, 1.6, 0.22), (0.06, 0.36, 0.44), "#3A3A3A", outline=False)
    sun(4.0, (45, 0, 30))


def classe(mood):
    world(0.8, "#EAF0F5")
    room()
    box((-0.6, BACK - 0.07, 1.7), (2.8, 0.06, 1.25), "#7A5A34")
    box((-0.6, BACK - 0.1, 1.7), (2.65, 0.04, 1.1), "#2F5D46", outline=False, bevel=0, rough=0.9)
    text("Lundi", (-1.8, BACK - 0.13, 2.05), 0.16, "#F2F2E8")
    text("Problème : 3x + 7 = 22", (-1.8, BACK - 0.13, 1.8), 0.11, "#F2E28A")
    text("x = 5", (-1.8, BACK - 0.13, 1.55), 0.13, "#F2F2E8")
    text("aire = π × r²", (-1.8, BACK - 0.13, 1.3), 0.13, "#F2F2E8")
    cols = ["#E85D5D", "#F2A541", "#F2D541", "#6BBF59", "#4FA3D9", "#8E6CC9"]
    for i, c in enumerate("1 2 3 4 5 6 7 8 9 10".split()):
        frame_on_wall(-3.4 + i * 0.75, 2.75, 0.5, 0.4, cols[i % 6], inner="#FFF8E7")
        text(c, (-3.45 + i * 0.75, BACK - 0.11, 2.68), 0.16, "#333333", emit=0)
    cylinder((2.4, BACK - 0.02, 2.2), (2.4, BACK - 0.08, 2.2), 0.22, "#FFFFFF")
    window(3.95, -0.5)
    window(3.95, -3.2)
    for (x, y) in [(-2.4, 1.8), (-0.6, 1.8), (1.2, 1.8), (-2.4, -2.6), (2.6, -2.6)]:
        desk(x, y)
    box((2.6, 2.4, 0.75), (1.4, 0.7, 0.08), "#9C6B3A")
    box((2.6, 2.4, 0.38), (1.36, 0.66, 0.72), "#8A5C30")
    sphere((3.0, 2.4, 0.98), (0.16, 0.16, 0.16), "#3F7FC1")
    sun(3.5)
    area((0, -2.5, 3.0), 120, 4)


def couloir(mood):
    world(0.6, "#E4ECF2")
    room(wall="#DDE6EA", low="#9FB3C1", floor="#B8BEC4", rail="#5E7486")
    for sx in (-1, 1):
        for i in range(12):
            y = BACK - 0.6 - i * 0.62
            box((sx * 3.72, y, 0.95), (0.5, 0.58, 1.9), "#3A6EA5")
            for v in range(3):
                box((sx * 3.46, y, 1.6 - v * 0.05), (0.02, 0.4, 0.02), "#274C75", outline=False, bevel=0)
            box((sx * 3.46, y + 0.2, 1.0), (0.03, 0.04, 0.12), "#C0C0C0", outline=False, bevel=0)
    box((0, BACK - 0.05, 1.15), (1.6, 0.08, 2.3), "#8C6A3C")
    box((0, BACK - 0.1, 1.2), (1.3, 0.04, 2.0), "#BFE3F5", outline=False, bevel=0)
    text("CDI", (0, BACK - 0.14, 2.5), 0.4, "#2A3A4A", align="CENTER", emit=0)
    for x in (-2.0, 2.0):
        box((x, BACK - 0.06, 1.7), (1.3, 0.04, 0.9), "#C69C6D")
        for k in range(4):
            box((x - 0.4 + k * 0.27, BACK - 0.09, 1.75 + (k % 2) * 0.1), (0.2, 0.02, 0.28), ["#F7E07A", "#FFFFFF", "#F4A6C1", "#9FD3E6"][k], outline=False, bevel=0)
    for k in range(4):
        area((0, 2.5 - k * 2.6, 3.1), 90, 1.4, color="#F2F7FF")


def vie_scolaire(mood):
    world(0.5, "#E8E4D8")
    room(wall="#E3DFCF", low="#A5A58D", floor="#8F8A7A")
    box((0, 1.4, 0.75), (2.4, 1.0, 0.08), "#7B5B3A")
    box((0, 1.4, 0.38), (2.36, 0.96, 0.72), "#6A4C30")
    rnd = random.Random(3)
    for k in range(7):
        box((-1.0 + k * 0.3, 1.3 + rnd.uniform(-0.2, 0.2), 0.81), (0.08, 0.15, 0.015), "#111111", outline=False)
    sphere((0.9, 1.5, 0.92), (0.12,) * 3, "#FFFFFF")
    for x in (-3.3, -2.6):
        box((x, BACK - 0.4, 0.75), (0.65, 0.6, 1.5), "#8D99A6")
        for k in range(3):
            box((x, BACK - 0.71, 0.3 + k * 0.48), (0.25, 0.03, 0.05), "#333333", outline=False)
    window(3.95, 1.2, energy=180)
    for k in range(9):
        box((3.85, 1.2, 1.2 + k * 0.14), (0.05, 1.6, 0.06), "#D9D4C0", outline=False, bevel=0)
    area((0, -2.5, 3.0), 90, 3)


def bureau_directeur(mood):
    world(0.35, "#E0D6C8")
    room(wall="#6B4A33", low="#4A3122", floor="#5C4033", rail="#2E1E14")
    for i in range(3):
        frame_on_wall(-1.6 + i * 1.3, 2.2, 0.9, 0.7, "#C9A227", inner="#F3EBD3")
    box((3.2, BACK - 0.3, 1.25), (0.08, 0.08, 2.5), "#B8B8B8", outline=False)
    for k, c in enumerate(("#1F4E9E", "#FFFFFF", "#E2363A")):
        box((3.32 + k * 0.17, BACK - 0.3, 2.1), (0.17, 0.02, 0.6), c, outline=False, bevel=0)
    # Grand bureau devant la scène, côté caméra
    box((0, -1.2, 0.76), (2.6, 1.0, 0.08), "#4A2C1A")
    box((0, -1.2, 0.38), (2.5, 0.9, 0.72), "#3B2314")
    cylinder((0.9, -1.2, 0.8), (0.9, -1.2, 1.15), 0.025, "#C9A227")
    sphere((0.9, -1.2, 1.18), (0.22, 0.14, 0.09), "#2E7D4F")
    window(3.95, -0.2, energy=120)
    point((0.9, -1.25, 1.05), 25, "#FFC27A", 0.05)
    area((0, -3.0, 3.0), 160, 4, color="#FFF1E0")


def fiche(mood):
    world(0.9, "#FFFFFF")
    box((0, BACK, 1.6), (8, 0.1, 3.2), "#D5D5D5", outline=False, bevel=0)
    box((0, 0, -0.05), (8, 12, 0.1), "#9A9A9A", outline=False, bevel=0)
    for k in range(13):
        z = 0.6 + k * 0.1
        box((0, BACK - 0.06, z), (8, 0.01, 0.008 if k % 5 else 0.016), "#333333", outline=False, bevel=0)
        if k % 5 == 0:
            text(f"{int(z * 100)}", (-2.6, BACK - 0.07, z + 0.01), 0.07, "#222222", emit=0)
    area((0, -3, 2.0), 300, 3, rot=(90, 0, 0))


def maison_fete(mood):
    world(0.6, "#FFE4EC")
    room(wall="#FCE1E4", low="#E8B4BC", floor="#B5838D", rail="#9E5B66")
    rnd = random.Random(11)
    cols = ["#FF6B6B", "#FFD166", "#06D6A0", "#118AB2", "#EF476F", "#9B5DE5"]
    for k in range(14):
        x, y = rnd.uniform(-3.5, 3.5), rnd.uniform(0.5, 3.2)
        z = rnd.uniform(2.2, 2.9)
        sphere((x, y, z), (0.22, 0.22, 0.27), rnd.choice(cols))
    for k in range(16):
        bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.12, depth=0.22, location=(-3.6 + k * 0.48, BACK - 0.1, 2.85), rotation=(math.radians(-90), 0, 0))
        o = bpy.context.object
        o.data.materials.append(material(cols[k % 6]))
    box((0, 1.4, 0.74), (3.0, 0.9, 0.06), "#FFFFFF")
    for dx in (-1.4, 1.4):
        for dy in (-0.4, 0.4):
            cylinder((dx, 1.4 + dy, 0), (dx, 1.4 + dy, 0.72), 0.03, "#DDDDDD")
    for k in range(6):
        x = -1.2 + k * 0.48
        cylinder((x, 1.4, 0.77), (x, 1.4, 0.85), 0.16, "#FFFFFF")
        for j in range(5):
            sphere((x + rnd.uniform(-0.08, 0.08), 1.4 + rnd.uniform(-0.08, 0.08), 0.88 + j * 0.01), (0.04,) * 3, rnd.choice(cols), outline=False, seg=12)
    cylinder((1.0, 1.7, 0.77), (1.0, 1.7, 1.0), 0.22, "#5C3317")
    text("JOYEUX ANNIVERSAIRE MAËLLE", (0, BACK - 0.1, 2.35), 0.2, "#9E2A5C", align="CENTER", emit=0.1)
    for k in range(12):
        point((-3.5 + k * 0.64, BACK - 0.3, 2.65), 3, rnd.choice(["#FFD166", "#FF8FB1", "#9BF6FF"]), 0.03)
    sun(1.5, (55, 0, 20), "#FFD9B0")
    area((0, -2.5, 3.0), 120, 4, color="#FFE7D6")


LOCATIONS = {
    "cour": cour, "classe": classe, "couloir": couloir, "vie_scolaire": vie_scolaire,
    "bureau_directeur": bureau_directeur, "fiche": fiche, "maison_fete": maison_fete,
}


# ───────────────────────────── Ambiances ─────────────────────────────

def aim(obj, target):
    t = bpy.data.objects.new(f"{obj.name}_target", None)
    bpy.context.collection.objects.link(t)
    t.location = target
    c = obj.constraints.new("TRACK_TO")
    c.target = t
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"
    return t


def apply_mood(mood: str):
    """Ajuste l'éclairage d'ambiance (pastiche polar, révélation…) par-dessus le décor."""
    lights = [o for o in bpy.data.objects if o.type == "LIGHT"]
    w = bpy.context.scene.world.node_tree.nodes["Background"].inputs[1]
    if mood == "polar":
        for L in lights:
            L.data.energy *= 0.5
        w.default_value *= 0.5
        # Lumière de stores : un spot chaud sur le côté, filtré par des lamelles invisibles à la caméra
        bpy.ops.object.light_add(type="SPOT", location=(-3.4, -3.2, 2.7))
        key = bpy.context.object
        key.data.energy = 2500
        key.data.spot_size = math.radians(50)
        key.data.color = hex2lin("#FFB866")[:3]
        key.data.shadow_soft_size = 0.02
        aim(key, (0, 0.3, 1.2))
        for k in range(16):
            b = box((-2.6, -2.45, 1.95 + k * 0.07), (0.9, 0.02, 0.035), "#000000", outline=False, bevel=0)
            b.rotation_euler.z = math.radians(-48)
            b.visible_camera = False
        area((2.5, 1.5, 2.5), 60, 2, rot=(60, 0, 140), color="#5C8DD6")
    elif mood == "tension":
        for L in lights:
            L.data.energy *= 0.6
            L.data.color = (0.75, 0.85, 1.0)
        w.default_value *= 0.6
    elif mood == "revelation":
        for L in lights:
            L.data.energy *= 0.35
        w.default_value *= 0.4
        bpy.ops.object.light_add(type="SPOT", location=(0, -0.5, 3.0))
        s = bpy.context.object
        s.data.energy = 700
        s.data.spot_size = math.radians(45)
        s.data.spot_blend = 0.6
        area((0, 2.5, 2.0), 250, 1.5, rot=(-110, 0, 0), color="#FF3B3B")
    elif mood == "joyeux":
        for L in lights:
            L.data.energy *= 1.1
    elif mood == "fete":
        pass
