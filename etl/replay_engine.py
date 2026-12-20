"""GRID VALORANT state merger, supplement joiner, and second-by-second round replay engine."""

from __future__ import annotations

import copy
import math
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from etl.ability_catalog import ALL_TRACKED_WEAPONS, WEAPON_TIERS, classify_ability
from etl.map_geometry import (
    MAP_BOUNDS,
    classify_time_bucket,
    infer_callout_zone,
    normalize_point,
    project_aim_point,
    scale_cm_to_norm,
)
from etl.streamer import GridStreamer


def parse_iso_ms(ts: str) -> float:
    """Parse UTC ISO timestamp to epoch seconds (float)."""
    return datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()


def _extract_weapons_and_armor(inventory: dict[str, Any] | None) -> tuple[str, list[str], int | None]:
    """Return (equipped_weapon, all_weapons, armor_from_inventory) from player inventory."""
    items = (inventory or {}).get("items") or []
    weapons: list[str] = []
    equipped_weapon = "classic"
    equipped_priority = -1
    armor_hint: int | None = None

    tier_priority = {
        "sniper_heavy": 6,
        "heavy_lmg": 5,
        "sniper_mid": 5,
        "rifle": 4,
        "sniper_eco": 3,
        "smg": 3,
        "shotgun": 3,
        "sidearm": 2,
        "melee": 1,
    }

    for it in items:
        item_id = str(it.get("id") or it.get("name") or "").strip().lower()
        if not item_id:
            continue
        if "heavyshield" in item_id:
            armor_hint = max(armor_hint or 0, 50)
            continue
        if "lightshield" in item_id or "regenshield" in item_id:
            armor_hint = max(armor_hint or 0, 25)
            continue
        if item_id in ("spike", "c4", "bomb"):
            continue
        tier = WEAPON_TIERS.get(item_id, "other")
        if tier == "other" and item_id not in WEAPON_TIERS:
            continue
        if item_id != "melee":
            weapons.append(item_id)
        prio = tier_priority.get(tier, 0)
        is_eq = bool(it.get("equipped"))
        score = prio + (10 if is_eq and item_id != "melee" else 0)
        if score > equipped_priority:
            equipped_priority = score
            equipped_weapon = item_id

    return equipped_weapon, weapons, armor_hint


_SKIP_MERGE_KEYS = frozenset({
    "segments",
    "draftActions",
    "damageDealtTargets",
    "damageDealtSources",
    "killAssistsReceivedFromPlayer",
    "teamkillAssistsReceivedFromPlayer",
    "weaponKills",
    "weaponTeamkills",
    "unitKills",
    "multikills",
    "structuresCaptured",
    "structuresDestroyed",
    "objectives",
})


def _deep_merge_by_id(dst: dict[str, Any], src: dict[str, Any]) -> None:
    """Merge partial GRID state dict into canonical state dict in-place (zero-copy fast path)."""
    for key, val in src.items():
        if key in _SKIP_MERGE_KEYS:
            continue
        if key in ("games", "teams", "players", "abilities") and isinstance(val, list):
            existing_list = dst.setdefault(key, [])
            if not isinstance(existing_list, list):
                dst[key] = val
                continue
            by_id = {
                str(item.get("id")): item
                for item in existing_list
                if isinstance(item, dict) and item.get("id") is not None
            }
            for item in val:
                if isinstance(item, dict) and item.get("id") is not None:
                    iid = str(item["id"])
                    if iid in by_id:
                        _deep_merge_by_id(by_id[iid], item)
                    else:
                        existing_list.append(item)
                        by_id[iid] = item
                else:
                    existing_list.append(item)
        elif isinstance(val, dict) and isinstance(dst.get(key), dict):
            # inventory.items replaces list cleanly when inventory is updated
            if key == "inventory" and "items" in val:
                dst[key] = val
            else:
                _deep_merge_by_id(dst[key], val)
        else:
            dst[key] = val


