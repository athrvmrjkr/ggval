"""Generate sanitized, aggregate-only JSON bundles for instant GGVAL web filtering.

Streams selected series in memory over HTTPS (or STL_DATA_DIR), aggregates utility
placements into 2% spatial clusters (preserving exact multi-dimensional filtering
across Year, Tournament, Team, Match, Map, Player, Agent, Side, and Time Window),
summarizes Operator/Odin/Outlaw tendencies, computes evidence-cited Anti-Strats,
and exports a lightweight match catalog + demo round replay.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
from collections import defaultdict
from pathlib import Path
from typing import Any

from etl.antistrat import generate_antistrats
from etl.replay_engine import parse_series_telemetry, reconstruct_round_timeline
from etl.scouting_etl import extract_game_scouting
from etl.streamer import GridStreamer


def _bin_coord(v: float, step: float = 0.04) -> float:
    return round(round(v / step) * step, 3)


def aggregate_utility_clusters(
    utility_events: list[dict[str, Any]],
    include_other: bool = False,
) -> tuple[list[dict[str, str]], list[dict[str, Any]]]:
    """Aggregate casts into compact 4% spatial clusters with integer game index."""
    games_meta: list[dict[str, str]] = []
    gid_to_idx: dict[str, int] = {}
    buckets: dict[tuple[Any, ...], dict[str, Any]] = {}
    for ev in utility_events:
        if not include_other and ev["category"] == "other":
            continue
        gid = ev["gameId"]
        gi = gid_to_idx.get(gid)
        if gi is None:
            gi = len(games_meta)
            gid_to_idx[gid] = gi
            games_meta.append(
                {
                    "gameId": gid,
                    "seriesId": ev["seriesId"],
                    "map": ev["map"],
                    "year": ev["year"],
                    "event": ev["event"],
                    "stage": ev["stage"],
                    "matchup": ev["matchup"],
                    "patch": ev["patch"],
                }
            )
        b_cx = _bin_coord(float(ev["castNx"]))
        b_cy = _bin_coord(float(ev["castNy"]))
        b_px = _bin_coord(float(ev["projNx"]))
        b_py = _bin_coord(float(ev["projNy"]))
        key = (
            gi,
            ev["teamName"],
            ev["side"],
            ev["playerName"],
            ev["agent"],
            ev["abilityId"],
            ev["category"],
            ev["timeBucket"],
            ev["callout"],
            b_cx,
            b_cy,
            b_px,
            b_py,
        )
        entry = buckets.get(key)
        if entry is None:
            entry = {
                "gi": gi,
                "t": ev["teamName"],
                "s": ev["side"],
                "p": ev["playerName"],
                "a": ev["agent"],
                "ab": ev["abilityId"],
                "abn": ev["abilityName"],
                "cat": ev["category"],
                "shp": ev.get("aoeShape", "circle"),
                "rad": ev.get("aoeRadiusNorm", 0.03),
                "ult": bool(ev.get("isUltimate", False)),
                "tb": ev["timeBucket"],
                "c": ev["callout"],
                "cx": b_cx,
                "cy": b_cy,
                "px": b_px,
                "py": b_py,
                "h": 0,
                "rounds": set(),
                "lr": bool(ev["lowRate"]),
            }
            buckets[key] = entry
        entry["h"] += 1
        entry["rounds"].add(int(ev["roundNumber"]))

    out = []
    for entry in buckets.values():
        entry["rc"] = len(entry.pop("rounds"))
        out.append(entry)
    return games_meta, out


def select_target_series(
    series_rows: list[dict[str, str]],
    scope: str,
    limit: int,
) -> list[dict[str, str]]:
    """Choose series to stream based on requested scope."""
    if scope == "all":
        return series_rows[:limit] if limit > 0 else series_rows

    if scope == "cloud9":
        chosen = [r for r in series_rows if "Cloud9" in r.get("teams", "")]
        return chosen[:limit] if limit > 0 else chosen

    # Default "featured": all 28 Cloud9/GC series + recent VCT Americas, Masters Toronto, and GC NA Playoffs
    chosen_ids: set[str] = set()
    chosen: list[dict[str, str]] = []

    def add_row(row: dict[str, str]) -> None:
        sid = row["series_id"]
        if sid not in chosen_ids:
            chosen_ids.add(sid)
            chosen.append(row)

    for r in series_rows:
        if "Cloud9" in r.get("teams", ""):
            add_row(r)

    for r in reversed(series_rows):
        ev = r.get("event", "")
        if any(
            k in ev
            for k in (
                "VALORANT Masters",
                "VCT Americas - Stage 2 2025",
                "Game Changers NA - Split 2 2026",
                "Game Changers Championship - 2025",
            )
        ):
            if r.get("stage") in ("Playoffs", "Knockouts", "Swiss") or "Masters" in ev:
                add_row(r)
        if limit > 0 and len(chosen) >= limit:
            break

    return chosen[:limit] if limit > 0 else chosen


def _process_one_series(
    streamer: GridStreamer,
    row: dict[str, str],
    games_by_id: dict[str, dict[str, str]],
) -> dict[str, Any]:
    sid = row["series_id"]
    parsed_games = parse_series_telemetry(
        streamer=streamer,
        series_id=sid,
        feed_path=row["file"],
        supp_path=row.get("ability_supplement") or None,
    )
    util: list[dict[str, Any]] = []
    wpns: list[dict[str, Any]] = []
    denoms: list[dict[str, Any]] = []
    t_stats: list[dict[str, Any]] = []
    p_stats: list[dict[str, Any]] = []
    w_mastery: list[dict[str, Any]] = []
    demo_replay = None

    for pg in parsed_games:
        sc = extract_game_scouting(pg, row, games_by_id.get(pg.game_id))
        util.extend(sc["utilityEvents"])
        wpns.extend(sc["weaponRecords"])
        denoms.extend(sc["roundDenominators"])
        t_stats.extend(sc["teamStats"])
        p_stats.extend(sc["playerStats"])
        w_mastery.extend(sc["weaponMastery"])
        if demo_replay is None and pg.rounds:
            best_rnd = max(
                (r for r in pg.rounds if r.samples),
                key=lambda r: len(r.ability_events) + len(r.damage_events) + (10 if r.bomb_planted_s else 0),
                default=None,
            )
            if best_rnd is not None:
                demo_replay = reconstruct_round_timeline(pg, best_rnd)

    return {
        "seriesId": sid,
        "utilityEvents": util,
        "weaponRecords": wpns,
        "roundDenominators": denoms,
        "teamStats": t_stats,
        "playerStats": p_stats,
        "weaponMastery": w_mastery,
        "demoReplay": demo_replay,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Build sanitized GGVAL aggregate JSON bundles.")
    parser.add_argument("--scope", choices=("cloud9", "featured", "all"), default="featured")
    parser.add_argument("--limit", type=int, default=42, help="Max series to deep-stream (0 = no limit).")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent HTTPS stream workers.")
    parser.add_argument("--out-dir", default="web/public/data", help="Output directory for JSON bundles.")
    args = parser.parse_args()

    streamer = GridStreamer()
    print(f"[ggval] Reading index metadata ({streamer.mode} mode)...")
    series_rows = streamer.read_csv("val/series.csv")
    valid_games = [
        g
        for g in streamer.read_csv("meta/games.csv")
        if g.get("title") == "val" and g.get("session_valid", "").lower() == "true"
    ]
    games_by_id = {g["game_id"]: g for g in valid_games}

    games_by_sid: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for g in valid_games:
        games_by_sid[g["series_id"]].append(
            {
                "gameId": g["game_id"],
                "gameNumber": int(g["game_number"] or 1),
                "map": g["map"],
                "patch": g["patch"],
                "team1Name": g["team1_name"],
                "team1Score": int(g["team1_score"] or 0),
                "team2Name": g["team2_name"],
                "team2Score": int(g["team2_score"] or 0),
            }
        )

    targets = select_target_series(series_rows, args.scope, args.limit)
    target_ids = {r["series_id"] for r in targets}
    print(f"[ggval] Streaming {len(targets)} target series (scope={args.scope}) with {args.workers} workers...")

    raw_util: list[dict[str, Any]] = []
    all_weapons: list[dict[str, Any]] = []
    all_denoms: list[dict[str, Any]] = []
    all_team_stats: list[dict[str, Any]] = []
    all_player_stats: list[dict[str, Any]] = []
    all_weapon_mastery: list[dict[str, Any]] = []
    demo_replays: list[dict[str, Any]] = []
    processed_ids: list[str] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {
            pool.submit(_process_one_series, streamer, row, games_by_id): row["series_id"]
            for row in targets
        }
        for idx, fut in enumerate(concurrent.futures.as_completed(futures), start=1):
            sid = futures[fut]
            try:
                res = fut.result()
                processed_ids.append(sid)
                raw_util.extend(res["utilityEvents"])
                all_weapons.extend(res["weaponRecords"])
                all_denoms.extend(res["roundDenominators"])
                all_team_stats.extend(res["teamStats"])
                all_player_stats.extend(res["playerStats"])
                all_weapon_mastery.extend(res["weaponMastery"])
                if res["demoReplay"] and ("Cloud9" in next((r["teams"] for r in targets if r["series_id"] == sid), "")):
                    if len(demo_replays) < 3:
                        demo_replays.append(res["demoReplay"])
                if idx % 10 == 0 or idx == len(targets):
                    print(f"[ggval] Processed {idx}/{len(targets)} series...")
            except Exception as exc:
                print(f"[ggval] WARN series {sid} failed: {exc}")

    games_meta, clusters = aggregate_utility_clusters(raw_util)
    antistrats = generate_antistrats(raw_util, all_weapons, all_denoms)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    # Compact match catalog for UI dropdowns across all 857 series
    catalog_matches = []
    for r in series_rows:
        sid = r["series_id"]
        catalog_matches.append(
            {
                "seriesId": sid,
                "year": (r.get("scheduled_start") or "")[:4],
                "scheduledStart": r.get("scheduled_start") or "",
                "event": r.get("event") or "",
                "stage": r.get("stage") or "",
                "teams": r.get("teams") or "",
                "deepIndexed": sid in target_ids,
                "games": games_by_sid.get(sid, []),
            }
        )
    catalog_matches.sort(key=lambda m: m["scheduledStart"], reverse=True)

    (out_dir / "catalog.json").write_text(
        json.dumps({"seriesCount": len(catalog_matches), "matches": catalog_matches}, separators=(",", ":")),
        encoding="utf-8",
    )

    # Build team -> latest 5-player roster map for Free Mode presets
    roster_acc: dict[str, dict[str, str]] = {}
    for ps in all_player_stats:
        tname = ps["teamName"]
        if tname not in roster_acc:
            roster_acc[tname] = {}
        roster_acc[tname][ps["playerName"]] = ps["agent"]
    team_rosters = {
        tname: [{"name": pname, "agent": ag} for pname, ag in list(pmap.items())[:5]]
        for tname, pmap in sorted(roster_acc.items())
    }

    summary = {
        "meta": {
            "scope": args.scope,
            "processedSeriesCount": len(processed_ids),
            "processedSeriesIds": sorted(processed_ids),
            "utilityClusterCount": len(clusters),
            "weaponRecordCount": len(all_weapons),
            "antiStratCount": len(antistrats),
            "teamStatCount": len(all_team_stats),
            "playerStatCount": len(all_player_stats),
            "weaponMasteryCount": len(all_weapon_mastery),
        },
        "gamesMeta": games_meta,
        "roundDenominators": all_denoms,
        "weaponRecords": all_weapons,
        "teamStats": all_team_stats,
        "playerStats": all_player_stats,
        "weaponMastery": all_weapon_mastery,
        "teamRosters": team_rosters,
        "antiStrats": antistrats,
    }
    (out_dir / "scouting_summary.json").write_text(
        json.dumps(summary, separators=(",", ":")),
        encoding="utf-8",
    )
    (out_dir / "utility_clusters.json").write_text(
        json.dumps({"gamesMeta": games_meta, "clusters": clusters}, separators=(",", ":")),
        encoding="utf-8",
    )

    if demo_replays:
        (out_dir / "demo_replays.json").write_text(
            json.dumps({"replays": demo_replays}, separators=(",", ":")),
            encoding="utf-8",
        )

    print(
        f"[ggval] Wrote bundles to {out_dir}: "
        f"{len(clusters)} utility clusters, {len(all_weapons)} weapon records, "
        f"{len(antistrats)} anti-strats, {len(demo_replays)} demo replays."
    )


if __name__ == "__main__":
    main()
