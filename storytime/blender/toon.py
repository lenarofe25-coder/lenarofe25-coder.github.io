"""Briques Blender du style de la série : matériaux, contours noirs, personnages cartoon simples.

Style visé : têtes rondes, très grands yeux blancs cerclés de noir, petites pupilles, joues roses,
corps simple, membres fins, contour noir épais sur tout (méthode de la coque inversée).
"""
from __future__ import annotations

import math

import bpy
from mathutils import Vector

OUTLINE = 0.018


def hex2lin(h: str):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


_mats = {}
# Quand FLAT est vrai (construction d'un personnage), les matériaux sont en aplat façon dessin animé :
# surtout de l'émission (couleur unie) avec un peu d'ombrage pour ancrer le personnage dans le décor.
FLAT = False


def flat_material(color: str):
    key = ("flat", color)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(f"flat_{color}")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex2lin(color)
    b.inputs["Roughness"].default_value = 1.0
    b.inputs["Specular IOR Level"].default_value = 0.0
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex2lin(color)
    em.inputs["Strength"].default_value = 0.85
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = 0.72
    out = nt.nodes["Material Output"]
    nt.links.new(b.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    _mats[key] = m
    return m


def material(color: str, rough: float = 0.7, emit: float = 0.0):
    if FLAT and not emit:
        return flat_material(color)
    key = (color, rough, emit)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(f"m_{color}_{rough}_{emit}")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex2lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.2
    if emit:
        b.inputs["Emission Color"].default_value = hex2lin(color)
        b.inputs["Emission Strength"].default_value = emit
    _mats[key] = m
    return m


def outline_material():
    if "outline" in _mats:
        return _mats["outline"]
    m = bpy.data.materials.new("outline")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mix = nt.nodes.new("ShaderNodeMixShader")
    black = nt.nodes.new("ShaderNodeEmission")
    black.inputs["Color"].default_value = (0.01, 0.01, 0.012, 1)
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    # Coque inversée : côté proche de la caméra (vu de dos) transparent, côté lointain noir -> contour.
    # Le contour n'existe que pour les rayons caméra : il ne projette ni ombre ni reflet.
    lp = nt.nodes.new("ShaderNodeLightPath")
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1.0
    nt.links.new(lp.outputs["Is Camera Ray"], inv.inputs[1])
    mx = nt.nodes.new("ShaderNodeMath")
    mx.operation = "MAXIMUM"
    nt.links.new(geo.outputs["Backfacing"], mx.inputs[0])
    nt.links.new(inv.outputs[0], mx.inputs[1])
    nt.links.new(mx.outputs[0], mix.inputs["Fac"])
    nt.links.new(black.outputs[0], mix.inputs[1])
    nt.links.new(transp.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    m.use_backface_culling = False
    _mats["outline"] = m
    return m


def outlined(obj, thickness: float = OUTLINE):
    obj.data.materials.append(outline_material())
    mod = obj.modifiers.new("outline", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1
    return obj


def _finish(obj, color, parent=None, outline=True, smooth=True, rough=0.7, thickness=OUTLINE):
    obj.data.materials.clear()
    obj.data.materials.append(material(color, rough))
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    if outline:
        outlined(obj, thickness)
    if parent:
        obj.parent = parent
    return obj


def sphere(loc, scale, color, parent=None, outline=True, seg=40, thickness=OUTLINE):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    o = bpy.context.object
    o.scale = scale
    # L'épaisseur du contour est exprimée en mètres : on compense l'échelle de l'objet.
    k = (abs(scale[0]) + abs(scale[1]) + abs(scale[2])) / 3
    return _finish(o, color, parent, outline, thickness=thickness / max(k, 1e-3))


def cylinder(a, b, r, color, parent=None, outline=True):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("Z", "Y")
    return _finish(o, color, parent, outline)


def box(loc, size, color, parent=None, outline=True, bevel=0.02, rough=0.7):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 2
    return _finish(o, color, parent, outline, smooth=False, rough=rough)


def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent
    return o


# ───────────────────────────── Personnage ─────────────────────────────

# Expressions : (hauteur des sourcils, angle des sourcils, taille des pupilles, forme de bouche, ouverture)
EXPR = {
    "neutral": (0.0, 0, 1.0, "smile", 0.2),
    "happy": (0.02, -8, 1.0, "smile", 0.6),
    "grin": (0.03, -10, 1.0, "open", 0.8),
    "shocked": (0.06, -12, 0.6, "o", 1.0),
    "suspicious": (-0.02, 18, 0.9, "flat", 0),
    "panic": (0.05, -25, 0.5, "o", 0.6),
    "confused": (0.03, 12, 0.9, "flat", 0),
    "smug": (-0.01, 10, 1.0, "smile", 0.4),
    "stern": (-0.03, 22, 0.9, "frown", 0.3),
    "sheepish": (0.02, -18, 1.0, "smile", 0.3),
    "deadpan": (-0.02, 0, 0.85, "flat", 0),
    "eager": (0.05, -12, 1.15, "open", 1.0),
    "angry": (-0.04, 28, 0.8, "frown", 0.7),
    "sad": (0.02, -22, 1.0, "frown", 0.4),
}


class Character:
    """Personnage-marionnette : un objet racine + des pivots (tête, bras, jambes) animables."""

    def __init__(self, cid: str, d: dict, loc=(0, 0, 0), facing: float = 0.0):
        global FLAT
        FLAT = True
        try:
            self._build(cid, d, loc, facing)
        finally:
            FLAT = False

    def _build(self, cid, d, loc, facing):
        self.id = cid
        self.d = d
        h = d.get("height", 1.0)
        self.root = empty(f"{cid}_root", loc)
        self.root.rotation_euler.z = math.radians(facing)
        skin, cloth, hair = d["skin"], d["cloth"], d["hair"]
        pants = d.get("pants", "#2B2F45")
        shoes = d.get("shoes", "#1A1A1A")
        leg_len = 0.55 * h
        torso_h = 0.48 * h
        hip = leg_len + 0.06

        # Jambes (pivot à la hanche)
        self.legs = []
        for side in (-1, 1):
            p = empty(f"{cid}_leg{side}", (side * 0.09, 0, hip), self.root)
            cylinder((0, 0, 0), (0, 0, -leg_len), 0.022, pants, p)
            sphere((0, -0.035, -leg_len - 0.015), (0.05, 0.085, 0.032), shoes, p)
            self.legs.append(p)
        # Torse
        self.body = empty(f"{cid}_body", (0, 0, hip), self.root)
        wdt = d.get("width", 1.0)
        box((0, 0, torso_h * 0.5), (0.3 * wdt, 0.2, torso_h), cloth, self.body, bevel=0.07)
        if d.get("skirt"):
            bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.2 * wdt, radius2=0.14 * wdt, depth=0.2, location=(0, 0, -0.05))
            sk = bpy.context.object
            _finish(sk, d["skirt"], self.body, smooth=False)
        # Bras (pivot à l'épaule)
        self.arms = []
        for side in (-1, 1):
            p = empty(f"{cid}_arm{side}", (side * 0.16 * wdt, 0, torso_h * 0.88), self.body)
            cylinder((0, 0, 0), (side * 0.05, 0, -0.42 * h), 0.022, cloth, p)
            sphere((side * 0.055, 0, -0.44 * h), (0.034, 0.034, 0.034), skin, p)
            self.arms.append(p)
        # Tête
        R = (0.3 if h > 1.15 else 0.34) * d.get("head", 1.0)
        self.R = R
        self.head = empty(f"{cid}_head", (0, 0, torso_h + R * 0.92), self.body)
        sphere((0, 0, 0), (R, R * 0.95, R), skin, self.head)
        self._hair(d.get("hair_style", "short"), hair, R)
        if d.get("beanie"):
            sphere((0, R * 0.05, R * 0.5), (R * 1.05, R * 1.0, R * 0.68), d["beanie"], self.head)
            sphere((0, 0, R * 1.1), (R * 0.18,) * 3, "#FFFFFF", self.head)
        # Yeux : grands, blancs, cerclés de noir
        self.pupils, self.eyes, self.brows = [], [], []
        for side in (-1, 1):
            e = empty(f"{cid}_eye{side}", (side * R * 0.37, -R * 0.86, R * 0.02), self.head)
            # Anneau noir régulier : un disque noir légèrement plus grand derrière le blanc de l'œil.
            sphere((0, R * 0.02, 0), (R * 0.345, R * 0.13, R * 0.375), "#0A0A0A", e, outline=False)
            sphere((0, 0, 0), (R * 0.29, R * 0.16, R * 0.32), "#FFFFFF", e, outline=False)
            pu = sphere((0, -R * 0.14, -R * 0.02), (R * 0.1, R * 0.05, R * 0.1), "#111111", e, outline=False, seg=20)
            self.pupils.append(pu)
            self.eyes.append(e)
            if d.get("glasses"):
                bpy.ops.mesh.primitive_torus_add(major_radius=R * 0.36, minor_radius=R * 0.03, location=(0, -R * 0.08, 0))
                g = bpy.context.object
                g.rotation_euler.x = math.radians(90)
                _finish(g, "#151515", e, outline=False)
            b = empty(f"{cid}_brow{side}", (side * R * 0.37, -R * 0.86, R * 0.45), self.head)
            box((0, 0, 0), (R * 0.3, R * 0.03, R * 0.045), d.get("brow", "#3A2A20"), b, outline=False, bevel=0.005)
            self.brows.append((b, side))
        # Joues roses
        for side in (-1, 1):
            sphere((side * R * 0.62, -R * 0.68, -R * 0.3), (R * 0.15, R * 0.04, R * 0.09), "#F2A0A0", self.head, outline=False, seg=16)
        # Bouches (une par forme, on n'en affiche qu'une)
        self.mouths = {}
        y, z = -R * 0.93, -R * 0.45
        self.mouths["smile"] = self._arc((0, y, z), R * 0.17, 200, 340, R)
        self.mouths["frown"] = self._arc((0, y, z - R * 0.12), R * 0.15, 20, 160, R)
        self.mouths["flat"] = box((0, y, z), (R * 0.22, R * 0.03, R * 0.035), "#2A1414", self.head, outline=False, bevel=0)
        self.mouths["o"] = sphere((0, y, z), (R * 0.1, R * 0.04, R * 0.13), "#3A1212", self.head, thickness=0.008)
        self.mouths["open"] = sphere((0, y, z), (R * 0.16, R * 0.04, R * 0.1), "#3A1212", self.head, thickness=0.008)
        if d.get("mustache"):
            sphere((0, -R * 0.92, -R * 0.3), (R * 0.22, R * 0.05, R * 0.05), hair, self.head, outline=False)
        if d.get("beard"):
            sphere((0, -R * 0.25, -R * 0.55), (R * 0.85, R * 0.75, R * 0.55), hair, self.head)
        self.set_expression("neutral")

    def _arc(self, loc, r, a0, a1, R):
        verts = []
        for k in range(17):
            a = math.radians(a0 + (a1 - a0) * k / 16)
            verts.append((loc[0] + r * math.cos(a), loc[1], loc[2] + r * math.sin(a) * 0.8))
        me = bpy.data.meshes.new("arc")
        me.from_pydata(verts, [(i, i + 1) for i in range(16)], [])
        o = bpy.data.objects.new("mouth_arc", me)
        bpy.context.collection.objects.link(o)
        mod = o.modifiers.new("skin", "SKIN")
        for v in o.data.skin_vertices[0].data:
            v.radius = (R * 0.03, R * 0.03)
        o.data.materials.append(material("#2A1414"))
        o.parent = self.head
        return o

    def _hair(self, style, color, R):
        if style in ("bun", "short", "long", "ponytail", "bob", "curly", "bowl", "spiky"):
            sphere((0, R * 0.22, R * 0.42), (R * 1.02, R * 0.92, R * 0.7), color, self.head)
        if style == "bun":
            sphere((0, R * 0.15, R * 1.0), (R * 0.36, R * 0.36, R * 0.32), color, self.head)
        if style == "long":
            sphere((0, R * 0.35, -R * 0.4), (R * 0.95, R * 0.6, R * 1.1), color, self.head)
        if style == "bob":
            sphere((0, R * 0.2, -R * 0.15), (R * 1.08, R * 0.9, R * 0.75), color, self.head)
        if style == "ponytail":
            sphere((0, R * 0.95, R * 0.1), (R * 0.25, R * 0.3, R * 0.6), color, self.head)
        if style == "curly":
            for k in range(10):
                a = k * math.tau / 10
                sphere((math.cos(a) * R * 0.85, R * 0.1 + math.sin(a) * R * 0.5, R * 0.55), (R * 0.32,) * 3, color, self.head)
        if style == "spiky":
            for k in range(5):
                bpy.ops.mesh.primitive_cone_add(radius1=R * 0.2, depth=R * 0.6, location=((k - 2) * R * 0.3, 0, R * 1.0))
                c = bpy.context.object
                c.rotation_euler.y = math.radians((k - 2) * 15)
                _finish(c, color, self.head)
        if style == "buzz":
            sphere((0, R * 0.05, R * 0.2), (R * 1.01, R * 0.97, R * 0.84), color, self.head, thickness=0.01)
        if style == "horseshoe":
            for side in (-1, 1):
                sphere((side * R * 0.9, R * 0.2, -R * 0.05), (R * 0.2, R * 0.45, R * 0.3), color, self.head)

    # ── Animation ──
    def set_expression(self, expr: str, frame: int | None = None):
        by, ang, pup, mouth, amount = EXPR.get(expr, EXPR["neutral"])
        R = self.R
        for b, side in self.brows:
            b.location.z = R * 0.45 + by * 3 * R
            b.rotation_euler.y = -math.radians(ang) * side
            if frame is not None:
                b.keyframe_insert("location", frame=frame)
                b.keyframe_insert("rotation_euler", frame=frame)
        for p in self.pupils:
            p.scale = (R * 0.1 * pup, R * 0.05, R * 0.1 * pup)
            if frame is not None:
                p.keyframe_insert("scale", frame=frame)
        for name, m in self.mouths.items():
            m.hide_render = name != mouth
            if frame is not None:
                m.keyframe_insert("hide_render", frame=frame)

    def look(self, x: float, z: float = 0.0, frame: int | None = None):
        for p in self.pupils:
            p.location.x = x * self.R * 0.12
            p.location.z = z * self.R * 0.12
            if frame is not None:
                p.keyframe_insert("location", frame=frame)
