"""Accessoires simples, reconnus par mots-clés dans le champ `props` des plans."""
from __future__ import annotations

import math
import random

import bpy

from .sets import text
from .toon import box, cylinder, material, sphere


def candy_bag(loc, color, parent=None, scale=1.0):
    s = scale
    b = sphere(loc, (0.11 * s, 0.05 * s, 0.15 * s), color, parent)
    box((loc[0], loc[1], loc[2] + 0.15 * s), (0.2 * s, 0.06 * s, 0.03 * s), color, parent, bevel=0.005)
    rnd = random.Random(int(loc[0] * 100))
    for k in range(6):
        sphere((loc[0] + rnd.uniform(-0.06, 0.06) * s, loc[1] - 0.045 * s, loc[2] + rnd.uniform(-0.08, 0.06) * s),
               (0.022 * s, 0.012 * s, 0.016 * s), rnd.choice(["#FF4D6D", "#FFD23F", "#3BCEAC", "#7B2CBF", "#FF8C42"]),
               parent, outline=False, seg=10)
    return b


def evidence(loc, w, h, parent=None):
    """Pochette de scellés transparente avec étiquette rouge."""
    o = box(loc, (w, 0.02, h), "#E8F4FF", parent, outline=True, bevel=0.005, rough=0.1)
    m = bpy.data.materials.new("plastic")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Transmission Weight"].default_value = 0.9
    bsdf.inputs["Roughness"].default_value = 0.15
    o.data.materials[0] = m
    box((loc[0], loc[1] - 0.015, loc[2] + h * 0.38), (w * 0.8, 0.005, h * 0.14), "#D7263D", parent, outline=False, bevel=0)
    return o


def notebook(loc, title, lines, color="#6A2C9E", paper="#FBF8EE", rot_x=0.0, spiral=True):
    """Carnet ouvert posé à plat (ou incliné), lignes de texte révélables. Retourne la liste des lignes."""
    root = bpy.data.objects.new("notebook", None)
    bpy.context.collection.objects.link(root)
    root.location = loc
    root.rotation_euler.x = rot_x
    box((0, 0, 0), (0.62, 0.84, 0.012), paper, root, bevel=0.003)
    for k in range(12):
        box((0, 0.3 - k * 0.058, 0.0065), (0.6, 0.004, 0.001), "#A9C6E8", root, outline=False, bevel=0)
    box((-0.23, 0, 0.0065), (0.004, 0.84, 0.001), "#E57373", root, outline=False, bevel=0)
    if spiral:
        for k in range(12):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.022, minor_radius=0.004, location=(-0.31, 0.38 - k * 0.07, 0.01))
            t = bpy.context.object
            t.rotation_euler.y = math.radians(90)
            t.data.materials.append(material("#777777"))
            t.parent = root
    flat = (0, 0, 0)
    t = text(title, (-0.2, 0.33, 0.008), 0.036, color, rot=flat, emit=0.05)
    t.parent = root
    objs = []
    for k, ln in enumerate(lines):
        o = text(ln, (-0.2, 0.25 - k * 0.075, 0.008), 0.036, "#3A2A8C", rot=flat, emit=0.05)
        o.parent = root
        objs.append(o)
    return root, objs


def card(loc, parent=None, color="#2B59C3"):
    o = box(loc, (0.085, 0.005, 0.054), color, parent, bevel=0.003)
    box((loc[0] - 0.02, loc[1] - 0.004, loc[2] + 0.005), (0.018, 0.002, 0.014), "#E5C158", parent, outline=False, bevel=0)
    return o


def binder(loc, parent=None):
    return box(loc, (0.3, 0.09, 0.36), "#2DC653", parent, bevel=0.01)


def slate(loc, label, parent=None):
    o = box(loc, (0.42, 0.02, 0.26), "#1E1E1E", parent, bevel=0.005)
    t = text(label, (loc[0], loc[1] - 0.015, loc[2] - 0.02), 0.045, "#FFFFFF", align="CENTER", emit=0.4)
    t.parent = parent
    return o


def sheet(loc, parent=None):
    return box(loc, (0.21, 0.003, 0.29), "#FFFFFF", parent, bevel=0)


def phone(loc, parent=None):
    return box(loc, (0.05, 0.01, 0.1), "#222222", parent, bevel=0.005)


def party_hat(char):
    bpy.ops.mesh.primitive_cone_add(radius1=char.R * 0.45, depth=char.R * 1.1, location=(0, 0, char.R * 1.35))
    o = bpy.context.object
    o.data.materials.append(material("#FF4D6D"))
    o.parent = char.head
    sphere((0, 0, char.R * 1.95), (char.R * 0.12,) * 3, "#FFD23F", char.head)