def resolve_supplement_cast(cast: dict[str, Any]) -> tuple[dict[str, float] | None, dict[str, float] | None, bool]:
    """Select best (position, view, low_rate_flag) per val-ability-supplements/README.md."""
    quality = cast.get("quality", "")
    fb = cast.get("frame_before")
    fa = cast.get("frame_after")
    low_rate = False
    if fb and fa:
        dt = (fa.get("offset_ms", 0) or 0) - (fb.get("offset_ms", 0) or 0)
        if dt > 600:
            low_rate = True

    if quality == "gap_exceeded":
        candidates = [f for f in (fb, fa) if f and f.get("position")]
        if candidates:
            chosen = min(candidates, key=lambda f: abs(float(f.get("offset_ms", 0))))
            return chosen.get("position"), chosen.get("view"), low_rate

    interp = cast.get("interpolated")
    if interp and interp.get("position"):
        return interp.get("position"), interp.get("view"), low_rate

    for f in (fb, fa):
        if f and f.get("position"):
            return f.get("position"), f.get("view"), low_rate

    return None, None, low_rate


@dataclass
class PlayerSnapshot:
    player_id: str
    name: str
    team_id: str
    team_name: str
    side: str
    agent: str
    alive: bool
    hp: int
    armor: int
    money: int
    loadout_value: int
    equipped_weapon: str
    weapons: list[str]
    abilities: list[dict[str, Any]]
    x: float
    y: float
    kills: int
    deaths: int
    assists: int

    def to_frame_dict(self, map_name: str, bounds: dict[str, dict[str, float]] | None) -> dict[str, Any]:
        pt = normalize_point(map_name, self.x, self.y, bounds_override=bounds)
        return {
            "playerId": self.player_id,
            "name": self.name,
            "teamId": self.team_id,
            "teamName": self.team_name,
            "side": self.side,
            "agent": self.agent,
            "alive": self.alive,
            "hp": self.hp,
            "armor": self.armor,
            "money": self.money,
            "loadoutValue": self.loadout_value,
            "equippedWeapon": self.equipped_weapon,
            "weapons": list(self.weapons),
            "abilities": list(self.abilities),
            "nx": pt.nx,
            "ny": pt.ny,
            "kills": self.kills,
            "deaths": self.deaths,
            "assists": self.assists,
        }


@dataclass
class ParsedRound:
    round_number: int
    round_id: str
    started_ts: float
    freeze_end_ts: float | None = None
    end_ts: float | None = None
    winner_team_id: str = ""
    winner_side: str = ""
    bomb_planted_s: float | None = None
    bomb_plant_pos: tuple[float, float] | None = None
    bomb_defused_s: float | None = None
    bomb_exploded_s: float | None = None
    team_sides: dict[str, str] = field(default_factory=dict)
    team_names: dict[str, str] = field(default_factory=dict)
    # List of (t_elapsed_s, dict[player_id, PlayerSnapshot])
    samples: list[tuple[float, dict[str, PlayerSnapshot]]] = field(default_factory=list)
    ability_events: list[dict[str, Any]] = field(default_factory=list)
    kill_events: list[dict[str, Any]] = field(default_factory=list)
    damage_events: list[dict[str, Any]] = field(default_factory=list)
    item_events: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class ParsedGame:
    series_id: str
    game_id: str
    game_number: int
    map_name: str
    bounds: dict[str, dict[str, float]] | None
    teams: list[dict[str, Any]] = field(default_factory=list)
    rounds: list[ParsedRound] = field(default_factory=list)
    final_player_totals: dict[str, dict[str, Any]] = field(default_factory=dict)
    weapon_damage_acc: dict[tuple[str, str], dict[str, int]] = field(default_factory=dict)
    rolled_back: bool = False


