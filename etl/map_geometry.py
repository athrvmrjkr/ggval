"""Map bounds, coordinate normalization, aim-ray projection, and callout zones."""

from __future__ import annotations

import math
from dataclasses import dataclass

# Verified directly against GRID `map.bounds` across all 13 maps in the dataset.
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

THREE_SITE_MAPS = frozenset({"haven", "lotus"})


@dataclass(frozen=True)
class NormalizedPoint:
    nx: float
    ny: float


def clamp01(val: float) -> float:
    return max(0.0, min(1.0, val))


def normalize_point(
    map_name: str,
    x: float,
    y: float,
    bounds_override: dict[str, dict[str, float]] | None = None,
) -> NormalizedPoint:
    """Convert raw GRID cm coordinates into [0, 1] tactical map coordinates."""
    key = map_name.strip().lower()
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
    """Map normalized coordinates to a human-readable tactical callout zone.

    Uses standard VALORANT tactical grid semantics (Defender side top, Attacker side bottom)
    with 3-site awareness for Haven and Lotus.
    """
    m = map_name.strip().lower()
    if m == "fracture":
        # Fracture has defenders centered and attackers on north/south flanks
        if 0.34 <= nx <= 0.66 and 0.34 <= ny <= 0.66:
            return "Defender Core / Mid"
        if nx < 0.34:
            return "B Site / Dish-Arcade" if ny < 0.5 else "B Main / Tree"
        if nx > 0.66:
            return "A Site / Drop" if ny < 0.5 else "A Main / Sands"
        return "North Spawn" if ny < 0.34 else "South Spawn"

    if ny < 0.22:
        if nx < 0.32:
            return "B Back / CT Link"
        if nx > 0.68:
            return "A Heaven / CT Link"
        return "Defender Spawn"

    if ny > 0.78:
        return "Attacker Spawn / Lobby"

    if m in THREE_SITE_MAPS:
        if nx < 0.30:
            return "C Site" if ny < 0.48 else "C Long / Lobby"
        if nx < 0.56:
            return "B Site" if ny < 0.50 else "Mid / Link"
        if nx < 0.72:
            return "A Link / Tree" if ny < 0.50 else "A Lobby"
        return "A Site" if ny < 0.48 else "A Main"

    # Standard 2-site maps (Ascent, Bind, Split, Icebox, Breeze, Pearl, Sunset, Abyss, Corrode)
    if nx < 0.34:
        if ny < 0.45:
            return "B Site"
        if ny < 0.64:
            return "B Main / Choke"
        return "B Lobby"
    if nx > 0.66:
        if ny < 0.45:
            return "A Site"
        if ny < 0.64:
            return "A Main / Choke"
        return "A Lobby"
    if ny < 0.44:
        return "Mid / Market-Link"
    return "Mid / Courtyard"


def classify_time_bucket(elapsed_s: float) -> str:
    """Bucket round elapsed seconds into standard coach timing windows."""
    if elapsed_s < 20.0:
        return "0-20s"
    if elapsed_s < 40.0:
        return "20-40s"
    if elapsed_s < 70.0:
        return "40-70s"
    return "70s+"


def classify_posture(side: str, ny: float) -> str:
    """Classify Operator/sniper posture based on map depth and side."""
    s = side.lower()
    if s == "defender":
        # Closer to attacker half (higher ny) early = aggressive forward angle
        return "Aggressive Forward" if ny >= 0.42 else "Passive Anchor"
    # Attacker: pushing past mid into defender half (lower ny) = aggressive forward
    return "Aggressive Forward" if ny <= 0.48 else "Passive Hold"
