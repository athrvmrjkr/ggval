"""Phase 1 GRID Data Discovery script.

Streams metadata CSVs and a sample Cloud9 series + ability supplement in memory
over HTTPS (zero local storage) to verify schemas, map bounds, player state fields,
and Cloud9 / Cloud9 GC coverage.
"""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from etl.streamer import GridStreamer


def summarize_metadata(streamer: GridStreamer) -> dict[str, Any]:
    """Fetch and summarize VALORANT metadata tables in memory."""
    series_rows = streamer.read_csv("val/series.csv")
    games_rows = [r for r in streamer.read_csv("meta/games.csv") if r.get("title") == "val"]
    teams_rows = [r for r in streamer.read_csv("meta/teams.csv") if r.get("title") == "val"]
    players_rows = [r for r in streamer.read_csv("meta/players.csv") if r.get("title") == "val"]
    chars_rows = [r for r in streamer.read_csv("meta/characters.csv") if r.get("title") == "val"]
    tournaments_rows = [
        r for r in streamer.read_csv("meta/tournaments.csv") if r.get("title") == "val"
    ]

    valid_games = [g for g in games_rows if g.get("session_valid", "").lower() == "true"]
    invalid_games = [g for g in games_rows if g.get("session_valid", "").lower() != "true"]

    years = Counter(r["scheduled_start"][:4] for r in series_rows if r.get("scheduled_start"))
    maps = Counter(g["map"] for g in valid_games if g.get("map"))
    patches = Counter(g["patch"] for g in valid_games if g.get("patch"))
    multi_session_series = sorted({g["series_id"] for g in games_rows if g.get("session", "1") != "1"})

    c9_series = [r for r in series_rows if "Cloud9" in r.get("teams", "")]
    c9_teams = [t for t in teams_rows if "Cloud9" in t.get("name", "") or "Cloud9" in t.get("other_names", "")]

    events_by_year: dict[str, Counter[str]] = defaultdict(Counter)
    for r in series_rows:
        yr = r.get("scheduled_start", "")[:4] or "unknown"
        events_by_year[yr][r.get("event", "unknown")] += 1

    return {
        "mode": streamer.mode,
        "series_count": len(series_rows),
        "series_with_supplement": sum(1 for r in series_rows if r.get("ability_supplement")),
        "games_total_rows": len(games_rows),
        "games_valid": len(valid_games),
        "games_invalid": len(invalid_games),
        "multi_session_series": multi_session_series,
        "teams_count": len(teams_rows),
        "players_count": len(players_rows),
        "characters_count": len(chars_rows),
        "tournaments_count": len(tournaments_rows),
        "years": dict(years),
        "maps": dict(maps.most_common()),
        "patches": dict(patches.most_common(15)),
        "c9_teams": c9_teams,
        "c9_series": c9_series,
        "events_by_year": {k: dict(v.most_common()) for k, v in sorted(events_by_year.items())},
        "characters": [c["name"] for c in chars_rows],
        "csv_columns": {
            "val/series.csv": list(series_rows[0].keys()) if series_rows else [],
            "meta/games.csv": list(games_rows[0].keys()) if games_rows else [],
            "meta/teams.csv": list(teams_rows[0].keys()) if teams_rows else [],
            "meta/players.csv": list(players_rows[0].keys()) if players_rows else [],
        },
    }