def _snapshot_players_from_game(game: dict[str, Any]) -> dict[str, PlayerSnapshot]:
    out: dict[str, PlayerSnapshot] = {}
    for team in game.get("teams", []):
        tid = str(team.get("id") or "")
        tname = str(team.get("name") or "")
        side = str(team.get("side") or "").lower()
        for p in team.get("players", []):
            pid = str(p.get("id") or "")
            if not pid:
                continue
            char = p.get("character") or {}
            agent = str(char.get("name") or char.get("id") or "").lower()
            pos = p.get("position") or {}
            eq, weapons, armor_hint = _extract_weapons_and_armor(p.get("inventory"))
            armor = p.get("currentArmor")
            if armor is None:
                armor = armor_hint or 0
            abilities = [
                {
                    "id": str(ab.get("id") or ab.get("name") or "").lower(),
                    "charges": int(ab.get("charges") or 0),
                    "ready": bool(ab.get("ready", False)),
                }
                for ab in (p.get("abilities") or [])
                if isinstance(ab, dict)
            ]
            out[pid] = PlayerSnapshot(
                player_id=pid,
                name=str(p.get("name") or pid),
                team_id=tid,
                team_name=tname,
                side=side,
                agent=agent,
                alive=bool(p.get("alive", True)),
                hp=int(p.get("currentHealth") if p.get("currentHealth") is not None else 100),
                armor=int(armor),
                money=int(p.get("money") or 0),
                loadout_value=int(p.get("loadoutValue") or 0),
                equipped_weapon=eq,
                weapons=weapons,
                abilities=abilities,
                x=float(pos.get("x") or 0.0),
                y=float(pos.get("y") or 0.0),
                kills=int(p.get("kills") or 0),
                deaths=int(p.get("deaths") or 0),
                assists=int(p.get("killAssistsGiven") or 0),
            )
    return out


