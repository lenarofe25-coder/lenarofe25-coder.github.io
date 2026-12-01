"""Rendu PROVISOIRE de l'animatic : décors simplifiés et personnages-marionnettes.

Ce n'est pas la direction artistique finale (3D cartoon, phase 2) : ces images servent uniquement à juger
le rythme, les cadrages, les expressions et la lisibilité des sous-titres. Chaque image porte la mention
« ANIMATIC ».
"""
from __future__ import annotations

import math
import random
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
MARGIN = 1.15
CW, CH = int(W * MARGIN), int(H * MARGIN)
GROUND = 0.80 * CH

FONT_DIR = "/usr/share/fonts/opentype/inter/"
MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf"


@lru_cache(maxsize=64)
def font(name: str, size: int):
    path = MONO if name == "mono" else FONT_DIR + f"Inter-{name}.otf"
    return ImageFont.truetype(path, size)


def hex2rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def mixc(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# ───────────────────────────── Décors ─────────────────────────────

def _gradient(top, bottom, w, h):
    img = Image.new("RGB", (1, h))
    for y in range(h):
        img.putpixel((0, y), mixc(top, bottom, y / max(1, h - 1)))
    return img.resize((w, h))


def background(location: str, loc: dict, mood: str, seed: int = 0) -> Image.Image:
    d = loc["draw"]
    sky, ground, detail = hex2rgb(d["sky"]), hex2rgb(d["ground"]), hex2rgb(d["detail"])
    img = Image.new("RGB", (CW, CH))
    hz = int(0.62 * CH)
    img.paste(_gradient(shade(sky, 1.08), shade(sky, 0.9), CW, hz), (0, 0))
    img.paste(_gradient(shade(ground, 1.0), shade(ground, 0.7), CW, CH - hz), (0, hz))
    g = ImageDraw.Draw(img)
    rnd = random.Random(seed)
    # Lignes de fuite au sol
    for k in range(-8, 9):
        g.line([(CW / 2 + k * 40, hz), (CW / 2 + k * 260, CH)], fill=shade(ground, 0.9), width=3)

    if location == "cour":
        g.rectangle([0, int(0.18 * CH), CW, hz], fill=(222, 205, 170))
        for r in range(3):
            for c in range(6):
                x, y = 60 + c * 200, int(0.22 * CH) + r * 230
                g.rectangle([x, y, x + 110, y + 160], fill=(120, 160, 190))
                g.rectangle([x - 22, y, x - 4, y + 160], fill=(60, 110, 170))
                g.rectangle([x + 114, y, x + 132, y + 160], fill=(60, 110, 170))
        g.ellipse([CW / 2 - 70, int(0.12 * CH), CW / 2 + 70, int(0.12 * CH) + 140], fill=(250, 250, 245), outline=(40, 40, 40), width=8)
        for tx in (90, CW - 90):
            g.rectangle([tx - 18, int(0.40 * CH), tx + 18, hz + 40], fill=(110, 80, 50))
            g.ellipse([tx - 160, int(0.24 * CH), tx + 160, int(0.46 * CH)], fill=detail)
        for i in range(5):
            x = CW / 2 - 200 + i * 90
            g.rectangle([x, hz + 260, x + 80, hz + 340], outline=(250, 250, 250), width=6)
    elif location == "classe":
        g.rectangle([120, int(0.20 * CH), CW - 120, int(0.43 * CH)], fill=detail, outline=(120, 85, 50), width=18)
        f = font("SemiBoldItalic", 46)
        for i, t in enumerate(["3x + 7 = 22", "x = 5", "aire = π r²"]):
            g.text((180, int(0.23 * CH) + i * 80), t, font=f, fill=(235, 235, 225))
        g.rectangle([CW - 300, int(0.08 * CH), CW - 60, int(0.17 * CH)], fill=(170, 200, 220), outline=(90, 90, 90), width=6)
        for r in range(3):
            y = hz + 80 + r * 170
            for c in range(4):
                x = 80 + c * 290 + r * 10
                g.rectangle([x, y, x + 220, y + 40], fill=(196, 150, 100))
                g.rectangle([x + 20, y + 40, x + 32, y + 120], fill=(80, 80, 80))
    elif location == "couloir":
        for side in (0, 1):
            for i in range(7):
                w = 150 - i * 15
                x = (40 + i * 70) if side == 0 else (CW - 40 - i * 70 - w)
                top, bot = int(0.22 * CH) + i * 28, hz + 160 - i * 22
                g.rectangle([x, top, x + w, bot], fill=shade(detail, 1 - i * 0.04), outline=shade(detail, 0.6), width=4)
                for v in range(4):
                    g.line([x + 20, top + 30 + v * 14, x + w - 20, top + 30 + v * 14], fill=shade(detail, 0.7), width=3)
        g.rectangle([CW / 2 - 120, int(0.33 * CH), CW / 2 + 120, hz], fill=(190, 225, 235), outline=(90, 90, 90), width=8)
        g.text((CW / 2, int(0.38 * CH)), "CDI", font=font("Black", 70), fill=(60, 60, 70), anchor="mm")
        for i in range(4):
            g.rectangle([CW / 2 - 200, int(0.06 * CH) + i * 8, CW / 2 + 200, int(0.06 * CH) + i * 8 + 4], fill=(255, 255, 240))
    elif location == "vie_scolaire":
        g.rectangle([CW - 420, int(0.16 * CH), CW - 100, int(0.42 * CH)], fill=(200, 210, 220), outline=(80, 80, 80), width=8)
        for i in range(9):
            y = int(0.17 * CH) + i * 50
            g.rectangle([CW - 414, y, CW - 106, y + 20], fill=(120, 120, 110))
        for i in range(2):
            x = 80 + i * 220
            g.rectangle([x, int(0.25 * CH), x + 190, hz + 40], fill=detail, outline=shade(detail, 0.6), width=5)
            for k in range(3):
                g.rectangle([x + 70, int(0.30 * CH) + k * 230, x + 120, int(0.30 * CH) + k * 230 + 18], fill=(60, 60, 60))
        g.rectangle([60, hz + 120, CW - 60, hz + 220], fill=(140, 100, 70))
    elif location == "bureau_directeur":
        for i in range(12):
            x = i * 110
            g.rectangle([x, 0, x + 104, hz], fill=shade(sky, 1.1 + 0.05 * (i % 2)))
        for i, x in enumerate((140, 420, 700)):
            g.rectangle([x, int(0.16 * CH), x + 200, int(0.16 * CH) + 150], fill=(230, 220, 190), outline=(170, 130, 60), width=12)
        g.rectangle([CW - 160, int(0.12 * CH), CW - 70, int(0.30 * CH)], fill=(0, 85, 164))
        g.rectangle([CW - 160 + 30, int(0.12 * CH), CW - 70 - 30, int(0.30 * CH)], fill=(250, 250, 250))
        g.rectangle([CW - 160 + 60, int(0.12 * CH), CW - 70, int(0.30 * CH)], fill=(239, 65, 53))
        g.rectangle([40, hz + 140, CW - 40, hz + 300], fill=(92, 60, 40), outline=(60, 38, 24), width=10)
        g.polygon([(260, hz + 140), (330, hz + 30), (400, hz + 140)], fill=(40, 120, 70))
    elif location == "fiche":
        f = font("Bold", 40)
        for k in range(0, 13):
            y = int(0.10 * CH) + k * 110
            g.line([0, y, CW, y], fill=(60, 60, 60), width=4 if k % 2 == 0 else 2)
            g.text((30, y - 50), f"{190 - k * 10}", font=f, fill=(40, 40, 40))
    elif location == "maison_fete":
        for i in range(10):
            x = rnd.randint(40, CW - 40); y = rnd.randint(int(0.05 * CH), int(0.35 * CH))
            col = rnd.choice([(255, 107, 107), (255, 209, 102), (6, 214, 160), (17, 138, 178), (239, 71, 111)])
            g.line([x, y + 90, x + rnd.randint(-30, 30), y + 300], fill=(90, 90, 90), width=3)
            g.ellipse([x - 60, y - 75, x + 60, y + 90], fill=col)
        pts = [(i * CW / 12, int(0.08 * CH) + (40 if i % 2 else 0)) for i in range(13)]
        g.line(pts, fill=(255, 255, 255), width=6)
        for i, (x, y) in enumerate(pts[:-1]):
            g.polygon([(x, y), (x + 60, y), (x + 30, y + 80)], fill=[(255, 107, 107), (255, 209, 102), (6, 214, 160)][i % 3])
        g.rectangle([60, hz + 150, CW - 60, hz + 260], fill=(250, 245, 235))
        for i in range(6):
            x = 120 + i * 180
            g.ellipse([x, hz + 110, x + 130, hz + 170], fill=rnd.choice([(255, 90, 120), (120, 220, 120), (255, 200, 60), (120, 160, 255)]))
    return img


def mood_layer(mood: str) -> Image.Image | None:
    """Calque d'ambiance appliqué par-dessus le décor ET les personnages."""
    lay = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    g = ImageDraw.Draw(lay)
    if mood == "polar":
        g.rectangle([0, 0, CW, CH], fill=(10, 20, 40, 120))
        for k in range(-6, 22):
            y0 = k * 140
            g.polygon([(0, y0), (CW, y0 + 500), (CW, y0 + 560), (0, y0 + 60)], fill=(255, 170, 80, 38))
    elif mood == "tension":
        g.rectangle([0, 0, CW, CH], fill=(30, 50, 90, 70))
    elif mood == "revelation":
        g.rectangle([0, 0, CW, CH], fill=(40, 0, 10, 90))
    elif mood == "fete":
        g.rectangle([0, 0, CW, CH], fill=(255, 150, 80, 25))
    elif mood == "joyeux":
        g.rectangle([0, 0, CW, CH], fill=(255, 230, 150, 18))
    # Vignettage
    v = Image.new("L", (CW // 8, CH // 8), 0)
    vg = ImageDraw.Draw(v)
    strength = {"polar": 230, "revelation": 240, "tension": 170}.get(mood, 120)
    vg.ellipse([-CW // 40, -CH // 60, CW // 8 + CW // 40, CH // 8 + CH // 60], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(18)).resize((CW, CH))
    inv = Image.eval(v, lambda a: int((255 - a) * strength / 255))
    dark = Image.new("RGBA", (CW, CH), (0, 0, 0, 255))
    dark.putalpha(inv)
    return Image.alpha_composite(lay, dark)


# ───────────────────────────── Personnages ─────────────────────────────

EXPR = {
    #            brow  browy  pupil  look      lid   mouth       extra
    "neutral":   (0,    0,    1.0,  (0, 0),   1.0, ("smile", 0.15), None),
    "happy":     (-6,  -0.06, 1.0,  (0, 0),   1.0, ("smile", 0.6), None),
    "grin":      (-8,  -0.08, 1.0,  (0, 0),   0.75, ("grin", 1.0), "blush"),
    "shocked":   (-10, -0.18, 0.55, (0, 0),   1.15, ("o", 1.0), None),
    "suspicious": (16,  0.04, 0.9,  (0.35, 0), 0.45, ("flat", 0), None),
    "panic":     (-22, -0.14, 0.42, (0, 0),   1.15, ("wavy", 1.0), "sweat"),
    "confused":  ("one", 0,   0.9,  (0.2, -0.35), 1.0, ("side", 0.3), None),
    "smug":      ("one", 0,   0.95, (-0.2, 0), 0.55, ("smirk", 0.5), None),
    "stern":     (22,   0.06, 0.9,  (0, 0),   0.75, ("smile", -0.25), None),
    "sheepish":  (-16, -0.04, 1.0,  (0.4, 0.3), 0.9, ("smile", 0.3), "blush"),
    "deadpan":   (0,    0.05, 0.85, (0, 0),   0.5, ("flat", 0), None),
    "eager":     (-12, -0.12, 1.2,  (0, -0.1), 1.1, ("open_smile", 0.8), "sparkle"),
    "angry":     (28,   0.08, 0.8,  (0, 0),   0.8, ("open_frown", 0.6), None),
    "sad":       (-20, -0.04, 1.0,  (0, 0.3), 0.85, ("smile", -0.4), None),
}


def draw_character(lay: Image.Image, draw: dict, expr: str, cx: float, scale: float,
                   mouth_open: float = 0.0, blink: bool = False, ghost: bool = False):
    g = ImageDraw.Draw(lay)
    R = 105 * scale
    tall = draw.get("tall", False)
    if scale >= 1.0:
        hy = 0.42 * CH
    else:
        hy = GROUND - (5.4 if tall else 4.85) * R
    skin, hair, cloth, accent = (hex2rgb(draw[k]) for k in ("skin", "hair", "cloth", "accent"))
    if ghost:
        skin, hair, cloth = shade(skin, 0.85), shade(hair, 0.85), shade(cloth, 0.85)
    outline = shade(skin, 0.55)
    ow = max(2, int(R * 0.045))

    # Corps
    th = R * (2.9 if tall else 2.4)
    top = hy + 0.8 * R
    g.rounded_rectangle([cx - 1.15 * R, top, cx + 1.15 * R, top + th], radius=int(0.7 * R), fill=cloth, outline=shade(cloth, 0.6), width=ow)
    g.ellipse([cx - 0.35 * R, top - 0.05 * R, cx + 0.35 * R, top + 0.35 * R], fill=skin)
    if scale < 1.0:
        for side in (-1, 1):
            g.rounded_rectangle([cx + side * 0.55 * R - 0.32 * R, top + th - 0.1 * R, cx + side * 0.55 * R + 0.32 * R, top + th + 1.6 * R],
                                radius=int(0.2 * R), fill=(50, 60, 90))
            g.ellipse([cx + side * 0.55 * R - 0.42 * R, top + th + 1.45 * R, cx + side * 0.55 * R + 0.48 * R, top + th + 1.85 * R], fill=(240, 240, 240))
    # Bras
    for side in (-1, 1):
        g.rounded_rectangle([cx + side * 1.15 * R - 0.28 * R, top + 0.2 * R, cx + side * 1.15 * R + 0.28 * R, top + 2.0 * R],
                            radius=int(0.25 * R), fill=shade(cloth, 0.9), outline=shade(cloth, 0.6), width=ow)
        g.ellipse([cx + side * 1.15 * R - 0.25 * R, top + 1.85 * R, cx + side * 1.15 * R + 0.25 * R, top + 2.3 * R], fill=skin)

    style = draw.get("hair_style", "short")
    # Cheveux arrière
    if style in ("long", "bob"):
        bottom = hy + (1.9 * R if style == "long" else 0.8 * R)
        g.rounded_rectangle([cx - 1.18 * R, hy - 0.9 * R, cx + 1.18 * R, bottom], radius=int(0.6 * R), fill=hair)
    if style == "ponytail":
        g.ellipse([cx + 0.7 * R, hy - 0.6 * R, cx + 1.6 * R, hy + 1.2 * R], fill=hair)
    if style == "bun":
        g.ellipse([cx - 0.55 * R, hy - 1.75 * R, cx + 0.55 * R, hy - 0.75 * R], fill=hair)
        g.ellipse([cx - 0.4 * R, hy - 0.98 * R, cx + 0.4 * R, hy - 0.78 * R], fill=accent)

    # Tête
    g.ellipse([cx - 1.0 * R, hy - 1.0 * R, cx + 1.0 * R, hy + 1.0 * R], fill=skin, outline=outline, width=ow)
    for side in (-1, 1):
        g.ellipse([cx + side * 1.0 * R - 0.15 * R, hy - 0.05 * R, cx + side * 1.0 * R + 0.15 * R, hy + 0.3 * R], fill=skin, outline=outline, width=ow)

    # Cheveux avant
    if style in ("short", "bun", "long", "ponytail", "bob", "curly", "bowl"):
        g.chord([cx - 1.05 * R, hy - 1.08 * R, cx + 1.05 * R, hy + 0.6 * R], 180, 360, fill=hair)
    if style == "curly":
        for k in range(9):
            a = math.pi + k * math.pi / 8
            g.ellipse([cx + math.cos(a) * R - 0.3 * R, hy + math.sin(a) * R - 0.3 * R, cx + math.cos(a) * R + 0.3 * R, hy + math.sin(a) * R + 0.3 * R], fill=hair)
    if style == "bowl":
        g.rectangle([cx - 1.05 * R, hy - 0.4 * R, cx + 1.05 * R, hy - 0.22 * R], fill=hair)
    if style == "spiky":
        g.chord([cx - 1.03 * R, hy - 1.03 * R, cx + 1.03 * R, hy + 0.3 * R], 180, 360, fill=hair)
        for k in range(5):
            x = cx - 0.8 * R + k * 0.4 * R
            g.polygon([(x - 0.25 * R, hy - 0.8 * R), (x + 0.1 * R, hy - 1.55 * R), (x + 0.3 * R, hy - 0.8 * R)], fill=hair)
    if style == "buzz":
        g.chord([cx - 1.0 * R, hy - 1.0 * R, cx + 1.0 * R, hy - 0.1 * R], 180, 360, fill=mixc(hair, skin, 0.35))
    if style == "horseshoe":
        for side in (-1, 1):
            g.ellipse([cx + side * 0.95 * R - 0.25 * R, hy - 0.45 * R, cx + side * 0.95 * R + 0.25 * R, hy + 0.35 * R], fill=hair)
        g.arc([cx - 0.6 * R, hy - 0.9 * R, cx - 0.1 * R, hy - 0.6 * R], 200, 320, fill=(255, 255, 255), width=ow)

    brow, browy, pup, look, lid, (mouth, mv), extra = EXPR.get(expr, EXPR["neutral"])
    # Yeux (grands, expressifs)
    ey = hy - 0.05 * R
    er = 0.34 * R
    for side in (-1, 1):
        ex = cx + side * 0.42 * R
        if blink:
            g.arc([ex - er, ey - er * 0.4, ex + er, ey + er * 0.6], 20, 160, fill=(40, 30, 30), width=max(3, int(0.06 * R)))
            continue
        eh = er * 1.25 * lid
        g.ellipse([ex - er, ey - eh, ex + er, ey + er * 1.25], fill=(255, 255, 255), outline=(40, 30, 30), width=ow)
        if lid < 1:
            g.rectangle([ex - er - 2, ey - er * 1.3, ex + er + 2, ey - eh + 2], fill=skin)
            g.line([ex - er, ey - eh, ex + er, ey - eh], fill=(40, 30, 30), width=max(3, int(0.06 * R)))
        pr = er * 0.62 * pup
        px, py = ex + look[0] * er * 0.45, ey + 0.15 * er + look[1] * er * 0.45
        g.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(60, 40, 30))
        g.ellipse([px - pr * 0.55, py - pr * 0.55, px + pr * 0.55, py + pr * 0.55], fill=(10, 10, 10))
        hl = pr * (0.55 if extra == "sparkle" else 0.35)
        g.ellipse([px - pr * 0.6, py - pr * 0.7, px - pr * 0.6 + hl, py - pr * 0.7 + hl], fill=(255, 255, 255))
        # Sourcils
        by = ey - er * 1.55 + browy * R
        if brow == "one":
            ang = -14 if side == 1 else 4
            by2 = by - (0.18 * R if side == 1 else 0)
        else:
            ang = brow * side
            by2 = by
        dx = 0.32 * R
        dy = math.tan(math.radians(ang)) * dx
        g.line([ex - dx, by2 - dy, ex + dx, by2 + dy], fill=shade(hair, 0.8), width=max(4, int(0.11 * R)))
    if draw.get("glasses"):
        for side in (-1, 1):
            ex = cx + side * 0.42 * R
            g.ellipse([ex - er * 1.25, ey - er * 1.25, ex + er * 1.25, ey + er * 1.4], outline=(20, 20, 20), width=max(4, int(0.08 * R)))
        g.line([cx - 0.1 * R, ey, cx + 0.1 * R, ey], fill=(20, 20, 20), width=max(4, int(0.07 * R)))

    # Nez, joues
    g.arc([cx - 0.12 * R, hy + 0.15 * R, cx + 0.12 * R, hy + 0.35 * R], 20, 160, fill=outline, width=ow)
    if extra == "blush":
        for side in (-1, 1):
            g.ellipse([cx + side * 0.62 * R - 0.2 * R, hy + 0.28 * R, cx + side * 0.62 * R + 0.2 * R, hy + 0.42 * R], fill=(240, 130, 130))
    if extra == "sweat":
        sx, sy = cx + 0.85 * R, hy - 0.6 * R
        g.polygon([(sx, sy - 0.25 * R), (sx - 0.12 * R, sy), (sx + 0.12 * R, sy)], fill=(140, 200, 255))
        g.ellipse([sx - 0.12 * R, sy - 0.1 * R, sx + 0.12 * R, sy + 0.14 * R], fill=(140, 200, 255))

    # Moustache / barbe
    if draw.get("beard"):
        g.chord([cx - 0.95 * R, hy - 0.2 * R, cx + 0.95 * R, hy + 1.05 * R], 0, 180, fill=hair)
    my = hy + 0.58 * R
    mw = 0.32 * R
    dark = (90, 30, 40)
    if mouth_open > 0.05:
        h = 0.08 * R + mouth_open * 0.32 * R
        g.ellipse([cx - mw * 0.8, my - h / 2, cx + mw * 0.8, my + h / 2], fill=dark)
        g.chord([cx - mw * 0.5, my, cx + mw * 0.5, my + h / 2], 0, 180, fill=(230, 100, 110))
    elif mouth == "smile":
        if mv >= 0:
            g.arc([cx - mw, my - 0.25 * R * mv - 2, cx + mw, my + 0.25 * R * mv + 2], 10, 170, fill=dark, width=max(3, int(0.07 * R)))
        else:
            g.arc([cx - mw, my, cx + mw, my + 0.5 * R * -mv + 2], 200, 340, fill=dark, width=max(3, int(0.07 * R)))
    elif mouth == "grin":
        g.chord([cx - mw * 1.3, my - 0.25 * R, cx + mw * 1.3, my + 0.35 * R], 0, 180, fill=dark)
        g.chord([cx - mw * 1.1, my - 0.2 * R, cx + mw * 1.1, my + 0.15 * R], 0, 180, fill=(255, 255, 255))
    elif mouth == "o":
        g.ellipse([cx - 0.16 * R, my - 0.12 * R, cx + 0.16 * R, my + 0.3 * R], fill=dark)
    elif mouth == "flat":
        g.line([cx - mw * 0.8, my, cx + mw * 0.8, my], fill=dark, width=max(3, int(0.07 * R)))
    elif mouth == "wavy":
        pts = [(cx - mw + k * mw / 4, my + (0.05 * R if k % 2 else -0.05 * R)) for k in range(9)]
        g.line(pts, fill=dark, width=max(3, int(0.06 * R)))
    elif mouth == "side":
        g.line([cx - mw * 0.3, my + 0.04 * R, cx + mw * 0.9, my - 0.06 * R], fill=dark, width=max(3, int(0.07 * R)))
    elif mouth == "smirk":
        g.arc([cx - mw * 0.2, my - 0.2 * R, cx + mw * 1.1, my + 0.1 * R], 20, 120, fill=dark, width=max(3, int(0.07 * R)))
    elif mouth == "open_smile":
        g.chord([cx - mw, my - 0.12 * R, cx + mw, my + 0.38 * R], 0, 180, fill=dark)
        g.chord([cx - mw * 0.5, my + 0.12 * R, cx + mw * 0.5, my + 0.36 * R], 0, 180, fill=(230, 100, 110))
    elif mouth == "open_frown":
        g.chord([cx - mw, my - 0.05 * R, cx + mw, my + 0.45 * R], 180, 360, fill=dark)
    if draw.get("mustache"):
        g.polygon([(cx - 0.4 * R, my - 0.1 * R), (cx, my - 0.18 * R), (cx + 0.4 * R, my - 0.1 * R), (cx, my - 0.08 * R)], fill=hair)
    return hy, R


# ───────────────────────────── Accessoires et inserts ─────────────────────────────

def prop_chips(lay: Image.Image, props: list[str]):
    """Accessoires importants, en étiquettes fixes au-dessus de la note de mise en scène."""
    g = ImageDraw.Draw(lay)
    f = font("Bold", 34)
    y = 1490 - 80 * (len(props) - 1)
    for p in props:
        tw = g.textlength(p, font=f)
        x = W / 2 - tw / 2
        g.rounded_rectangle([x - 30, y - 12, x + tw + 30, y + 52], radius=32, fill=(255, 250, 235, 235), outline=(40, 40, 40), width=4)
        g.text((x, y), p, font=f, fill=(30, 30, 30))
        y += 80


def notebook(lay: Image.Image, title: str, lines: list[str], reveal: int):
    g = ImageDraw.Draw(lay)
    x0, y0, x1, y1 = 120, int(0.20 * CH), CW - 120, int(0.70 * CH)
    shadow = Image.new("RGBA", lay.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rectangle([x0 + 24, y0 + 30, x1 + 24, y1 + 30], fill=(0, 0, 0, 120))
    lay.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(20)))
    g.rectangle([x0, y0, x1, y1], fill=(252, 250, 240))
    for y in range(y0 + 210, y1, 92):
        g.line([x0, y, x1, y], fill=(170, 200, 235), width=3)
    g.line([x0 + 120, y0, x0 + 120, y1], fill=(235, 120, 120), width=4)
    for k in range(10):
        cy = y0 + 60 + k * ((y1 - y0 - 80) / 10)
        g.ellipse([x0 - 22, cy - 18, x0 + 22, cy + 18], outline=(110, 110, 120), width=8)
    g.text((x0 + 150, y0 + 70), title, font=font("BoldItalic", 52), fill=(110, 40, 160))
    f = font("SemiBoldItalic", 56)
    for i, ln in enumerate(lines[:reveal]):
        g.text((x0 + 150, y0 + 210 + i * 92 - 66), ln, font=f, fill=(80, 40, 140))


def extras(lay: Image.Image, n: int, seed: int, draw_tpl: dict, expr="neutral"):
    rnd = random.Random(seed)
    cloth = ["#8AB0AB", "#F4A261", "#E76F51", "#2A9D8F", "#E9C46A", "#6D597A", "#B56576", "#457B9D", "#90BE6D"]
    hairs = ["#2B2118", "#4A3424", "#C49A6C", "#121212", "#7A3B22"]
    skins = ["#F2C9A5", "#8D5A3B", "#E8B98F", "#D9A47E", "#F6D2BC", "#B07A55"]
    styles = ["short", "long", "ponytail", "bob", "curly", "spiky", "bun"]
    for i in range(n):
        d = dict(draw_tpl)
        d.update(cloth=rnd.choice(cloth), hair=rnd.choice(hairs), skin=rnd.choice(skins),
                 hair_style=rnd.choice(styles), accent="#FFFFFF")
        row = i % 2
        s = 0.36 if row == 0 else 0.46
        x = rnd.uniform(0.06, 0.94) * CW
        tmp = Image.new("RGBA", lay.size, (0, 0, 0, 0))
        draw_character(tmp, d, expr, x, s, ghost=True)
        if row == 0:
            tmp = tmp.transform(tmp.size, Image.AFFINE, (1, 0, 0, 0, 1, 160))
        lay.alpha_composite(tmp)