def inspect_sample_series(streamer: GridStreamer, series_row: dict[str, str]) -> dict[str, Any]:
    """Stream one series feed + ability supplement in memory and inspect structure."""
    sid = series_row["series_id"]
    feed_path = series_row["file"]
    supp_path = series_row.get("ability_supplement") or ""

    event_types: Counter[str] = Counter()
    ability_event_ids: set[str] = set()
    map_bounds: dict[str, Any] = {}
    sample_player_keys: list[str] = []
    sample_player_inventory_keys: list[str] = []
    sample_player_ability_keys: list[str] = []
    sample_game_keys: list[str] = []
    sample_segment_keys: list[str] = []
    envelope_count = 0
    full_state_count = 0
    final_full_state: dict[str, Any] | None = None

    for env in streamer.stream_jsonl_zst(feed_path):
        envelope_count += 1
        for ev in env.get("events", []):
            etype = ev.get("type", "unknown")
            event_types[etype] += 1
            if etype == "player-used-ability" and ev.get("id"):
                ability_event_ids.add(ev["id"])

            if ev.get("includesFullState") and ev.get("seriesState"):
                full_state_count += 1
                state = ev["seriesState"]
                final_full_state = state
                for game in state.get("games", []):
                    if not sample_game_keys:
                        sample_game_keys = sorted(game.keys())
                    m = game.get("map") or {}
                    m_name = m.get("name")
                    if m_name and m_name not in map_bounds and m.get("bounds"):
                        map_bounds[m_name] = m["bounds"]
                    for seg in game.get("segments", []):
                        if not sample_segment_keys:
                            sample_segment_keys = sorted(seg.keys())
                    for team in game.get("teams", []):
                        for player in team.get("players", []):
                            if not sample_player_keys:
                                sample_player_keys = sorted(player.keys())
                            inv = player.get("inventory")
                            if isinstance(inv, dict) and not sample_player_inventory_keys:
                                sample_player_inventory_keys = sorted(inv.keys())
                            elif isinstance(inv, list) and inv and not sample_player_inventory_keys:
                                sample_player_inventory_keys = sorted(inv[0].keys())
                            abs_list = player.get("abilities")
                            if isinstance(abs_list, list) and abs_list and not sample_player_ability_keys:
                                sample_player_ability_keys = sorted(abs_list[0].keys())

    supp_total = 0
    supp_in_grid = 0
    supp_matched = 0
    supp_quality: Counter[str] = Counter()
    supp_slots: Counter[str] = Counter()
    low_rate_samples = 0

    if supp_path:
        for cast in streamer.stream_jsonl_zst(supp_path):
            supp_total += 1
            supp_quality[cast.get("quality", "unknown")] += 1
            supp_slots[cast.get("slot", "unknown")] += 1
            if cast.get("in_grid"):
                supp_in_grid += 1
                if cast.get("grid_event_id") in ability_event_ids:
                    supp_matched += 1
            fb = cast.get("frame_before")
            fa = cast.get("frame_after")
            if fb and fa and (fa.get("offset_ms", 0) - fb.get("offset_ms", 0)) > 600:
                low_rate_samples += 1

    final_scores = []
    if final_full_state:
        for g in final_full_state.get("games", []):
            final_scores.append(
                {
                    "game_id": g.get("id"),
                    "map": (g.get("map") or {}).get("name"),
                    "scores": {t.get("name"): t.get("score") for t in g.get("teams", [])},
                }
            )

    return {
        "series_id": sid,
        "event": series_row.get("event"),
        "teams": series_row.get("teams"),
        "scheduled_start": series_row.get("scheduled_start"),
        "envelope_count": envelope_count,
        "full_state_count": full_state_count,
        "top_event_types": dict(event_types.most_common(25)),
        "map_bounds": map_bounds,
        "sample_game_keys": sample_game_keys,
        "sample_segment_keys": sample_segment_keys,
        "sample_player_keys": sample_player_keys,
        "sample_player_inventory_keys": sample_player_inventory_keys,
        "sample_player_ability_keys": sample_player_ability_keys,
        "final_scores": final_scores,
        "supplement": {
            "total_casts": supp_total,
            "in_grid": supp_in_grid,
            "matched_to_grid_events": supp_matched,
            "quality_counts": dict(supp_quality),
            "slot_counts": dict(supp_slots),
            "low_rate_samples": low_rate_samples,
        },
    }