def parse_series_telemetry(
    streamer: GridStreamer,
    series_id: str,
    feed_path: str,
    supp_path: str | None = None,
) -> list[ParsedGame]:
    """Stream one series feed + optional ability supplement in RAM into structured games/rounds."""
    casts_by_event_id: dict[str, dict[str, Any]] = {}
    if supp_path:
        try:
            for cast in streamer.stream_jsonl_zst(supp_path):
                if cast.get("in_grid") and cast.get("grid_event_id"):
                    casts_by_event_id[str(cast["grid_event_id"])] = cast
        except Exception:
            casts_by_event_id = {}

    canonical_state: dict[str, Any] = {}
    games_by_id: dict[str, ParsedGame] = {}
    rolled_back_games: set[str] = set()
    active_round_by_game: dict[str, ParsedRound] = {}
    game_seq_counter = 0

    for env in streamer.stream_jsonl_zst(feed_path):
        ts_str = env.get("occurredAt") or ""
        if not ts_str:
            continue
        ts_sec = parse_iso_ms(ts_str)

        for ev in env.get("events", []):
            etype = ev.get("type", "")
            if etype == "grid-started-feed":
                # New feed session inside same file: reset canonical state cleanly
                canonical_state = {}
                active_round_by_game = {}
                continue

            if etype == "series-!started-game":
                gid = str((ev.get("target") or {}).get("id") or "")
                if gid:
                    rolled_back_games.add(gid)
                    if gid in games_by_id:
                        games_by_id[gid].rolled_back = True
                continue

            if ev.get("includesFullState") and ev.get("seriesState"):
                canonical_state = ev["seriesState"]
            elif ev.get("seriesState"):
                _deep_merge_by_id(canonical_state, ev["seriesState"])

            # Apply actor/target player deltas when partial seriesState didn't include them
            if etype != "player-damaged-player":
                for role_key in ("actor", "target"):
                    role_obj = ev.get(role_key) or {}
                    if role_obj.get("type") == "player" and isinstance(role_obj.get("state"), dict):
                        pid = str(role_obj.get("id") or "")
                        for g in canonical_state.get("games", []):
                            for t in g.get("teams", []):
                                for p in t.get("players", []):
                                    if str(p.get("id")) == pid:
                                        _deep_merge_by_id(p, role_obj["state"])

            # Sync game metadata containers
            games_list = canonical_state.get("games") or []
            for g in games_list:
                gid = str(g.get("id") or "")
                if not gid or gid in rolled_back_games:
                    continue
                mp = g.get("map") or {}
                m_name = str(mp.get("name") or "").lower()
                if gid not in games_by_id and m_name:
                    game_seq_counter += 1
                    bounds = mp.get("bounds") or MAP_BOUNDS.get(m_name)
                    games_by_id[gid] = ParsedGame(
                        series_id=series_id,
                        game_id=gid,
                        game_number=int(g.get("sequenceNumber") or game_seq_counter),
                        map_name=m_name,
                        bounds=bounds,
                        teams=[
                            {
                                "id": str(t.get("id") or ""),
                                "name": str(t.get("name") or ""),
                                "side": str(t.get("side") or "").lower(),
                                "score": int(t.get("score") or 0),
                            }
                            for t in g.get("teams", [])
                        ],
                    )
                elif gid in games_by_id:
                    pg = games_by_id[gid]
                    if not pg.bounds and mp.get("bounds"):
                        pg.bounds = mp["bounds"]
                    if g.get("teams"):
                        pg.teams = [
                            {
                                "id": str(t.get("id") or ""),
                                "name": str(t.get("name") or ""),
                                "side": str(t.get("side") or "").lower(),
                                "score": int(t.get("score") or 0),
                            }
                            for t in g.get("teams", [])
                        ]
                        if ev.get("includesFullState"):
                            for t in g.get("teams", []):
                                tid = str(t.get("id") or "")
                                tname = str(t.get("name") or "")
                                for p in t.get("players", []):
                                    pid = str(p.get("id") or "")
                                    if not pid:
                                        continue
                                    char = p.get("character") or {}
                                    pg.final_player_totals[pid] = {
                                        "playerId": pid,
                                        "playerName": str(p.get("name") or pid),
                                        "teamId": tid,
                                        "teamName": tname,
                                        "agent": str(char.get("name") or char.get("id") or "").lower(),
                                        "kills": int(p.get("kills") or 0),
                                        "deaths": int(p.get("deaths") or 0),
                                        "assists": int(p.get("killAssistsGiven") or 0),
                                        "headshots": int(p.get("headshots") or 0),
                                        "damageDealt": int(p.get("damageDealt") or 0),
                                        "weaponKills": {
                                            str(wk).lower(): int(wv or 0)
                                            for wk, wv in (p.get("weaponKills") or {}).items()
                                            if wv
                                        },
                                    }

            # Identify active game for this event
            current_game_dict: dict[str, Any] | None = None
            ss_games = (ev.get("seriesState") or {}).get("games") or []
            if ss_games:
                target_gid = str(ss_games[-1].get("id") or "")
                for g in games_list:
                    if str(g.get("id") or "") == target_gid:
                        current_game_dict = g
                        break
            if current_game_dict is None and games_list:
                # fallback to last non-finished / last game
                for g in reversed(games_list):
                    if str(g.get("id") or "") not in rolled_back_games:
                        current_game_dict = g
                        break

            if current_game_dict is None:
                continue
            gid = str(current_game_dict.get("id") or "")
            if not gid or gid in rolled_back_games or gid not in games_by_id:
                continue
            pg = games_by_id[gid]

            if etype == "game-started-round":
                target_obj = ev.get("target") or {}
                rid = str(target_obj.get("id") or f"round-{len(pg.rounds) + 1}")
                try:
                    rnum = int(rid.split("-")[-1])
                except ValueError:
                    rnum = len(pg.rounds) + 1
                rnd = ParsedRound(
                    round_number=rnum,
                    round_id=rid,
                    started_ts=ts_sec,
                    team_sides={str(t.get("id") or ""): str(t.get("side") or "").lower() for t in current_game_dict.get("teams", [])},
                    team_names={str(t.get("id") or ""): str(t.get("name") or "") for t in current_game_dict.get("teams", [])},
                )
                pg.rounds.append(rnd)
                active_round_by_game[gid] = rnd
                continue

            rnd = active_round_by_game.get(gid)
            if rnd is None:
                continue

            if etype == "round-ended-freezetime":
                rnd.freeze_end_ts = ts_sec
                rnd.team_sides = {str(t.get("id") or ""): str(t.get("side") or "").lower() for t in current_game_dict.get("teams", [])}
                rnd.team_names = {str(t.get("id") or ""): str(t.get("name") or "") for t in current_game_dict.get("teams", [])}
                snaps = _snapshot_players_from_game(current_game_dict)
                rnd.samples.append((0.0, snaps))
                continue

            ref_ts = rnd.freeze_end_ts if rnd.freeze_end_ts is not None else rnd.started_ts
            elapsed_s = max(0.0, ts_sec - ref_ts) if rnd.freeze_end_ts is not None else 0.0

            # Capture continuous player state samples during live round
            if rnd.freeze_end_ts is not None and etype in (
                "game-set-gameClock",
                "player-killed-player",
                "player-damaged-player",
                "player-used-ability",
                "player-completed-plantBomb",
                "player-pickedUp-item",
                "player-dropped-item",
                "game-ended-round",
            ):
                snaps = _snapshot_players_from_game(current_game_dict)
                if not rnd.samples or (elapsed_s - rnd.samples[-1][0]) >= 0.4 or etype != "player-damaged-player":
                    rnd.samples.append((elapsed_s, snaps))

            if etype == "player-used-ability":
                actor_st = (ev.get("actor") or {}).get("state") or {}
                pid = str((ev.get("actor") or {}).get("id") or actor_st.get("id") or "")
                target_st = (ev.get("target") or {}).get("state") or {}
                ab_id = str(target_st.get("id") or target_st.get("name") or (ev.get("target") or {}).get("id") or "").lower()
                snaps = _snapshot_players_from_game(current_game_dict)
                psnap = snaps.get(pid)
                agent = psnap.agent if psnap else ""
                category, pretty_ab, proj_cm, aoe_shape, aoe_cm, duration_s, is_ult = classify_ability(ab_id, agent)

                cast = casts_by_event_id.get(str(ev.get("id") or ""))
                pos_dict, view_dict, low_rate = (None, None, False)
                quality = "grid_fallback"
                if cast:
                    pos_dict, view_dict, low_rate = resolve_supplement_cast(cast)
                    quality = str(cast.get("quality") or "ok")

                if pos_dict is None and psnap is not None:
                    pos_dict = {"x": psnap.x, "y": psnap.y, "z": 0.0}
                if pos_dict is None:
                    continue

                cx, cy = float(pos_dict.get("x") or 0.0), float(pos_dict.get("y") or 0.0)
                vx = float((view_dict or {}).get("x") or 0.0)
                vy = float((view_dict or {}).get("y") or 0.0)
                cast_pt = normalize_point(pg.map_name, cx, cy, bounds_override=pg.bounds)
                if abs(vx) > 1e-4 or abs(vy) > 1e-4:
                    proj_pt = project_aim_point(pg.map_name, cx, cy, vx, vy, proj_cm, bounds_override=pg.bounds)
                else:
                    proj_pt = cast_pt

                rnd.ability_events.append(
                    {
                        "t": round(elapsed_s, 2),
                        "timeBucket": classify_time_bucket(elapsed_s),
                        "roundNumber": rnd.round_number,
                        "playerId": pid,
                        "playerName": psnap.name if psnap else str(actor_st.get("name") or pid),
                        "teamId": psnap.team_id if psnap else "",
                        "teamName": psnap.team_name if psnap else "",
                        "side": psnap.side if psnap else "",
                        "agent": agent,
                        "abilityId": ab_id,
                        "abilityName": pretty_ab,
                        "category": category,
                        "aoeShape": aoe_shape,
                        "aoeRadiusNorm": scale_cm_to_norm(pg.map_name, aoe_cm),
                        "durationSec": duration_s,
                        "isUltimate": is_ult,
                        "castNx": cast_pt.nx,
                        "castNy": cast_pt.ny,
                        "projNx": proj_pt.nx,
                        "projNy": proj_pt.ny,
                        "callout": infer_callout_zone(pg.map_name, proj_pt.nx, proj_pt.ny),
                        "castCallout": infer_callout_zone(pg.map_name, cast_pt.nx, cast_pt.ny),
                        "quality": quality,
                        "lowRate": low_rate,
                        "duringFreeze": rnd.freeze_end_ts is None,
                        "affectedPlayers": [],
                    }
                )

            elif etype == "player-damaged-player":
                actor_obj = ev.get("actor") or {}
                target_obj = ev.get("target") or {}
                shooter_id = str(actor_obj.get("id") or "")
                victim_id = str(target_obj.get("id") or "")
                a_delta = (actor_obj.get("stateDelta") or {}).get("game") or {}
                t_delta = (target_obj.get("stateDelta") or {}).get("game") or {}

                sources = a_delta.get("damageDealtSources") or []
                src_name = str((sources[0].get("source") or {}).get("name") or "").lower() if sources else ""
                targets = a_delta.get("damageDealtTargets") or []
                hitbox = str((targets[0].get("target") or {}).get("name") or "body").lower() if targets else "body"
                dmg = int(a_delta.get("damageDealt") or abs(int(t_delta.get("currentHealth") or 0)))

                if dmg > 0 and shooter_id and victim_id:
                    snaps = _snapshot_players_from_game(current_game_dict)
                    s_snap = snaps.get(shooter_id)
                    v_snap = snaps.get(victim_id)
                    s_pos = ((actor_obj.get("state") or {}).get("game") or {}).get("position") or (
                        {"x": s_snap.x, "y": s_snap.y} if s_snap else None
                    )
                    v_pos = ((target_obj.get("state") or {}).get("game") or {}).get("position") or (
                        {"x": v_snap.x, "y": v_snap.y} if v_snap else None
                    )
                    s_pt = normalize_point(pg.map_name, float(s_pos["x"]), float(s_pos["y"]), bounds_override=pg.bounds) if s_pos else None
                    v_pt = normalize_point(pg.map_name, float(v_pos["x"]), float(v_pos["y"]), bounds_override=pg.bounds) if v_pos else None
                    source = src_name or (s_snap.equipped_weapon if s_snap else "unknown")

                    rnd.damage_events.append(
                        {
                            "t": round(elapsed_s, 2),
                            "shooterId": shooter_id,
                            "shooterName": s_snap.name if s_snap else shooter_id,
                            "shooterSide": s_snap.side if s_snap else "",
                            "victimId": victim_id,
                            "victimName": v_snap.name if v_snap else victim_id,
                            "victimSide": v_snap.side if v_snap else "",
                            "source": source,
                            "hitbox": hitbox,
                            "damage": dmg,
                            "shooterNx": s_pt.nx if s_pt else None,
                            "shooterNy": s_pt.ny if s_pt else None,
                            "victimNx": v_pt.nx if v_pt else None,
                            "victimNy": v_pt.ny if v_pt else None,
                        }
                    )

                    if source in ALL_TRACKED_WEAPONS:
                        w_acc = pg.weapon_damage_acc.setdefault(
                            (shooter_id, source), {"damage": 0, "headshots": 0, "hits": 0}
                        )
                        w_acc["damage"] += dmg
                        w_acc["hits"] += 1
                        if hitbox == "head":
                            w_acc["headshots"] += 1
                    else:
                        # Link ability damage directly to recent matching ability cast
                        for ab_ev in reversed(rnd.ability_events):
                            if ab_ev["playerId"] == shooter_id and (
                                ab_ev["abilityId"] == source or source in ab_ev["abilityId"]
                            ):
                                if not any(ap["playerId"] == victim_id for ap in ab_ev["affectedPlayers"]):
                                    ab_ev["affectedPlayers"].append(
                                        {
                                            "playerId": victim_id,
                                            "playerName": v_snap.name if v_snap else victim_id,
                                            "side": v_snap.side if v_snap else "",
                                            "reason": f"-{dmg} HP ({hitbox})",
                                        }
                                    )
                                break

            elif etype == "player-killed-player":
                killer_id = str((ev.get("actor") or {}).get("id") or "")
                victim_id = str((ev.get("target") or {}).get("id") or "")
                snaps = _snapshot_players_from_game(current_game_dict)
                k_snap = snaps.get(killer_id)
                v_snap = snaps.get(victim_id)
                k_pt = normalize_point(pg.map_name, k_snap.x, k_snap.y, bounds_override=pg.bounds) if k_snap else None
                v_pt = normalize_point(pg.map_name, v_snap.x, v_snap.y, bounds_override=pg.bounds) if v_snap else None
                rnd.kill_events.append(
                    {
                        "t": round(elapsed_s, 2),
                        "killerId": killer_id,
                        "killerName": k_snap.name if k_snap else killer_id,
                        "killerTeamId": k_snap.team_id if k_snap else "",
                        "killerSide": k_snap.side if k_snap else "",
                        "killerWeapon": k_snap.equipped_weapon if k_snap else "",
                        "killerNx": k_pt.nx if k_pt else None,
                        "killerNy": k_pt.ny if k_pt else None,
                        "victimId": victim_id,
                        "victimName": v_snap.name if v_snap else victim_id,
                        "victimTeamId": v_snap.team_id if v_snap else "",
                        "victimNx": v_pt.nx if v_pt else None,
                        "victimNy": v_pt.ny if v_pt else None,
                    }
                )
                # Link kill assists back to recent teammate utility (flash/recon/stun/trap)
                assists = (((ev.get("actor") or {}).get("state") or {}).get("game") or {}).get(
                    "killAssistsReceivedFromPlayer"
                ) or []
                for asst in assists:
                    asst_pid = str(asst.get("playerId") or "")
                    if not asst_pid:
                        continue
                    for ab_ev in reversed(rnd.ability_events):
                        if (
                            ab_ev["playerId"] == asst_pid
                            and 0 <= (elapsed_s - ab_ev["t"]) <= 6.0
                            and ab_ev["category"] in ("flash", "recon", "stall", "placeable_sentinel")
                        ):
                            if not any(ap["playerId"] == victim_id for ap in ab_ev["affectedPlayers"]):
                                ab_ev["affectedPlayers"].append(
                                    {
                                        "playerId": victim_id,
                                        "playerName": v_snap.name if v_snap else victim_id,
                                        "side": v_snap.side if v_snap else "",
                                        "reason": "assist on kill",
                                    }
                                )
                            break

            elif etype in ("player-pickedUp-item", "player-dropped-item"):
                pid = str((ev.get("actor") or {}).get("id") or "")
                target_st = (ev.get("target") or {}).get("state") or {}
                item_id = str(target_st.get("id") or target_st.get("name") or (ev.get("target") or {}).get("id") or "").lower()
                if item_id in ("operator", "odin", "outlaw"):
                    rnd.item_events.append(
                        {
                            "t": round(elapsed_s, 2),
                            "action": "pickedUp" if etype == "player-pickedUp-item" else "dropped",
                            "playerId": pid,
                            "itemId": item_id,
                        }
                    )

            elif etype == "player-completed-plantBomb" and rnd.freeze_end_ts is not None:
                rnd.bomb_planted_s = round(elapsed_s, 2)
                pid = str((ev.get("actor") or {}).get("id") or "")
                snaps = _snapshot_players_from_game(current_game_dict)
                if pid in snaps:
                    rnd.bomb_plant_pos = (snaps[pid].x, snaps[pid].y)

            elif etype == "player-completed-defuseBomb" and rnd.freeze_end_ts is not None:
                rnd.bomb_defused_s = round(elapsed_s, 2)

            elif etype == "player-completed-explodeBomb" and rnd.freeze_end_ts is not None:
                rnd.bomb_exploded_s = round(elapsed_s, 2)

            elif etype == "team-won-round":
                win_tid = str((ev.get("actor") or {}).get("id") or "")
                rnd.winner_team_id = win_tid
                rnd.winner_side = rnd.team_sides.get(win_tid, "")

            elif etype == "game-ended-round":
                rnd.end_ts = ts_sec

    return [g for g in games_by_id.values() if not g.rolled_back]


