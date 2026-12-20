"""GGVAL Stateless FastAPI Compute Service (deployable to Hugging Face Spaces).

Streams Cloud9 GRID starter feeds in RAM on demand over HTTPS (zero local storage,
zero raw dataset mirroring) to serve second-by-second 2D Round Replay frames and
live per-series scouting summaries.
"""

from __future__ import annotations

from collections import OrderedDict
from functools import lru_cache
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from etl.antistrat import generate_antistrats
from etl.replay_engine import ParsedGame, parse_series_telemetry, reconstruct_round_timeline
from etl.scouting_etl import extract_game_scouting
from etl.streamer import GridStreamer

app = FastAPI(
    title="GGVAL Tactical Telemetry & Replay API",
    version="0.1.0",
    description="Zero-local-storage GRID VALORANT streaming & 2D Round Replay compute service.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

_SERIES_CACHE_MAX = 8
_SERIES_CACHE: OrderedDict[str, list[ParsedGame]] = OrderedDict()


def get_streamer() -> GridStreamer:
    return GridStreamer()


@lru_cache(maxsize=1)
def _load_series_index() -> dict[str, dict[str, str]]:
    streamer = get_streamer()
    rows = streamer.read_csv("val/series.csv")
    return {r["series_id"]: r for r in rows if r.get("series_id")}


@lru_cache(maxsize=1)
def _load_valid_games_index() -> list[dict[str, str]]:
    streamer = get_streamer()
    return [
        g
        for g in streamer.read_csv("meta/games.csv")
        if g.get("title") == "val" and g.get("session_valid", "").lower() == "true"
    ]


def _get_parsed_series(series_id: str) -> tuple[dict[str, str], list[ParsedGame]]:
    series_index = _load_series_index()
    row = series_index.get(series_id)
    if not row:
        raise HTTPException(status_code=404, detail=f"Series {series_id} not found in val/series.csv")

    if series_id in _SERIES_CACHE:
        _SERIES_CACHE.move_to_end(series_id)
        return row, _SERIES_CACHE[series_id]

    streamer = get_streamer()
    parsed = parse_series_telemetry(
        streamer=streamer,
        series_id=series_id,
        feed_path=row["file"],
        supp_path=row.get("ability_supplement") or None,
    )
    _SERIES_CACHE[series_id] = parsed
    if len(_SERIES_CACHE) > _SERIES_CACHE_MAX:
        _SERIES_CACHE.popitem(last=False)
    return row, parsed


@app.get("/health")
def health() -> dict[str, Any]:
    streamer = get_streamer()
    return {
        "status": "ok",
        "service": "ggval-api",
        "streamerMode": streamer.mode,
        "cachedSeries": len(_SERIES_CACHE),
    }


@app.get("/api/catalog")
def get_catalog() -> dict[str, Any]:
    series_index = _load_series_index()
    games = _load_valid_games_index()
    games_by_sid: dict[str, list[dict[str, Any]]] = {}
    for g in games:
        games_by_sid.setdefault(g["series_id"], []).append(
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

    matches = []
    for sid, row in series_index.items():
        matches.append(
            {
                "seriesId": sid,
                "year": (row.get("scheduled_start") or "")[:4],
                "scheduledStart": row.get("scheduled_start") or "",
                "event": row.get("event") or "",
                "stage": row.get("stage") or "",
                "teams": row.get("teams") or "",
                "hasSupplement": bool(row.get("ability_supplement")),
                "games": games_by_sid.get(sid, []),
            }
        )
    matches.sort(key=lambda m: m["scheduledStart"], reverse=True)
    return {"seriesCount": len(matches), "matches": matches}


@app.get("/api/series/{series_id}/games")
def get_series_games(series_id: str) -> dict[str, Any]:
    row, parsed_games = _get_parsed_series(series_id)
    return {
        "seriesId": series_id,
        "event": row.get("event", ""),
        "teams": row.get("teams", ""),
        "games": [
            {
                "gameId": g.game_id,
                "gameNumber": g.game_number,
                "map": g.map_name,
                "teams": g.teams,
                "rounds": [
                    {
                        "roundNumber": r.round_number,
                        "winnerTeamId": r.winner_team_id,
                        "winnerSide": r.winner_side,
                        "bombPlantedSec": r.bomb_planted_s,
                        "abilityCount": len(r.ability_events),
                        "killCount": len(r.kill_events),
                    }
                    for r in g.rounds
                    if r.samples
                ],
            }
            for g in parsed_games
        ],
    }


@app.get("/api/replay/{series_id}/{game_id}/{round_number}")
def get_round_replay(series_id: str, game_id: str, round_number: int) -> dict[str, Any]:
    _, parsed_games = _get_parsed_series(series_id)
    game = next((g for g in parsed_games if g.game_id == game_id), None)
    if game is None:
        raise HTTPException(status_code=404, detail=f"Game {game_id} not found in series {series_id}")
    rnd = next((r for r in game.rounds if r.round_number == round_number), None)
    if rnd is None:
        raise HTTPException(status_code=404, detail=f"Round {round_number} not found in game {game_id}")
    return reconstruct_round_timeline(game, rnd)


@app.get("/api/scout/series/{series_id}")
def scout_series(series_id: str) -> dict[str, Any]:
    row, parsed_games = _get_parsed_series(series_id)
    games_meta = {g["game_id"]: g for g in _load_valid_games_index() if g["series_id"] == series_id}

    all_util: list[dict[str, Any]] = []
    all_weapons: list[dict[str, Any]] = []
    all_denoms: list[dict[str, Any]] = []

    for g in parsed_games:
        res = extract_game_scouting(g, row, games_meta.get(g.game_id))
        all_util.extend(res["utilityEvents"])
        all_weapons.extend(res["weaponRecords"])
        all_denoms.extend(res["roundDenominators"])

    antistrats = generate_antistrats(all_util, all_weapons, all_denoms)
    return {
        "seriesId": series_id,
        "event": row.get("event", ""),
        "teams": row.get("teams", ""),
        "utilityEvents": all_util,
        "weaponRecords": all_weapons,
        "roundDenominators": all_denoms,
        "antiStrats": antistrats,
    }