def format_markdown_report(meta: dict[str, Any], sample: dict[str, Any]) -> str:
    """Format sanitized, aggregate-only discovery report."""
    lines = [
        "# GGVAL Phase 1 — GRID Data Discovery Report",
        "",
        f"- **Streamer Mode:** `{meta['mode']}` (in-memory HTTPS, zero local dataset storage)",
        f"- **VALORANT Series:** `{meta['series_count']}` (`{meta['series_with_supplement']}` with ability supplements)",
        f"- **VALORANT Game Rows:** `{meta['games_total_rows']}` (`{meta['games_valid']}` valid, `{meta['games_invalid']}` invalid/rolled-back)",
        f"- **Multi-Session Series IDs:** `{', '.join(meta['multi_session_series']) or 'None'}`",
        f"- **Teams / Players / Agents / Tournaments:** `{meta['teams_count']}` teams · `{meta['players_count']}` players · `{meta['characters_count']}` agents · `{meta['tournaments_count']}` tournament stages",
        f"- **Seasons Covered:** `{meta['years']}`",
        "",
        "## Cloud9 & Cloud9 GC Coverage",
        "",
        f"Found **{len(meta['c9_series'])}** VALORANT series featuring Cloud9 / Cloud9 GC:",
        "",
        "| Series ID | Date (UTC) | Event | Stage | Matchup |",
        "|---|---|---|---|---|",
    ]
    for r in meta["c9_series"]:
        lines.append(
            f"| `{r['series_id']}` | {r['scheduled_start'][:10]} | {r['event']} | {r['stage']} | {r['teams']} |"
        )

    lines.extend(["", "## Maps & Sample Counts (Valid Games)", ""])
    for m_name, cnt in meta["maps"].items():
        lines.append(f"- **{m_name}**: {cnt} games")

    lines.extend(["", "## Agents in Dataset", "", ", ".join(f"`{c}`" for c in meta["characters"]), ""])

    lines.extend(
        [
            "## Sample Series Stream Verification",
            "",
            f"- **Sampled Series:** `{sample['series_id']}` — {sample['teams']} ({sample['event']}, {sample['scheduled_start'][:10]})",
            f"- **Envelopes / Full States:** `{sample['envelope_count']}` envelopes · `{sample['full_state_count']}` `includesFullState` snapshots",
            f"- **Final Scores:** `{sample['final_scores']}`",
            f"- **Map Bounds Verified:** `{sample['map_bounds']}`",
            f"- **Player State Keys:** `{sample['sample_player_keys']}`",
            f"- **Inventory Keys:** `{sample['sample_player_inventory_keys']}`",
            f"- **Ability Keys:** `{sample['sample_player_ability_keys']}`",
            f"- **Segment (Round) Keys:** `{sample['sample_segment_keys']}`",
            f"- **Ability Supplement Join:** `{sample['supplement']['matched_to_grid_events']}/{sample['supplement']['in_grid']}` `in_grid` casts matched (`{sample['supplement']['total_casts']}` total casts; quality={sample['supplement']['quality_counts']})",
            "",
            "### Top Event Types in Sample",
            "",
        ]
    )
    for etype, cnt in sample["top_event_types"].items():
        lines.append(f"- `{etype}`: {cnt}")

    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Phase 1 GRID data discovery in memory.")
    parser.add_argument(
        "--series-id",
        default="",
        help="Optional series ID to stream as sample (defaults to most recent Cloud9 series).",
    )
    parser.add_argument(
        "--write-report",
        default="docs/DISCOVERY_REPORT.md",
        help="Path to write sanitized aggregate discovery report.",
    )
    args = parser.parse_args()

    streamer = GridStreamer()
    print(f"[ggval] Streaming metadata in '{streamer.mode}' mode...")
    meta = summarize_metadata(streamer)
    print(
        f"[ggval] Loaded {meta['series_count']} VAL series, "
        f"{meta['games_valid']} valid games, {len(meta['c9_series'])} Cloud9 series."
    )

    target_row = None
    if args.series_id:
        target_row = next((r for r in meta["c9_series"] if r["series_id"] == args.series_id), None)
    if target_row is None and meta["c9_series"]:
        target_row = sorted(meta["c9_series"], key=lambda r: r.get("scheduled_start", ""))[-1]

    if target_row is None:
        raise RuntimeError("No Cloud9 VALORANT series found to inspect.")

    print(f"[ggval] Streaming sample series {target_row['series_id']} ({target_row['teams']})...")
    sample = inspect_sample_series(streamer, target_row)
    report = format_markdown_report(meta, sample)

    out_path = Path(args.write_report)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(report, encoding="utf-8")
    print(f"[ggval] Discovery report written to {out_path}")


if __name__ == "__main__":
    main()
