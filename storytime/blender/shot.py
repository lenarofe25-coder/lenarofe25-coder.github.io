"""Construit et rend UN plan dans Blender (lancé dans un processus séparé par plan).

    python -m blender.shot job.json

Le job contient le plan (episode.yaml), son minutage réel (voix), les fiches personnages et les
réglages de rendu. Les images sont écrites en PNG dans job["out"].
"""
from __future__ import annotations

import json
import math
import random
import sys
import wave

import bpy
import numpy as np

from . import props as P
from .sets import LOCATIONS, apply_mood
from .toon import Character, EXPR

# Cadrages : distance caméra-sujet (m), hauteur de visée relative à la tête, focale (mm)
FRAMING = {
    "très gros plan": (1.25, 0.0, 32),
    "gros plan": (1.9, -0.1, 28),
    "plan rapproché": (2.4, -0.15, 26),
    "plan moyen": (2.8, -0.3, 24),
    "plan large": (4.2, -0.45, 22),
    "plan d'ensemble": (6.0, -0.3, 20),
    "insert": (1.35, 0.0, 30),
}
X_SPACING = 1.05

ADULTS = {"ferrand": 1.4, "lacombe": 1.3, "papa": 1.32, "maman": 1.25, "troisieme": 1.12, "sixieme": 0.85}


def wav_env(path: str, fps: int) -> np.ndarray:
    with wave.open(path) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    hop = sr // fps
    n = len(x) // hop + 1
    return np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2)) if len(x[i * hop:(i + 1) * hop]) else 0 for i in range(n)])


def char_def(cid: str, bible_chars: dict, seed: int = 0) -> dict:
    d = dict(bible_chars[cid]["draw"])
    d.setdefault("height", ADULTS.get(cid, 1.0))
    if d.get("tall"):
        d["height"] = 1.45
    if cid in ("lacombe", "papa"):
        d["width"] = 1.25
    if cid == "eleve":
        rnd = random.Random(seed)
        d.update(cloth=rnd.choice(["#8AB0AB", "#F4A261", "#E76F51", "#2A9D8F", "#E9C46A", "#6D597A", "#B56576", "#457B9D", "#90BE6D"]),
                 hair=rnd.choice(["#2B2118", "#4A3424", "#C49A6C", "#121212", "#7A3B22"]),
                 skin=rnd.choice(["#F2C9A5", "#8D5A3B", "#E8B98F", "#D9A47E", "#F6D2BC", "#B07A55"]),
                 hair_style=rnd.choice(["short", "long", "ponytail", "bob", "curly", "spiky", "bun"]),
                 height=rnd.uniform(0.92, 1.05))
    return d


def pose(ch: Character, name: str | None, frame: int):
    L, Rt = ch.arms  # bras gauche (côté -x), bras droit (côté +x)
    for a in ch.arms:
        a.rotation_euler = (0, 0, 0)
    if name == "hand_out":
        Rt.rotation_euler = (math.radians(-75), 0, 0)
    elif name == "raise_hand":
        Rt.rotation_euler = (0, math.radians(-165), 0)
    elif name == "point":
        Rt.rotation_euler = (math.radians(-90), 0, math.radians(20))
    elif name == "arms_crossed":
        L.rotation_euler = (math.radians(-70), math.radians(-40), 0)
        Rt.rotation_euler = (math.radians(-70), math.radians(40), 0)
    elif name == "hands_up":
        L.rotation_euler = (0, math.radians(150), 0)
        Rt.rotation_euler = (0, math.radians(-150), 0)
    elif name == "phone":
        Rt.rotation_euler = (math.radians(-30), math.radians(-150), 0)
    elif name == "hold":
        L.rotation_euler = (math.radians(-60), math.radians(-15), 0)
        Rt.rotation_euler = (math.radians(-60), math.radians(15), 0)
    for a in ch.arms:
        a.keyframe_insert("rotation_euler", frame=frame)


def hand(ch: Character, side: int = 1):
    h = ch.d.get("height", 1.0)
    return ch.arms[1 if side > 0 else 0], (side * 0.055, -0.05, -0.47 * h)


