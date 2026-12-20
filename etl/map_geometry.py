"""Official VALORANT minimap projection, aim-ray projection, and nearest callout lookup."""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

_TRANSFORMS_PATH = Path(__file__).with_name("valorant_map_transforms.json")

# Fallback bounds when a map isn't in valorant_map_transforms.json
MAP_BOUNDS: dict[str, dict[str, dict[str, float]]] = {
    "abyss": {"min": {"x": -6000.0, "y": -6800.0}, "max": {"x": 6000.0, "y": 5800.0}},
    "ascent": {"min": {"x": -4850.0, "y": -11100.0}, "max": {"x": 7550.0, "y": 2200.0}},
    "bind": {"min": {"x": 100.0, "y": -7300.0}, "max": {"x": 16100.0, "y": 6050.0}},
    "breeze": {"min": {"x": -1650.0, "y": -6200.0}, "max": {"x": 11450.0, "y": 7200.0}},
    "corrode": {"min": {"x": -6000.0, "y": -7100.0}, "max": {"x": 6000.0, "y": 6500.0}},
    "fracture": {"min": {"x": 3000.0, "y": -6850.0}, "max": {"x": 13900.0, "y": 4700.0}},
    "haven": {"min": {"x": -3700.0, "y": -14100.0}, "max": {"x": 7450.0, "y": -1800.0}},
    "icebox": {"min": {"x": -8300.0, "y": -5200.0}, "max": {"x": 3100.0, "y": 7200.0}},
    "lotus": {"min": {"x": 300.0, "y": -5500.0}, "max": {"x": 11000.0, "y": 6550.0}},
    "pearl": {"min": {"x": -500.0, "y": -6100.0}, "max": {"x": 11250.0, "y": 6550.0}},
    "split": {"min": {"x": -3450.0, "y": -10050.0}, "max": {"x": 8300.0, "y": 950.0}},
    "summit": {"min": {"x": 300.0, "y": -50.0}, "max": {"x": 12700.0, "y": 10250.0}},
    "sunset": {"min": {"x": -6000.0, "y": -5800.0}, "max": {"x": 6450.0, "y": 6000.0}},
}


@dataclass(frozen=True)
class NormalizedPoint:
    nx: float
    ny: float


@lru_cache(maxsize=1)
def load_map_transforms() -> dict[str, dict]:
    if _TRANSFORMS_PATH.exists():
        return json.loads(_TRANSFORMS_PATH.read_text(encoding="utf-8"))
    return {}


def clamp01(val: float) -> float:
    return max(0.0, min(1.0, val))


def normalize_point(
    map_name: str,
    x: float,
    y: float,
    bounds_override: dict[str, dict[str, float]] | None = None,
) -> NormalizedPoint:
    """Convert raw GRID/UE4 cm coordinates into [0, 1] minimap PNG coordinates.

    Uses Riot's official minimap projection:
      nx = y * xMultiplier + xScalarToAdd
      ny = x * yMultiplier + yScalarToAdd
    """
    key = map_name.strip().lower()
    transforms = load_map_transforms()
    tr = transforms.get(key)
    if tr and tr.get("xMultiplier") and tr.get("yMultiplier"):
        nx = y * float(tr["xMultiplier"]) + float(tr["xScalarToAdd"])
        ny = x * float(tr["yMultiplier"]) + float(tr["yScalarToAdd"])
        return NormalizedPoint(nx=round(clamp01(nx), 4), ny=round(clamp01(ny), 4))

    bounds = bounds_override or MAP_BOUNDS.get(key)
    if not bounds:
        return NormalizedPoint(0.5, 0.5)
    xmin = float(bounds["min"]["x"])
    xmax = float(bounds["max"]["x"])
    ymin = float(bounds["min"]["y"])
    ymax = float(bounds["max"]["y"])
    dx = xmax - xmin or 1.0
    dy = ymax - ymin or 1.0
    return NormalizedPoint(
        nx=round(clamp01((x - xmin) / dx), 4),
        ny=round(clamp01((y - ymin) / dy), 4),
    )


def scale_cm_to_norm(map_name: str, cm: float) -> float:
    """Convert an in-game distance (cm) to normalized [0, 1] minimap radius."""
    key = map_name.strip().lower()
    tr = load_map_transforms().get(key)
    if tr and tr.get("xMultiplier"):
        return round(abs(float(tr["xMultiplier"])) * cm, 4)
    return round(cm / 13000.0, 4)


def project_aim_point(
    map_name: str,
    x: float,
    y: float,
    view_x: float,
    view_y: float,
    distance_cm: float,
    bounds_override: dict[str, dict[str, float]] | None = None,
) -> NormalizedPoint:
    """Project an ability cast position along its 2D unit aim vector."""
    norm = math.hypot(view_x, view_y)
    if norm > 1e-6:
        ux = view_x / norm
        uy = view_y / norm
    else:
        ux, uy = 0.0, 0.0
    tx = x + ux * distance_cm
    ty = y + uy * distance_cm
    return normalize_point(map_name, tx, ty, bounds_override=bounds_override)


def infer_callout_zone(map_name: str, nx: float, ny: float) -> str:
    """Find the nearest official VALORANT callout name on the minimap."""
    key = map_name.strip().lower()
    tr = load_map_transforms().get(key)
    callouts = (tr or {}).get("callouts") or []
    if callouts:
        best_label = callouts[0]["label"]
        best_d2 = float("inf")
        for c in callouts:
            dx = nx - float(c["nx"])
            dy = ny - float(c["ny"])
            d2 = dx * dx + dy * dy
            if d2 < best_d2:
                best_d2 = d2
                best_label = c["label"]
        return best_label

    if nx < 0.35:
        return "Defender Side"
    if nx > 0.65:
        return "Attacker Side"
    return "Mid"


def classify_time_bucket(elapsed_s: float) -> str:
    """Bucket round elapsed seconds into standard coach timing windows."""
    if elapsed_s < 20.0:
        return "0-20s"
    if elapsed_s < 40.0:
        return "20-40s"
    if elapsed_s < 70.0:
        return "40-70s"
    return "70s+"


def classify_posture(side: str, nx: float, ny: float = 0.5, map_name: str = "") -> str:
    """Classify Operator/sniper posture relative to official spawn anchors."""
    key = map_name.strip().lower()
    tr = load_map_transforms().get(key)
    callouts = (tr or {}).get("callouts") or []

    def_pt = next((c for c in callouts if "defender" in c["label"].lower() and "spawn" in c["label"].lower()), None)
    atk_pt = next((c for c in callouts if "attacker" in c["label"].lower() and "spawn" in c["label"].lower()), None)

    if def_pt and atk_pt:
        dx = float(atk_pt["nx"]) - float(def_pt["nx"])
        dy = float(atk_pt["ny"]) - float(def_pt["ny"])
        len2 = dx * dx + dy * dy
        if len2 > 1e-6:
            # 0.0 = Defender Spawn, 1.0 = Attacker Spawn
            depth = ((nx - float(def_pt["nx"])) * dx + (ny - float(def_pt["ny"])) * dy) / len2
            s = side.lower()
            if s == "defender":
                return "Aggressive Forward" if depth >= 0.40 else "Passive Anchor"
            return "Aggressive Forward" if depth <= 0.60 else "Passive Hold"

    # Generic fallback when spawn callouts absent
    s = side.lower()
    if s == "defender":
        return "Aggressive Forward" if nx >= 0.48 else "Passive Anchor"
    return "Aggressive Forward" if nx <= 0.52 else "Passive Hold"
