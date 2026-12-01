"""Chargement de la bible et des épisodes, chemins de travail."""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
BIBLE = ROOT / "bible"
EPISODES = ROOT / "episodes"
BUILD = ROOT / "build"
CACHE = ROOT / ".cache"

BEATS = ["hook", "setup", "escalation", "revelation", "chute"]


def _load(path: Path):
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)


def digest(*parts) -> str:
    h = hashlib.sha1()
    for p in parts:
        h.update(json.dumps(p, sort_keys=True, ensure_ascii=False).encode())
    return h.hexdigest()[:16]


@dataclass
class Line:
    who: str
    text: str
    fx: str | None = None


@dataclass
class Shot:
    raw: dict
    lines: list[Line] = field(default_factory=list)

    def __getattr__(self, name):
        try:
            return self.raw[name]
        except KeyError as e:
            raise AttributeError(name) from e

    def get(self, key, default=None):
        return self.raw.get(key, default)


def _parse_lines(raw_lines) -> list[Line]:
    out = []
    for item in raw_lines or []:
        if "who" in item:
            out.append(Line(item["who"], item["text"], item.get("fx")))
        else:
            ((who, text),) = item.items()
            out.append(Line(who, text))
    return out


@dataclass
class Episode:
    dir: Path
    data: dict
    shots: list[Shot]

    @property
    def id(self) -> str:
        return self.data["id"]

    @property
    def build(self) -> Path:
        p = BUILD / self.dir.name
        p.mkdir(parents=True, exist_ok=True)
        return p


@dataclass
class Bible:
    style: dict
    characters: dict
    locations: dict
    voices: dict


def load_bible() -> Bible:
    return Bible(
        style=_load(BIBLE / "style.yaml"),
        characters=_load(BIBLE / "characters.yaml"),
        locations=_load(BIBLE / "locations.yaml"),
        voices=_load(BIBLE / "voices.yaml"),
    )


def find_episode(ref: str) -> Path:
    p = Path(ref)
    if p.is_dir() and (p / "episode.yaml").exists():
        return p.resolve()
    matches = sorted(d for d in EPISODES.iterdir() if d.is_dir() and d.name.startswith(ref))
    if len(matches) != 1:
        raise SystemExit(f"Épisode introuvable ou ambigu : {ref!r} ({[m.name for m in matches]})")
    return matches[0]


def load_episode(ref: str) -> Episode:
    d = find_episode(ref)
    data = _load(d / "episode.yaml")
    shots = [Shot(s, _parse_lines(s.get("lines"))) for s in data["shots"]]
    return Episode(d, data, shots)