def build_props(job, chars: dict, held_by: Character | None):
    shot = job["shot"]
    for label in shot.get("props") or []:
        l = label.lower()
        if "sachet" in l:
            if shot["location"] == "bureau_directeur":
                wide = shot["framing"] in ("plan large", "plan d'ensemble", "plan moyen")
                for k, c in enumerate(["#FF4D6D", "#FFD23F", "#3BCEAC"]):
                    x = (-0.45 + k * 0.45) if wide else (0.45 + k * 0.3)
                    P.candy_bag((x, -1.25, 0.95), c, scale=1.0)
                    if "scell" in l:
                        P.evidence((x, -1.32, 0.97), 0.26 if wide else 0.2, 0.38 if wide else 0.3)
            elif held_by:
                arm, loc = hand(held_by)
                P.candy_bag((loc[0], loc[1] - 0.05, loc[2] - 0.05), "#FF4D6D", arm, 0.8)
        elif "carte" in l and held_by:
            arm, loc = hand(held_by)
            P.card((loc[0], loc[1] - 0.06, loc[2] - 0.02), arm)
        elif "classeur" in l and held_by:
            arm, loc = hand(held_by)
            P.binder((loc[0], loc[1] - 0.12, loc[2] - 0.1), arm)
        elif "ardoise" in l and held_by:
            arm, loc = hand(held_by)
            held_by.arms[0].rotation_euler = (math.radians(-60), math.radians(-35), 0)
            held_by.arms[1].rotation_euler = (math.radians(-60), math.radians(35), 0)
            P.slate((-loc[0] - 0.05, loc[1] - 0.12, loc[2] + 0.05), "MAËLLE — 4e B", arm)
        elif ("liste" in l or "feuille" in l) and held_by:
            arm, loc = hand(held_by)
            P.sheet((loc[0], loc[1] - 0.08, loc[2] + 0.05), arm)
        elif "carnet" in l:
            P.notebook((0.2, -1.2, 0.81), "", [], spiral=True)


