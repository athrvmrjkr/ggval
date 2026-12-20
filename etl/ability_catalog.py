"""VALORANT ability, weapon, range, AoE geometry, and tactical taxonomy for GGVAL."""

from __future__ import annotations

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

ALL_TRACKED_WEAPONS = frozenset({
    "vandal", "phantom", "operator", "odin", "outlaw", "marshal", "guardian",
    "bulldog", "spectre", "stinger", "judge", "bucky", "ares",
    "sheriff", "ghost", "bandit", "frenzy", "shorty", "classic",
})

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

ULTIMATE_ABILITIES = frozenset({
    "neural-theft", "lockdown", "steel-garden", "tour-de-force", "annihilation",
    "resurrection", "hunter's-fury", "hunter-s-fury", "nightfall", "seekers",
    "cosmic-divide", "orbital-strike", "viper's-pit", "viper-s-pit", "not-dead-yet",
    "reckoning", "rolling-thunder", "thrash", "showstopper", "dimensional-drift",
    "from-the-shadows", "empress", "run-it-back", "blade-storm", "overdrive",
    "null/cmd", "null-cmd", "kill-contract", "armageddon",
})

# Tuple: (category, display_name, proj_cm, aoe_shape, aoe_cm, duration_s)
KNOWN_ABILITIES: dict[str, tuple[str, str, float, str, float, float]] = {
    # Cypher
    "trapwire": ("placeable_sentinel", "Trapwire", 360.0, "circle", 280.0, 45.0),
    "cyber-cage": ("placeable_sentinel", "Cyber Cage", 950.0, "circle", 360.0, 7.0),
    "spycam": ("placeable_sentinel", "Spycam", 600.0, "cone", 650.0, 45.0),
    "neural-theft": ("recon", "Neural Theft", 350.0, "circle", 1200.0, 4.0),
    # Killjoy
    "alarmbot": ("placeable_sentinel", "Alarmbot", 380.0, "circle", 420.0, 45.0),
    "turret": ("placeable_sentinel", "Turret", 420.0, "cone", 750.0, 45.0),
    "nanoswarm": ("placeable_sentinel", "Nanoswarm", 1100.0, "circle", 400.0, 4.5),
    "lockdown": ("placeable_sentinel", "Lockdown", 250.0, "circle", 1600.0, 13.0),
    # Vyse
    "shear": ("placeable_sentinel", "Shear", 580.0, "corridor", 480.0, 8.0),
    "arc-rose": ("placeable_sentinel", "Arc Rose", 850.0, "cone", 650.0, 2.0),
    "razorvine": ("placeable_sentinel", "Razorvine", 1100.0, "circle", 450.0, 7.0),
    "steel-garden": ("placeable_sentinel", "Steel Garden", 200.0, "circle", 1500.0, 8.0),
    # Chamber
    "trademark": ("placeable_sentinel", "Trademark", 380.0, "circle", 500.0, 45.0),
    "rendezvous": ("placeable_sentinel", "Rendezvous", 320.0, "circle", 240.0, 45.0),
    "headhunter": ("other", "Headhunter", 350.0, "point", 180.0, 2.0),
    "tour-de-force": ("other", "Tour De Force", 1200.0, "corridor", 300.0, 10.0),
    # Deadlock
    "sonic-sensor": ("placeable_sentinel", "Sonic Sensor", 480.0, "cone", 520.0, 45.0),
    "barrier-mesh": ("placeable_sentinel", "Barrier Mesh", 750.0, "circle", 480.0, 30.0),
    "gravnet": ("stall", "GravNet", 1400.0, "circle", 550.0, 5.0),
    "annihilation": ("other", "Annihilation", 1300.0, "corridor", 350.0, 4.0),
    # Sage
    "barrier-orb": ("placeable_sentinel", "Barrier Orb", 650.0, "corridor", 520.0, 40.0),
    "slow-orb": ("stall", "Slow Orb", 1500.0, "circle", 560.0, 7.0),
    "healing-orb": ("other", "Healing Orb", 350.0, "circle", 220.0, 4.0),
    "resurrection": ("other", "Resurrection", 260.0, "circle", 220.0, 3.0),
    # Recon
    "recon-bolt": ("recon", "Recon Bolt", 1800.0, "circle", 1300.0, 4.0),
    "owl-drone": ("recon", "Owl Drone", 1100.0, "circle", 550.0, 7.0),
    "shock-bolt": ("stall", "Shock Bolt", 1700.0, "circle", 340.0, 2.0),
    "hunter's-fury": ("stall", "Hunter's Fury", 2600.0, "corridor", 320.0, 4.0),
    "hunter-s-fury": ("stall", "Hunter's Fury", 2600.0, "corridor", 320.0, 4.0),
    "haunt": ("recon", "Haunt", 1700.0, "circle", 1250.0, 3.5),
    "prowler": ("recon", "Prowler", 1150.0, "cone", 420.0, 3.0),
    "seize": ("stall", "Seize", 1450.0, "circle", 520.0, 4.5),
    "nightfall": ("recon", "Nightfall", 2200.0, "corridor", 1100.0, 6.0),
    "zero/point": ("recon", "ZERO/point", 1750.0, "circle", 1200.0, 8.0),
    "zero-point": ("recon", "ZERO/point", 1750.0, "circle", 1200.0, 8.0),
    "trailblazer": ("recon", "Trailblazer", 1100.0, "cone", 450.0, 5.0),
    "seekers": ("recon", "Seekers", 900.0, "circle", 550.0, 8.0),
    "stealth-drone": ("recon", "Stealth Drone", 1100.0, "circle", 650.0, 6.0),
    # Smokes / Controllers
    "dark-cover": ("smoke", "Dark Cover", 2000.0, "circle", 450.0, 15.0),
    "nebula-dissipate": ("smoke", "Nebula", 1900.0, "circle", 460.0, 14.5),
    "nebula": ("smoke", "Nebula", 1900.0, "circle", 460.0, 14.5),
    "stars": ("smoke", "Astral Star", 1800.0, "circle", 360.0, 12.0),
    "gravity-well": ("stall", "Gravity Well", 1600.0, "circle", 480.0, 3.5),
    "nova-pulse": ("stall", "Nova Pulse", 1600.0, "circle", 480.0, 3.0),
    "cosmic-divide": ("smoke", "Cosmic Divide", 2400.0, "corridor", 250.0, 21.0),
    "sky-smoke": ("smoke", "Sky Smoke", 1900.0, "circle", 450.0, 19.25),
    "stim-beacon": ("other", "Stim Beacon", 550.0, "circle", 600.0, 12.0),
    "incendiary": ("stall", "Incendiary", 1600.0, "circle", 430.0, 7.0),
    "orbital-strike": ("stall", "Orbital Strike", 2000.0, "circle", 750.0, 4.0),
    "toxic-screen": ("smoke", "Toxic Screen", 2300.0, "corridor", 220.0, 13.0),
    "poison-cloud": ("smoke", "Poison Cloud", 1200.0, "circle", 440.0, 13.0),
    "snake-bite": ("stall", "Snake Bite", 1450.0, "circle", 400.0, 5.5),
    "viper's-pit": ("smoke", "Viper's Pit", 450.0, "circle", 1100.0, 20.0),
    "viper-s-pit": ("smoke", "Viper's Pit", 450.0, "circle", 1100.0, 20.0),
    "ruse": ("smoke", "Ruse", 1850.0, "circle", 440.0, 13.5),
    "meddle": ("stall", "Meddle", 1350.0, "circle", 460.0, 2.5),
    "high-tide": ("smoke", "High Tide", 2200.0, "corridor", 220.0, 15.0),
    "cascade": ("smoke", "Cascade", 1400.0, "corridor", 550.0, 7.0),
    "cove": ("smoke", "Cove", 1250.0, "circle", 420.0, 15.0),
    "cloudburst": ("smoke", "Cloudburst", 1200.0, "circle", 340.0, 4.5),
    # Flashes
    "blindside": ("flash", "Blindside", 1150.0, "cone", 650.0, 1.8),
    "flash/drive": ("flash", "FLASH/drive", 1350.0, "cone", 700.0, 1.8),
    "flash-drive": ("flash", "FLASH/drive", 1350.0, "cone", 700.0, 1.8),
    "guiding-light": ("flash", "Guiding Light", 1400.0, "cone", 680.0, 1.8),
    "curveball": ("flash", "Curveball", 950.0, "cone", 600.0, 1.8),
    "leer": ("flash", "Leer", 1200.0, "cone", 650.0, 2.5),
    "paranoia": ("flash", "Paranoia", 1800.0, "corridor", 420.0, 2.2),
    "flashpoint": ("flash", "Flashpoint", 1100.0, "cone", 680.0, 2.0),
    "dizzy": ("flash", "Dizzy", 1350.0, "cone", 700.0, 2.0),
    # Stalls / Breach / Initiator / Duelist util
    "frag/ment": ("stall", "FRAG/ment", 1450.0, "circle", 420.0, 4.0),
    "frag-ment": ("stall", "FRAG/ment", 1450.0, "circle", 420.0, 4.0),
    "hot-hands": ("stall", "Hot Hands", 1300.0, "circle", 400.0, 4.0),
    "blaze": ("smoke", "Blaze", 1150.0, "corridor", 200.0, 8.0),
    "mosh-pit": ("stall", "Mosh Pit", 1350.0, "circle", 520.0, 3.5),
    "wingman": ("other", "Wingman", 1150.0, "cone", 420.0, 5.0),
    "thrash": ("recon", "Thrash", 1400.0, "circle", 520.0, 6.0),
    "aftershock": ("stall", "Aftershock", 1100.0, "circle", 340.0, 2.8),
    "fault-line": ("stall", "Fault Line", 2500.0, "corridor", 440.0, 3.0),
    "rolling-thunder": ("stall", "Rolling Thunder", 2800.0, "corridor", 950.0, 4.5),
    "guided-salvo": ("stall", "Guided Salvo", 1800.0, "circle", 420.0, 3.5),
    "special-delivery": ("stall", "Special Delivery", 1250.0, "circle", 400.0, 2.5),
    "armageddon": ("stall", "Armageddon", 2200.0, "corridor", 700.0, 4.5),
    "paint-shells": ("stall", "Paint Shells", 1350.0, "circle", 440.0, 2.5),
    "boom-bot": ("recon", "Boom Bot", 1100.0, "cone", 380.0, 5.0),
    "blast-pack": ("other", "Blast Pack", 350.0, "circle", 240.0, 1.5),
    "relay-bolt": ("stall", "Relay Bolt", 1350.0, "circle", 420.0, 2.5),
    "fast-lane": ("smoke", "Fast Lane", 1500.0, "corridor", 200.0, 6.0),
}