def reconstruct_round_timeline(game: ParsedGame, rnd: ParsedRound) -> dict[str, Any]:
    """Reconstruct second-by-second player states & tactical events for 2D Round Replay Theatre."""
    if not rnd.samples:
        return {
            "seriesId": game.series_id,
            "gameId": game.game_id,
            "map": game.map_name,
            "roundNumber": rnd.round_number,
            "durationSec": 0,
            "winnerTeamId": rnd.winner_team_id,
            "winnerSide": rnd.winner_side,
            "bombPlantedSec": rnd.bomb_planted_s,
            "bombDefusedSec": rnd.bomb_defused_s,
            "bombExplodedSec": rnd.bomb_exploded_s,
            "bombPlantPos": None,
            "frames": [],
            "abilityEvents": rnd.ability_events,
            "killEvents": rnd.kill_events,
            "damageEvents": rnd.damage_events,
        }

    # Sort samples by t
    samples = sorted(rnd.samples, key=lambda pair: pair[0])
    max_t = max(
        int(math.ceil(samples[-1][0])),
        int(math.ceil((rnd.end_ts - rnd.freeze_end_ts))) if (rnd.end_ts and rnd.freeze_end_ts) else 0,
        1,
    )
    max_t = min(max_t, 180)

    player_ids = sorted({pid for _, sdict in samples for pid in sdict.keys()})
    frames: list[dict[str, Any]] = []

    # Pre-index per-player observations for fast linear position interpolation + forward-fill state
    obs_by_player: dict[str, list[tuple[float, PlayerSnapshot]]] = {pid: [] for pid in player_ids}
    for t_obs, sdict in samples:
        for pid, snap in sdict.items():
            obs_by_player[pid].append((t_obs, snap))

    for sec in range(0, max_t + 1):
        t_f = float(sec)
        players_frame: list[dict[str, Any]] = []
        for pid in player_ids:
            plist = obs_by_player[pid]
            if not plist:
                continue
            # Find latest observation <= t_f and first > t_f
            prev_obs = plist[0]
            next_obs = None
            for idx, (to, sn) in enumerate(plist):
                if to <= t_f:
                    prev_obs = (to, sn)
                else:
                    next_obs = (to, sn)
                    break

            t0, s0 = prev_obs
            snap = copy.copy(s0)
            if next_obs is not None and s0.alive and next_obs[1].alive:
                t1, s1 = next_obs
                dt = t1 - t0
                if 0.05 < dt <= 15.0:
                    alpha = max(0.0, min(1.0, (t_f - t0) / dt))
                    snap.x = s0.x + (s1.x - s0.x) * alpha
                    snap.y = s0.y + (s1.y - s0.y) * alpha

            players_frame.append(snap.to_frame_dict(game.map_name, game.bounds))

        frames.append({"t": sec, "players": players_frame})

    plant_pt = None
    if rnd.bomb_plant_pos:
        pt = normalize_point(game.map_name, rnd.bomb_plant_pos[0], rnd.bomb_plant_pos[1], bounds_override=game.bounds)
        plant_pt = {"nx": pt.nx, "ny": pt.ny}

    return {
        "seriesId": game.series_id,
        "gameId": game.game_id,
        "map": game.map_name,
        "roundNumber": rnd.round_number,
        "durationSec": max_t,
        "winnerTeamId": rnd.winner_team_id,
        "winnerSide": rnd.winner_side,
        "bombPlantedSec": rnd.bomb_planted_s,
        "bombDefusedSec": rnd.bomb_defused_s,
        "bombExplodedSec": rnd.bomb_exploded_s,
        "bombPlantPos": plant_pt,
        "frames": frames,
        "abilityEvents": rnd.ability_events,
        "killEvents": rnd.kill_events,
        "damageEvents": rnd.damage_events,
    }