def main(job_path: str):
    job = json.load(open(job_path))
    shot, tls, fps = job["shot"], job["timeline"], job["fps"]
    n = job["frames"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = fps
    sc.frame_start, sc.frame_end = 1, n

    LOCATIONS[shot["location"]](shot["mood"])
    apply_mood(shot["mood"])

    # ── Personnages ──
    chars: dict[str, Character] = {}
    specs = shot.get("characters") or []
    seed = sum(map(ord, shot["id"]))
    for i, c in enumerate(specs):
        cid = c["id"]
        key = cid if cid not in chars else f"{cid}{i}"
        x = c.get("x", 0) * X_SPACING
        y = c.get("y", 0.0)
        facing = c.get("facing", -c.get("x", 0) * 18)
        ch = Character(key, char_def(cid, job["characters"], seed + i), loc=(x, y, 0), facing=facing)
        ch.spec = c
        chars[key] = ch
    # Figurants
    rnd = random.Random(seed)
    for k in range(shot.get("extras", 0)):
        ex = rnd.uniform(-3.2, 3.2)
        ey = rnd.uniform(0.9, 2.8)
        if any(abs(ex - ch.root.location.x) < 0.5 and ey < 1.3 for ch in chars.values()):
            ey += 0.8
        e = Character(f"extra{k}", char_def("eleve", job["characters"], seed * 31 + k), loc=(ex, ey, 0),
                      facing=rnd.uniform(-25, 25))
        e.set_expression(rnd.choice(["neutral", "happy", "eager", "shocked"]) if shot.get("extras_expr") is None else shot["extras_expr"], 1)
        e.look(rnd.uniform(-1, 1), 0, 1)
        for leg in e.legs:
            leg.keyframe_insert("rotation_euler", frame=1)

    # Qui tient les accessoires : premier personnage avec un geste de tenue, sinon le premier.
    holder = next((ch for ch in chars.values() if ch.spec.get("pose") in ("hand_out", "hold", "point")), None)
    if holder is None and chars:
        holder = list(chars.values())[0]

    # ── Animation des personnages ──
    talk = {}
    for ln in tls["lines"]:
        if ln["who"] == "narrateur":
            continue
        env = wav_env(ln["file"], fps)
        for key, ch in chars.items():
            if ch.id.rstrip("0123456789") == ln["who"] or ch.spec["id"] == ln["who"]:
                arr = talk.setdefault(key, np.zeros(n + 2))
                a = int(ln["start"] * fps)
                seg = env[: max(0, min(len(env), n + 2 - a))]
                arr[a:a + len(seg)] = np.maximum(arr[a:a + len(seg)], seg)
    for key, ch in chars.items():
        c = ch.spec
        expr = c.get("expr", "neutral")
        ch.set_expression(expr, 1)
        ch.look(c.get("look", 0.0), 0, 1)
        pose(ch, c.get("pose"), 1)
        # Arrivée dans le champ
        if c.get("enter"):
            side = -1 if c["enter"] == "left" else 1
            tx = ch.root.location.x
            ch.root.location.x = tx + side * 3.0
            ch.root.keyframe_insert("location", frame=1)
            end = max(2, int(0.5 * fps))
            ch.root.location.x = tx
            ch.root.keyframe_insert("location", frame=end)
            for f in range(1, end + 1, 2):
                for j, leg in enumerate(ch.legs):
                    leg.rotation_euler.x = math.radians(30 * (1 if (f // 2 + j) % 2 else -1))
                    leg.keyframe_insert("rotation_euler", frame=f)
            for leg in ch.legs:
                leg.rotation_euler.x = 0
                leg.keyframe_insert("rotation_euler", frame=end + 1)
        # Réaction en cours de plan
        if c.get("react"):
            f = 1 + int(c["react"]["at"] * fps)
            ch.set_expression(c["react"]["expr"], f)
            if c["react"].get("pose"):
                pose(ch, c["react"]["pose"], f)
        mouth_default = EXPR.get(expr, EXPR["neutral"])[3]
        tr = talk.get(key)
        phase = rnd.uniform(0, 6)
        for f in range(1, n + 1):
            t = (f - 1) / fps
            # respiration
            ch.body.scale.z = 1 + 0.012 * math.sin(t * 2.4 + phase)
            ch.body.keyframe_insert("scale", frame=f)
            # clignement
            blink = ((t + phase) % 3.4) < 0.14
            for e in ch.eyes:
                e.scale.z = 0.12 if blink else 1.0
                e.keyframe_insert("scale", frame=f)
            # parole : bouche ouverte/fermée selon le volume, petit hochement de tête
            if tr is not None:
                speaking = tr[f - 1] > 0.02
                openm = speaking and (f % 2 == 0 or tr[f - 1] > 0.08)
                for name, m in ch.mouths.items():
                    m.hide_render = name != ("open" if openm else mouth_default)
                    m.keyframe_insert("hide_render", frame=f)
                ch.head.rotation_euler.x = math.radians(4 * math.sin(t * 9)) if speaking else 0
                ch.head.keyframe_insert("rotation_euler", frame=f)
    for ob in bpy.data.objects:
        if ob.animation_data and ob.animation_data.action:
            for layer in getattr(ob.animation_data.action, "layers", []):
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            for kp in fc.keyframe_points:
                                kp.interpolation = "CONSTANT" if fc.data_path in ("hide_render",) else "BEZIER"
            for fc in getattr(ob.animation_data.action, "fcurves", []):
                for kp in fc.keyframe_points:
                    if fc.data_path == "hide_render":
                        kp.interpolation = "CONSTANT"

    build_props(job, chars, holder)
    if any("chapeau" in p.lower() for p in shot.get("props") or []) or shot["location"] == "maison_fete":
        for key, ch in chars.items():
            if ch.spec["id"] == "lacombe":
                P.party_hat(ch)

    # ── Insert (carnet en gros plan) ──
    insert = shot.get("insert")
    target = None
    if insert:
        root, lines = P.notebook((0, 0, 0.8), insert.get("title", ""), insert["lines"])
        k = len(lines)
        dur = n / fps
        for i, o in enumerate(lines):
            appear = 1 + int((0.4 + i * (dur - 0.8) / max(1, k)) * fps)
            o.hide_render = True
            o.keyframe_insert("hide_render", frame=1)
            o.hide_render = False
            o.keyframe_insert("hide_render", frame=appear)
        from .toon import box as tbox
        tbox((0, 0, 0.77), (1.6, 1.2, 0.05), "#C9A26B", outline=False, bevel=0)
        target = (0, 0.02, 0.8)

    # ── Caméra ──
    dist, dz, lens = FRAMING[shot["framing"]]
    if target is None:
        heads = []
        for ch in chars.values():
            h = ch.d.get("height", 1.0)
            heads.append((ch.root.location.x if not ch.spec.get("enter") else ch.root.location.x, 0.0, 0.55 * h + 0.06 + 0.48 * h + ch.R * 0.92))
        if not heads:
            heads = [(0, 0, 1.2)]
        xs = [h[0] for h in heads]
        cx = sum(xs) / len(xs)
        hz = max(h[2] for h in heads) if shot["framing"] in ("très gros plan", "gros plan") else sum(h[2] for h in heads) / len(heads)
        span = max(xs) - min(xs)
        # Largeur visible = 2·d·tan(champ horizontal / 2) : on recule jusqu'à ce que tout le monde rentre.
        half_w = math.atan((24 * 9 / 16 / 2) / lens)
        need = (span + 0.75) / (2 * math.tan(half_w))
        dist = max(dist, need) if span > 0 else dist
        target = (cx, 0.0, hz + dz)
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    sc.camera = cam
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24
    tgt = bpy.data.objects.new("cam_target", None)
    sc.collection.objects.link(tgt)
    tgt.location = target
    con = cam.constraints.new("TRACK_TO")
    con.target, con.track_axis, con.up_axis = tgt, "TRACK_NEGATIVE_Z", "UP_Y"

    move = shot.get("camera", "static")
    tx, ty, tz = target
    high = 0.25 if shot["framing"] != "plan d'ensemble" else 2.0
    if insert:
        base = lambda: (tx, ty - 0.35, tz + dist)
    else:
        base = lambda: (tx, ty - dist, tz + high * (dist / 4))

    def key(f, loc, lns, tloc=None):
        cam.location = loc
        cam.data.lens = lns
        cam.keyframe_insert("location", frame=f)
        cam.data.keyframe_insert("lens", frame=f)
        if tloc is not None:
            tgt.location = tloc
            tgt.keyframe_insert("location", frame=f)

    bx, by_, bz = base()
    if move == "push_in":
        key(1, (bx, by_, bz), lens)
        key(n, (bx, by_ + dist * 0.2, bz), lens)
    elif move == "pull_out":
        key(1, (bx, by_ + dist * 0.2, bz), lens)
        key(n, (bx, by_, bz), lens)
    elif move in ("pan_left", "pan_right"):
        s = -1 if move == "pan_left" else 1
        key(1, (bx - s * 0.6, by_, bz), lens, (tx - s * 0.4, ty, tz))
        key(n, (bx + s * 0.6, by_, bz), lens, (tx + s * 0.4, ty, tz))
    elif move == "tilt_up":
        key(1, (bx, by_, 0.35), lens, (tx, ty, tz - 0.6))
        key(n, (bx, by_, 0.45), lens, (tx, ty, tz))
    elif move == "snap_zoom":
        key(1, (bx, by_, bz), lens)
        key(min(n, 4), (bx, by_, bz), lens * 1.25)
    elif move == "dolly_zoom":
        key(1, (bx, by_, bz), lens)
        key(n, (bx, by_ - dist * 0.6, bz), lens * 1.6)
    elif move == "shake":
        for f in range(1, n + 1):
            a = 0.03 * math.exp(-(f - 1) / fps * 1.5)
            key(f, (bx + a * math.sin(f * 2.1), by_, bz + a * math.cos(f * 1.7)), lens)
    else:
        key(1, (bx, by_, bz), lens)
        key(n, (bx + 0.05, by_ + 0.05, bz), lens)
    if move == "snap_zoom" and cam.animation_data:
        pass

    # ── Rendu ──
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = job["samples"]
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 1
    sc.cycles.transmission_bounces = 2
    sc.cycles.transparent_max_bounces = 8
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "None"
    sc.render.resolution_x, sc.render.resolution_y = job["res"]
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = job["out"] + "/"
    if job.get("still"):
        sc.frame_set(job["still"])
        sc.render.filepath = job["out"] + f"/still_{shot['id']}.png"
        bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    main(sys.argv[-1])
