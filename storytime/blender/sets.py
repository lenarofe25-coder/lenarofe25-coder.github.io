"""Décors 3D de la série, construits à partir de primitives (aucun fichier externe)."""
from __future__ import annotations

import math

import bpy

from .toon import box, cylinder, material, sphere


def _text(body, loc, size, color, rot=(math.radians(90), 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.data.body = body
    t.data.size = size
    t.data.extrude = 0.002
    t.data.materials.append(material(color, 0.9, emit=0.3))
    return t


def world(strength=0.7, color="#DCE6F0"):
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    from .toon import hex2lin
    bg.inputs[0].default_value = hex2lin(color)
    bg.inputs[1].default_value = strength


def room(w=7.0, d=6.0, h=3.0, wall="#EFE3B8", low="#C9B27A", floor="#A9A9A6"):
    """Pièce ouverte côté caméra (y négatif)."""
    box((0, 0, -0.05), (w, d, 0.1), floor, outline=False, bevel=0, rough=0.4)
    box((0, d / 2, h / 2), (w, 0.1, h), wall, outline=False, bevel=0)
    box((-w / 2, 0, h / 2), (0.1, d, h), wall, outline=False, bevel=0)
    box((w / 2, 0, h / 2), (0.1, d, h), wall, outline=False, bevel=0)
    box((0, d / 2 - 0.06, 0.5), (w, 0.04, 1.0), low, outline=False, bevel=0)
    box((-w / 2 + 0.06, 0, 0.5), (0.04, d, 1.0), low, outline=False, bevel=0)
    box((w / 2 - 0.06, 0, 0.5), (0.04, d, 1.0), low, outline=False, bevel=0)
    box((0, d / 2 - 0.08, 1.02), (w, 0.06, 0.05), "#8C6A3C", outline=False, bevel=0)
    box((0, 0, h + 0.05), (w, d, 0.1), "#F5F2EA", outline=False, bevel=0)


def window(x_wall, y, z=1.7, ww=1.6, hh=1.3):
    """Fenêtre dans le mur de droite (x = x_wall), avec arbres et ciel derrière."""
    box((x_wall, y, z), (0.14, ww + 0.12, hh + 0.12), "#FFFFFF")
    box((x_wall, y, z), (0.15, ww, hh), "#BFE3F5", outline=False, bevel=0)
    box((x_wall, y, z), (0.16, 0.05, hh), "#FFFFFF", outline=False, bevel=0)
    box((x_wall, y, z), (0.16, ww, 0.05), "#FFFFFF", outline=False, bevel=0)
    for k in range(3):
        sphere((x_wall + 2.5 + k, y - 1 + k, z + 0.2 + 0.3 * k), (0.9, 0.9, 1.0), "#5E8C3A", outline=False)
    bpy.ops.object.light_add(type="AREA", location=(x_wall - 0.3, y, z))
    L = bpy.context.object
    L.data.energy = 250
    L.data.size = ww
    L.rotation_euler = (0, math.radians(-90), 0)


def desk(x, y, top="#E0B872", leg="#38404A"):
    box((x, y, 0.72), (1.1, 0.6, 0.05), top)
    for dx in (-0.48, 0.48):
        for dy in (-0.24, 0.24):
            cylinder((x + dx, y + dy, 0), (x + dx, y + dy, 0.7), 0.025, leg)
    # chaise
    box((x, y + 0.55, 0.44), (0.42, 0.4, 0.04), top)
    box((x, y + 0.76, 0.7), (0.42, 0.04, 0.32), top)
    for dx in (-0.18, 0.18):
        for dy in (0.38, 0.72):
            cylinder((x + dx, y + dy, 0), (x + dx, y + dy, 0.43), 0.018, leg)


def classroom():
    world(0.8, "#EAF0F5")
    room()
    # Tableau
    box((-0.6, 2.93, 1.6), (2.6, 0.06, 1.2), "#7A5A34")
    box((-0.6, 2.9, 1.6), (2.45, 0.04, 1.05), "#2F5D46", outline=False, bevel=0, rough=0.9)
    _text("Mardi", (-1.7, 2.86, 1.95), 0.16, "#F2F2E8")
    _text("Leçon : les fractions", (-1.7, 2.86, 1.7), 0.11, "#F2E28A")
    _text("1/2 + 1/4 = 3/4", (-1.7, 2.86, 1.45), 0.13, "#F2F2E8")
    _text("3/4 - 1/8 = ...", (-1.7, 2.86, 1.22), 0.13, "#F2F2E8")
    # Frise alphabet
    cols = ["#E85D5D", "#F2A541", "#F2D541", "#6BBF59", "#4FA3D9", "#8E6CC9"]
    for i, ch in enumerate("ABCDEFGHIJKLM"):
        x = -2.9 + i * 0.32
        box((x, 2.93, 2.55), (0.28, 0.03, 0.28), cols[i % 6], outline=False, bevel=0.01)
        _text(ch, (x - 0.07, 2.9, 2.48), 0.16, "#FFFFFF")
    # Horloge
    cylinder((2.2, 2.95, 2.4), (2.2, 2.9, 2.4), 0.22, "#FFFFFF")
    window(3.45, 0.3)
    for (x, y) in [(-1.5, 0.2), (0.3, 0.2), (-1.5, -1.4), (0.3, -1.4)]:
        desk(x, y)
    # Bureau du maître
    box((2.1, 1.9, 0.75), (1.4, 0.7, 0.08), "#9C6B3A")
    box((2.1, 1.9, 0.38), (1.36, 0.66, 0.72), "#8A5C30")
    sphere((2.5, 1.9, 0.98), (0.16, 0.16, 0.16), "#3F7FC1")
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), math.radians(10), math.radians(35)))
    bpy.context.object.data.energy = 3.5
    bpy.context.object.data.angle = math.radians(8)
    bpy.ops.object.light_add(type="AREA", location=(0, -2.5, 2.9))
    fill = bpy.context.object
    fill.data.energy = 120
    fill.data.size = 4
