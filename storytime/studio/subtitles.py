"""Sous-titres ASS style TikTok : groupes de mots, mot prononcé surligné, incrustations « polar »."""
from __future__ import annotations

from pathlib import Path

from .project import Bible, Episode


def _ts(t: float) -> str:
    t = max(0, t)
    h, r = divmod(t, 3600)
    m, s = divmod(r, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def _ass_color(hex_rgb: str, alpha: str = "00") -> str:
    h = hex_rgb.lstrip("#")
    return f"&H{alpha}{h[4:6]}{h[2:4]}{h[0:2]}".upper()


def _esc(s: str) -> str:
    return s.replace("{", "(").replace("}", ")").replace("\n", " ")


def _chunks(words: list[dict], max_words: int) -> list[list[dict]]:
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= max_words or w["w"][-1] in ".!?…,":
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def build_ass(ep: Episode, bible: Bible, tl: dict, out: Path) -> None:
    st = bible.style["subtitles"]
    W, H = bible.style["format"]["width"], bible.style["format"]["height"]
    white, hi = _ass_color(st["color"]), _ass_color(st["highlight"])
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,{st['font']} {'ExtraBold' if st.get('mode') == 'word' else 'Black'},{st['size']},{white},{white},&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,{st['outline']},{0 if st.get('mode') == 'word' else 3},2,90,90,{st['margin_v']},1
Style: Speaker,{st['font']} Black,40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,2,0,3,10,0,2,90,90,{st['margin_v'] + st['size'] * 2 + 30},1
Style: Stamp,{st['font']} Black,58,&H00FFFFFF,&H00FFFFFF,&H002B2BD9,&H00000000,-1,0,0,0,100,100,3,0,3,16,0,8,60,60,330,1
Style: Time,JetBrains Mono ExtraBold,58,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,4,0,3,18,0,8,60,60,330,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    for s in tl["shots"]:
        base = s["start"]
        shot = next(x for x in ep.shots if x.id == s["id"])
        # Incrustations (désactivées en mode « mot » : seuls les mots de la voix apparaissent)
        for o in ([] if st.get("mode") == "word" else shot.get("overlays") or []):
            a = base + o.get("at", 0)
            b = base + s["duration"]
            if o.get("style", "stamp") == "stamp":
                txt = (r"{\frz4\fscx160\fscy160\alpha&HFF&"
                       r"\t(0,140,\fscx100\fscy100\alpha&H00&)}" + _esc(o["text"]))
                ev.append(f"Dialogue: 2,{_ts(a)},{_ts(b)},Stamp,,0,0,0,,{txt}")
            else:
                full = _esc(o["text"])
                # Effet machine à écrire.
                step = 0.045
                for k in range(1, len(full) + 1):
                    ka, kb = a + (k - 1) * step, (a + k * step) if k < len(full) else b
                    ev.append(f"Dialogue: 2,{_ts(ka)},{_ts(kb)},Time,,0,0,0,,{full[:k]}")
        # Répliques
        if st.get("mode") == "word":
            # Uniquement les mots de la voix, 1 ou 2 à la fois, blanc cerné de noir. Rien d'autre à l'écran.
            k = st.get("words_per_card", 2)
            for ln in s["lines"]:
                ws = ln["words"]
                cards, cur = [], []
                for w in ws:
                    cur.append(w)
                    if len(cur) >= k or w["w"][-1] in ".!?…,;:":
                        cards.append(cur)
                        cur = []
                if cur:
                    cards.append(cur)
                for i, c in enumerate(cards):
                    a = base + c[0]["start"]
                    b = base + (cards[i + 1][0]["start"] if i + 1 < len(cards) else ln["end"] + 0.15)
                    ev.append(f"Dialogue: 0,{_ts(a)},{_ts(b)},Sub,,0,0,0,,{_esc(' '.join(x['w'] for x in c))}")
            continue
        for ln in s["lines"]:
            spk = bible.characters.get(ln["who"], {})
            hl = hi if ln["who"] == "narrateur" else _ass_color(spk.get("draw", {}).get("sub", st["highlight"]))
            if ln["who"] != "narrateur":
                name = spk.get("name", ln["who"]).upper()
                a, b = base + ln["start"], base + ln["end"] + 0.1
                ev.append(f"Dialogue: 1,{_ts(a)},{_ts(b)},Speaker,,0,0,0,,"
                          f"{{\\3c{_ass_color(spk.get('draw', {}).get('cloth', '#333333'))}}}{_esc(name)}")
            chunks = _chunks(ln["words"], st["max_words"])
            for ci, ch in enumerate(chunks):
                for wi, w in enumerate(ch):
                    a = base + w["start"]
                    if wi + 1 < len(ch):
                        b = base + ch[wi + 1]["start"]
                    elif ci + 1 < len(chunks):
                        b = base + chunks[ci + 1][0]["start"]
                    else:
                        b = base + ln["end"] + 0.1
                    parts = []
                    for k, x in enumerate(ch):
                        word = _esc(x["w"]).upper()
                        if k == wi:
                            parts.append(f"{{\\c{hl}\\fscx112\\fscy112}}{word}{{\\c{white}\\fscx100\\fscy100}}")
                        else:
                            parts.append(word)
                    pop = r"{\fscx92\fscy92\t(0,80,\fscx100\fscy100)}" if wi == 0 else ""
                    ev.append(f"Dialogue: 0,{_ts(a)},{_ts(b)},Sub,,0,0,0,,{pop}{' '.join(parts)}")
    out.write_text(head + "\n".join(ev) + "\n", encoding="utf-8")
