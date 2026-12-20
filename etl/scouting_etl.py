"""Tactical scouting extraction: Utility placements, Operator/Heavy profiler, and Team/Player stats."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from etl.ability_catalog import ALL_TRACKED_WEAPONS, HIGH_IMPACT_WEAPONS
from etl.map_geometry import classify_posture, infer_callout_zone, normalize_point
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
    """Extract sanitized tactical observations + team/player stats from one parsed game."""
    year = (series_meta.get("scheduled_start") or "")[:4]
    event_name = series_meta.get("event") or ""
    stage = series_meta.get("stage") or ""
    matchup = series_meta.get("teams") or ""
    patch = (game_meta or {}).get("patch") or ""

    utility_events: list[dict[str, Any]] = []
    weapon_records: list[dict[str, Any]] = []
    round_denominators: dict[tuple[str, str], int] = defaultdict(int)
    team_names_by_id: dict[str, str] = {}

    # Team & Player match stat accumulators
    team_stat_acc: dict[str, dict[str, Any]] = {}
    player_fk: dict[str, int] = defaultdict(int)
    player_fd: dict[str, int] = defaultdict(int)
    player_op_kills: dict[str, int] = defaultdict(int)
    player_rounds: dict[str, int] = defaultdict(int)
    valid_rounds_played = 0

    for rnd in game.rounds:
        if not rnd.samples:
            continue
        valid_rounds_played += 1

        for tid, side in rnd.team_sides.items():
            if not tid or not side:
                continue
            tname = rnd.team_names.get(tid, tid)
            team_names_by_id[tid] = tname
            round_denominators[(tid, side)] += 1

            ts = team_stat_acc.setdefault(
                tid,
                {
                    "seriesId": game.series_id,
                    "gameId": game.game_id,
                    "map": game.map_name,
                    "year": year,
                    "event": event_name,
                    "matchup": matchup,
                    "teamId": tid,
                    "teamName": tname,
                    "roundsPlayed": 0,
                    "roundsWon": 0,
                    "attackRounds": 0,
                    "attackWins": 0,
                    "defenseRounds": 0,
                    "defenseWins": 0,
                    "postPlantAttackRounds": 0,
                    "postPlantAttackWins": 0,
                    "postPlantDefenseRounds": 0,
                    "postPlantDefenseWins": 0,
                    "firstBloods": 0,
                },
            )
            won = rnd.winner_team_id == tid
            ts["roundsPlayed"] += 1
            if won:
                ts["roundsWon"] += 1
            if side == "attacker":
                ts["attackRounds"] += 1
                if won:
                    ts["attackWins"] += 1
                if rnd.bomb_planted_s is not None:
                    ts["postPlantAttackRounds"] += 1
                    if won:
                        ts["postPlantAttackWins"] += 1
            elif side == "defender":
                ts["defenseRounds"] += 1
                if won:
                    ts["defenseWins"] += 1
                if rnd.bomb_planted_s is not None:
                    ts["postPlantDefenseRounds"] += 1
                    if won:
                        ts["postPlantDefenseWins"] += 1

        # First kill / first death & Op kills
        if rnd.kill_events:
            fk = rnd.kill_events[0]
            if fk.get("killerId"):
                player_fk[fk["killerId"]] += 1
            if fk.get("victimId"):
                player_fd[fk["victimId"]] += 1
            if fk.get("killerTeamId") in team_stat_acc:
                team_stat_acc[fk["killerTeamId"]]["firstBloods"] += 1

        for k in rnd.kill_events:
            if k.get("killerWeapon") in HIGH_IMPACT_WEAPONS and k.get("killerId"):
                player_op_kills[k["killerId"]] += 1

        start_t, start_snaps = rnd.samples[0]
        for pid in start_snaps.keys():
            player_rounds[pid] += 1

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
                    "aoeShape": ab.get("aoeShape", "circle"),
                    "aoeRadiusNorm": ab.get("aoeRadiusNorm", 0.03),
                    "isUltimate": bool(ab.get("isUltimate", False)),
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
        team_avg_money: dict[str, float] = {}
        team_moneys: dict[str, list[int]] = defaultdict(list)
        for snap in start_snaps.values():
            team_moneys[snap.team_id].append(snap.money + snap.loadout_value)
        for tid, vals in team_moneys.items():
            team_avg_money[tid] = round(sum(vals) / max(1, len(vals)), 0)

        holders: dict[tuple[str, str], str] = {}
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
                        "posture": classify_posture(ref_snap.side, pt.nx, pt.ny, game.map_name),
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

    # Finalized player match stats & all-gun weapon mastery
    player_stats: list[dict[str, Any]] = []
    weapon_mastery: list[dict[str, Any]] = []
    for pid, ptot in game.final_player_totals.items():
        r_cnt = player_rounds.get(pid) or valid_rounds_played or 1
        kills = int(ptot.get("kills") or 0)
        deaths = int(ptot.get("deaths") or 0)
        assists = int(ptot.get("assists") or 0)
        hs = int(ptot.get("headshots") or 0)
        dmg = int(ptot.get("damageDealt") or 0)
        player_stats.append(
            {
                "seriesId": game.series_id,
                "gameId": game.game_id,
                "map": game.map_name,
                "year": year,
                "event": event_name,
                "matchup": matchup,
                "teamId": ptot["teamId"],
                "teamName": ptot["teamName"],
                "playerId": pid,
                "playerName": ptot["playerName"],
                "agent": ptot["agent"],
                "roundsPlayed": r_cnt,
                "kills": kills,
                "deaths": deaths,
                "assists": assists,
                "headshots": hs,
                "damageDealt": dmg,
                "firstKills": player_fk.get(pid, 0),
                "firstDeaths": player_fd.get(pid, 0),
                "opKills": player_op_kills.get(pid, 0),
            }
        )

        w_kills_map = ptot.get("weaponKills") or {}
        seen_w = set(w_kills_map.keys()) | {
            w for (p_k, w) in game.weapon_damage_acc.keys() if p_k == pid
        }
        for w in seen_w:
            if w not in ALL_TRACKED_WEAPONS:
                continue
            acc = game.weapon_damage_acc.get((pid, w), {})
            wk = int(w_kills_map.get(w, 0))
            wd = int(acc.get("damage", 0))
            wh = int(acc.get("hits", 0))
            whs = int(acc.get("headshots", 0))
            if wk > 0 or wd > 0:
                weapon_mastery.append(
                    {
                        "seriesId": game.series_id,
                        "gameId": game.game_id,
                        "map": game.map_name,
                        "year": year,
                        "event": event_name,
                        "teamName": ptot["teamName"],
                        "playerName": ptot["playerName"],
                        "agent": ptot["agent"],
                        "weapon": w,
                        "kills": wk,
                        "damage": wd,
                        "hits": wh,
                        "headshots": whs,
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
        "teamStats": list(team_stat_acc.values()),
        "playerStats": player_stats,
        "weaponMastery": weapon_mastery,
    }
