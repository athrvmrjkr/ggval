"""Tactical scouting extraction: Utility placements, Sentinel setups, and Operator/Heavy profiler."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from etl.ability_catalog import HIGH_IMPACT_WEAPONS
from etl.map_geometry import classify_posture, classify_time_bucket, infer_callout_zone, normalize_point
from etl.replay_engine import ParsedGame, ParsedRound


def _pick_sample_in_window(
    rnd: ParsedRound, player_id: str, t_min: float, t_max: float
) -> tuple[float, Any] | None:
    """Return representative player snapshot inside [t_min, t_max)."""
    best = None
    for t_obs, sdict in rnd.samples:
        if t_min <= t_obs < t_max and player_id in sdict:
            snap = sdict[player_id]
            if snap.alive:
                best = (t_obs, snap)
                if t_obs >= t_min + 2.0:
                    return best
    return best


def extract_game_scouting(
    game: ParsedGame,
    series_meta: dict[str, str],
    game_meta: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Extract sanitized tactical observations from one parsed game."""
    year = (series_meta.get("scheduled_start") or "")[:4]
    event_name = series_meta.get("event") or ""
    stage = series_meta.get("stage") or ""
    matchup = series_meta.get("teams") or ""
    patch = (game_meta or {}).get("patch") or ""

    utility_events: list[dict[str, Any]] = []
    weapon_records: list[dict[str, Any]] = []
    round_denominators: dict[tuple[str, str], int] = defaultdict(int)  # (team_id, side) -> round count
    team_names_by_id: dict[str, str] = {}

    for rnd in game.rounds:
        if not rnd.samples:
            continue
        for tid, side in rnd.team_sides.items():
            if tid and side:
                round_denominators[(tid, side)] += 1
                team_names_by_id[tid] = rnd.team_names.get(tid, tid)

        # 1. Utility placements
        for ab in rnd.ability_events:
            utility_events.append(
                {
                    "seriesId": game.series_id,
                    "gameId": game.game_id,
                    "map": game.map_name,
                    "year": year,
                    "event": event_name,
                    "stage": stage,
                    "matchup": matchup,
                    "patch": patch,
                    "roundNumber": rnd.round_number,
                    "t": ab["t"],
                    "timeBucket": ab["timeBucket"],
                    "teamId": ab["teamId"],
                    "teamName": ab["teamName"],
                    "side": ab["side"],
                    "playerId": ab["playerId"],
                    "playerName": ab["playerName"],
                    "agent": ab["agent"],
                    "abilityId": ab["abilityId"],
                    "abilityName": ab["abilityName"],
                    "category": ab["category"],
                    "castNx": ab["castNx"],
                    "castNy": ab["castNy"],
                    "projNx": ab["projNx"],
                    "projNy": ab["projNy"],
                    "callout": ab["callout"],
                    "castCallout": ab["castCallout"],
                    "quality": ab["quality"],
                    "lowRate": ab["lowRate"],
                }
            )

        # 2. Operator / Odin / Outlaw profiler
        start_t, start_snaps = rnd.samples[0]
        team_avg_money: dict[str, float] = {}
        team_moneys: dict[str, list[int]] = defaultdict(list)
        for snap in start_snaps.values():
            team_moneys[snap.team_id].append(snap.money + snap.loadout_value)
        for tid, vals in team_moneys.items():
            team_avg_money[tid] = round(sum(vals) / max(1, len(vals)), 0)

        # Track initial owners and pickup shifts
        holders: dict[tuple[str, str], str] = {}  # (player_id, weapon_id) -> "start" | "pickup"
        for pid, snap in start_snaps.items():
            for w in snap.weapons:
                if w in HIGH_IMPACT_WEAPONS:
                    holders[(pid, w)] = "start"

        for ie in rnd.item_events:
            if ie["action"] == "pickedUp" and ie["itemId"] in HIGH_IMPACT_WEAPONS:
                key = (ie["playerId"], ie["itemId"])
                if key not in holders:
                    holders[key] = "pickup"

        for (pid, wid), acq in holders.items():
            # Find reference snap for player metadata
            ref_snap = start_snaps.get(pid)
            if ref_snap is None:
                for _, sd in rnd.samples:
                    if pid in sd:
                        ref_snap = sd[pid]
                        break
            if ref_snap is None:
                continue

            kills_with_w = sum(
                1 for k in rnd.kill_events if k["killerId"] == pid and k["killerWeapon"] == wid
            )

            windows: dict[str, dict[str, Any]] = {}
            for bucket, t0, t1 in (("0-20s", 1.0, 20.0), ("20-40s", 20.0, 40.0), ("40s+", 40.0, 180.0)):
                found = _pick_sample_in_window(rnd, pid, t0, t1)
                if found is None and bucket == "0-20s":
                    found = (start_t, ref_snap)
                if found is not None:
                    _, ps = found
                    pt = normalize_point(game.map_name, ps.x, ps.y, bounds_override=game.bounds)
                    windows[bucket] = {
                        "nx": pt.nx,
                        "ny": pt.ny,
                        "callout": infer_callout_zone(game.map_name, pt.nx, pt.ny),
                        "posture": classify_posture(ref_snap.side, pt.ny),
                    }

            early_win = windows.get("0-20s") or next(iter(windows.values()), None)
            weapon_records.append(
                {
                    "seriesId": game.series_id,
                    "gameId": game.game_id,
                    "map": game.map_name,
                    "year": year,
                    "event": event_name,
                    "stage": stage,
                    "matchup": matchup,
                    "patch": patch,
                    "roundNumber": rnd.round_number,
                    "teamId": ref_snap.team_id,
                    "teamName": ref_snap.team_name,
                    "side": ref_snap.side,
                    "playerId": pid,
                    "playerName": ref_snap.name,
                    "agent": ref_snap.agent,
                    "weapon": wid,
                    "acquisition": acq,
                    "teamEconomyTotal": team_avg_money.get(ref_snap.team_id, 0),
                    "wonRound": rnd.winner_team_id == ref_snap.team_id,
                    "kills": kills_with_w,
                    "earlyPosture": early_win["posture"] if early_win else "Passive Anchor",
                    "earlyCallout": early_win["callout"] if early_win else "Unknown",
                    "windows": windows,
                }
            )

    return {
        "seriesId": game.series_id,
        "gameId": game.game_id,
        "map": game.map_name,
        "year": year,
        "event": event_name,
        "matchup": matchup,
        "teams": game.teams,
        "roundDenominators": [
            {
                "seriesId": game.series_id,
                "gameId": game.game_id,
                "map": game.map_name,
                "year": year,
                "event": event_name,
                "teamId": tid,
                "teamName": team_names_by_id.get(tid, tid),
                "side": side,
                "rounds": cnt,
            }
            for (tid, side), cnt in round_denominators.items()
        ],
        "utilityEvents": utility_events,
        "weaponRecords": weapon_records,
    }