def classify_ability(
    ability_id: str | None, agent: str | None = None
) -> tuple[str, str, float, str, float, float, bool]:
    """Return (category, display_name, proj_cm, aoe_shape, aoe_cm, duration_s, is_ultimate)."""
    raw = (ability_id or "unknown").strip().lower()
    is_ult = raw in ULTIMATE_ABILITIES
    if raw in KNOWN_ABILITIES:
        cat, pretty, proj, shape, aoe, dur = KNOWN_ABILITIES[raw]
        return cat, pretty, proj, shape, aoe, dur, is_ult

    agent_l = (agent or "").strip().lower()
    pretty = raw.replace("-", " ").replace("/", " / ").title()
    if agent_l in SENTINEL_AGENTS:
        return ("placeable_sentinel", pretty, 480.0, "circle", 360.0, 40.0, is_ult)
    if any(k in raw for k in ("smoke", "wall", "screen", "orb", "cloud", "veil")):
        return ("smoke", pretty, 1750.0, "circle", 440.0, 14.0, is_ult)
    if any(k in raw for k in ("flash", "blind", "flare", "glare")):
        return ("flash", pretty, 1200.0, "cone", 650.0, 1.8, is_ult)
    if any(k in raw for k in ("bolt", "recon", "scan", "drone", "hawk", "eye", "spot")):
        return ("recon", pretty, 1550.0, "circle", 1000.0, 4.0, is_ult)
    if any(k in raw for k in ("molly", "nade", "swarm", "bite", "burn", "salvo", "quake", "slow")):
        return ("stall", pretty, 1400.0, "circle", 420.0, 4.5, is_ult)
    return ("other", pretty, 700.0, "circle", 300.0, 3.0, is_ult)
