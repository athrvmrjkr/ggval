"""VALORANT ability, weapon, and tactical taxonomy for GGVAL scouting."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class AbilityMeta:
    id: str
    display_name: str
    agent: str
    category: str  # placeable_sentinel | recon | smoke | stall | flash | other
    default_proj_cm: float  # estimated forward projection distance along view vector


# Categories prioritized for VALORANT coaches (Sentinels first per submission spec)
ABILITY_CATEGORIES = (
    "placeable_sentinel",
    "recon",
    "smoke",
    "stall",
    "flash",
    "other",
)

SENTINEL_AGENTS = frozenset({"cypher", "killjoy", "vyse", "chamber", "deadlock", "sage", "veto"})

HIGH_IMPACT_WEAPONS = frozenset({"operator", "odin", "outlaw"})

WEAPON_TIERS: dict[str, str] = {
    "operator": "sniper_heavy",
    "outlaw": "sniper_mid",
    "marshal": "sniper_eco",
    "odin": "heavy_lmg",
    "ares": "heavy_lmg",
    "vandal": "rifle",
    "phantom": "rifle",
    "guardian": "rifle",
    "bulldog": "rifle",
    "spectre": "smg",
    "stinger": "smg",
    "judge": "shotgun",
    "bucky": "shotgun",
    "sheriff": "sidearm",
    "ghost": "sidearm",
    "bandit": "sidearm",
    "frenzy": "sidearm",
    "shorty": "sidearm",
    "classic": "sidearm",
    "melee": "melee",
}

# Mapping GRID ability IDs (lowercased) -> (category, display_name, projection_cm)
KNOWN_ABILITIES: dict[str, tuple[str, str, float]] = {
    # Cypher
    "trapwire": ("placeable_sentinel", "Trapwire", 450.0),
    "cyber-cage": ("placeable_sentinel", "Cyber Cage", 1100.0),
    "spycam": ("placeable_sentinel", "Spycam", 700.0),
    "neural-theft": ("recon", "Neural Theft", 400.0),
    # Killjoy
    "alarmbot": ("placeable_sentinel", "Alarmbot", 450.0),
    "turret": ("placeable_sentinel", "Turret", 450.0),
    "nanoswarm": ("placeable_sentinel", "Nanoswarm", 1200.0),
    "lockdown": ("placeable_sentinel", "Lockdown", 300.0),
    # Vyse
    "shear": ("placeable_sentinel", "Shear", 650.0),
    "arc-rose": ("placeable_sentinel", "Arc Rose", 900.0),
    "razorvine": ("placeable_sentinel", "Razorvine", 1200.0),
    "steel-garden": ("placeable_sentinel", "Steel Garden", 300.0),
    # Chamber
    "trademark": ("placeable_sentinel", "Trademark", 450.0),
    "rendezvous": ("placeable_sentinel", "Rendezvous", 400.0),
    "headhunter": ("other", "Headhunter", 500.0),
    "tour-de-force": ("other", "Tour De Force", 1500.0),
    # Deadlock
    "sonic-sensor": ("placeable_sentinel", "Sonic Sensor", 550.0),
    "barrier-mesh": ("placeable_sentinel", "Barrier Mesh", 800.0),
    "gravnet": ("stall", "GravNet", 1500.0),
    "annihilation": ("other", "Annihilation", 1400.0),
    # Sage
    "barrier-orb": ("placeable_sentinel", "Barrier Orb", 700.0),
    "slow-orb": ("stall", "Slow Orb", 1600.0),
    "healing-orb": ("other", "Healing Orb", 400.0),
    "resurrection": ("other", "Resurrection", 300.0),
    # Recon
    "recon-bolt": ("recon", "Recon Bolt", 2400.0),
    "owl-drone": ("recon", "Owl Drone", 1200.0),
    "shock-bolt": ("stall", "Shock Bolt", 2000.0),
    "hunter's-fury": ("stall", "Hunter's Fury", 2600.0),
    "haunt": ("recon", "Haunt", 2000.0),
    "prowler": ("recon", "Prowler", 1300.0),
    "seize": ("stall", "Seize", 1600.0),
    "nightfall": ("recon", "Nightfall", 1800.0),
    "zero/point": ("recon", "ZERO/point", 2100.0),
    "zero-point": ("recon", "ZERO/point", 2100.0),
    "trailblazer": ("recon", "Trailblazer", 1200.0),
    "seekers": ("recon", "Seekers", 1000.0),
    "stealth-drone": ("recon", "Stealth Drone", 1200.0),
    # Smokes / Controllers
    "dark-cover": ("smoke", "Dark Cover", 2200.0),
    "nebula-dissipate": ("smoke", "Nebula", 2000.0),
    "nebula": ("smoke", "Nebula", 2000.0),
    "stars": ("smoke", "Astral Star", 2000.0),
    "gravity-well": ("stall", "Gravity Well", 1800.0),
    "nova-pulse": ("stall", "Nova Pulse", 1800.0),
    "cosmic-divide": ("smoke", "Cosmic Divide", 2400.0),
    "sky-smoke": ("smoke", "Sky Smoke", 2200.0),
    "stim-beacon": ("other", "Stim Beacon", 600.0),
    "incendiary": ("stall", "Incendiary", 1800.0),
    "orbital-strike": ("stall", "Orbital Strike", 2200.0),
    "toxic-screen": ("smoke", "Toxic Screen", 2200.0),
    "poison-cloud": ("smoke", "Poison Cloud", 1400.0),
    "snake-bite": ("stall", "Snake Bite", 1600.0),
    "viper's-pit": ("smoke", "Viper's Pit", 600.0),
    "ruse": ("smoke", "Ruse", 2000.0),
    "meddle": ("stall", "Meddle", 1500.0),
    "high-tide": ("smoke", "High Tide", 2200.0),
    "cascade": ("smoke", "Cascade", 1500.0),
    "cove": ("smoke", "Cove", 1400.0),
    "cloudburst": ("smoke", "Cloudburst", 1400.0),
    # Flashes
    "blindside": ("flash", "Blindside", 1300.0),
    "flash/drive": ("flash", "FLASH/drive", 1500.0),
    "flash-drive": ("flash", "FLASH/drive", 1500.0),
    "guiding-light": ("flash", "Guiding Light", 1600.0),
    "curveball": ("flash", "Curveball", 1100.0),
    "leer": ("flash", "Leer", 1400.0),
    "paranoia": ("flash", "Paranoia", 1600.0),
    "flashpoint": ("flash", "Flashpoint", 1400.0),
    "dizzy": ("flash", "Dizzy", 1600.0),
    # Stalls / Mollies / Initiator clears
    "frag/ment": ("stall", "FRAG/ment", 1600.0),
    "frag-ment": ("stall", "FRAG/ment", 1600.0),
    "hot-hands": ("stall", "Hot Hands", 1400.0),
    "blaze": ("smoke", "Blaze", 1200.0),
    "mosh-pit": ("stall", "Mosh Pit", 1500.0),
    "wingman": ("other", "Wingman", 1200.0),
    "thrash": ("recon", "Thrash", 1400.0),
    "aftershock": ("stall", "Aftershock", 1300.0),
    "fault-line": ("stall", "Fault Line", 2000.0),
    "rolling-thunder": ("stall", "Rolling Thunder", 2200.0),
    "guided-salvo": ("stall", "Guided Salvo", 2000.0),
    "special-delivery": ("stall", "Special Delivery", 1400.0),
    "armageddon": ("stall", "Armageddon", 2200.0),
    "paint-shells": ("stall", "Paint Shells", 1500.0),
    "boom-bot": ("recon", "Boom Bot", 1100.0),
    "blast-pack": ("other", "Blast Pack", 400.0),
    "relay-bolt": ("stall", "Relay Bolt", 1500.0),
    "fast-lane": ("smoke", "Fast Lane", 1600.0),
}


def classify_ability(ability_id: str | None, agent: str | None = None) -> tuple[str, str, float]:
    """Return (category, display_name, projection_distance_cm) for a GRID ability ID."""
    raw = (ability_id or "unknown").strip().lower()
    if raw in KNOWN_ABILITIES:
        return KNOWN_ABILITIES[raw]

    # Heuristic fallback for newer agents (e.g., Veto / Waylay / Miks)
    agent_l = (agent or "").strip().lower()
    pretty = raw.replace("-", " ").replace("/", " / ").title()
    if agent_l in SENTINEL_AGENTS:
        return ("placeable_sentinel", pretty, 550.0)
    if any(k in raw for k in ("smoke", "wall", "screen", "orb", "cloud", "veil")):
        return ("smoke", pretty, 1800.0)
    if any(k in raw for k in ("flash", "blind", "flare", "glare")):
        return ("flash", pretty, 1300.0)
    if any(k in raw for k in ("bolt", "recon", "scan", "drone", "hawk", "eye", "spot")):
        return ("recon", pretty, 1700.0)
    if any(k in raw for k in ("molly", "nade", "swarm", "bite", "burn", "salvo", "quake", "slow")):
        return ("stall", pretty, 1500.0)
    return ("other", pretty, 800.0)
