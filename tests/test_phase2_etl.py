"""Unit tests for Phase 2 ETL, Replay Engine, Anti-Strat Engine, and FastAPI Service."""

from __future__ import annotations

import json
from pathlib import Path

import zstandard as zstd
from fastapi.testclient import TestClient

from api import main as api_main
from etl.antistrat import generate_antistrats
from etl.build_aggregates import aggregate_utility_clusters
from etl.map_geometry import classify_posture, classify_time_bucket, infer_callout_zone, normalize_point, project_aim_point
from etl.replay_engine import parse_series_telemetry, reconstruct_round_timeline
from etl.scouting_etl import extract_game_scouting
from etl.streamer import GridStreamer


def _write_zst(path: Path, records: list[dict]) -> None:
    payload = "\n".join(json.dumps(r) for r in records) + "\n"
    path.write_bytes(zstd.ZstdCompressor().compress(payload.encode("utf-8")))


def _build_synthetic_feed(tmp_path: Path) -> tuple[Path, str, str]:
    (tmp_path / "val").mkdir(exist_ok=True)
    (tmp_path / "val-ability-supplements").mkdir(exist_ok=True)
    (tmp_path / "meta").mkdir(exist_ok=True)

    (tmp_path / "val" / "series.csv").write_text(
        "series_id,event,stage,scheduled_start,teams,file,ability_supplement\n"
        "9001,VCT Americas 2026,Playoffs,2026-05-01T18:00:00Z,Cloud9 vs Sentinels,"
        "val/events_9001_grid.jsonl.zst,val-ability-supplements/9001.jsonl.zst\n",
        encoding="utf-8",
    )
    (tmp_path / "meta" / "games.csv").write_text(
        "title,series_id,game_id,game_number,map,patch,started_at,finished,winner_team_id,team1_id,team1_name,team1_side,team1_score,team2_id,team2_name,team2_side,team2_score,session,session_valid\n"
        "val,9001,g-valid,1,ascent,10.08,2026-05-01T18:00:00Z,True,t1,t1,Cloud9,defender,13,t2,Sentinels,attacker,8,1,True\n",
        encoding="utf-8",
    )

    def make_full_state(gid: str, p1_x: float, p1_y: float, p1_hp: int = 100, p1_weapons=None) -> dict:
        items = [{"id": "heavyshield", "name": "heavyShield", "equipped": 1}]
        for w in (p1_weapons or ["operator", "classic"]):
            items.append({"id": w, "name": w.title(), "equipped": 1 if w != "classic" else 0})
        return {
            "games": [
                {
                    "id": gid,
                    "sequenceNumber": 1,
                    "map": {"name": "ascent", "bounds": {"min": {"x": -4850.0, "y": -11100.0}, "max": {"x": 7550.0, "y": 2200.0}}},
                    "teams": [
                        {
                            "id": "t1",
                            "name": "Cloud9",
                            "side": "defender",
                            "score": 1,
                            "players": [
                                {
                                    "id": "p1",
                                    "name": "OXY",
                                    "character": {"id": "chamber", "name": "chamber"},
                                    "alive": True,
                                    "currentHealth": p1_hp,
                                    "currentArmor": 50,
                                    "money": 1200,
                                    "loadoutValue": 5700,
                                    "position": {"x": p1_x, "y": p1_y},
                                    "inventory": {"items": items},
                                    "abilities": [{"id": "trademark", "name": "trademark", "charges": 1, "ready": True}],
                                }
                            ],
                        },
                        {
                            "id": "t2",
                            "name": "Sentinels",
                            "side": "attacker",
                            "score": 0,
                            "players": [
                                {
                                    "id": "p2",
                                    "name": "zekken",
                                    "character": {"id": "jett", "name": "jett"},
                                    "alive": True,
                                    "currentHealth": 100,
                                    "currentArmor": 50,
                                    "money": 1500,
                                    "loadoutValue": 3900,
                                    "position": {"x": 1500.0, "y": -3000.0},
                                    "inventory": {"items": [{"id": "vandal", "name": "Vandal", "equipped": 1}]},
                                    "abilities": [{"id": "tailwind", "name": "tailwind", "charges": 1, "ready": True}],
                                }
                            ],
                        },
                    ],
                }
            ]
        }

    # Include one rolled-back game ("g-bad") and one valid game ("g-valid") with 1 round
    events = [
        {
            "occurredAt": "2026-05-01T18:00:00.000Z",
            "events": [
                {"id": "e0", "type": "grid-started-feed", "includesFullState": False},
                {"id": "e1", "type": "series-started-game", "includesFullState": True, "seriesState": make_full_state("g-bad", 0, 0)},
                {"id": "e2", "type": "series-!started-game", "target": {"id": "g-bad"}, "includesFullState": False},
                {"id": "e3", "type": "series-started-game", "includesFullState": True, "seriesState": make_full_state("g-valid", 800.0, -7500.0)},
                {"id": "e4", "type": "game-started-round", "target": {"id": "round-1"}, "includesFullState": False},
                {"id": "e5", "type": "round-ended-freezetime", "includesFullState": True, "seriesState": make_full_state("g-valid", 800.0, -7500.0)},
            ],
        },
        {
            "occurredAt": "2026-05-01T18:00:05.000Z",
            "events": [
                {
                    "id": "ab-1",
                    "type": "player-used-ability",
                    "actor": {"type": "player", "id": "p1", "state": {"id": "p1", "name": "OXY"}},
                    "target": {"type": "ability", "id": "trademark", "state": {"id": "trademark", "name": "trademark"}},
                    "includesFullState": False,
                    "seriesState": {
                        "games": [
                            {
                                "id": "g-valid",
                                "teams": [
                                    {"id": "t1", "players": [{"id": "p1", "position": {"x": 5200.0, "y": -3200.0}}]}
                                ],
                            }
                        ]
                    },
                }
            ],
        },
        {
            "occurredAt": "2026-05-01T18:00:12.000Z",
            "events": [
                {
                    "id": "clk-1",
                    "type": "game-set-gameClock",
                    "includesFullState": False,
                    "seriesState": {
                        "games": [
                            {
                                "id": "g-valid",
                                "teams": [
                                    {"id": "t1", "players": [{"id": "p1", "position": {"x": 6000.0, "y": -4500.0}}]}
                                ],
                            }
                        ]
                    },
                }
            ],
        },
        {
            "occurredAt": "2026-05-01T18:00:16.000Z",
            "events": [
                {
                    "id": "k-1",
                    "type": "player-killed-player",
                    "actor": {"type": "player", "id": "p1"},
                    "target": {"type": "player", "id": "p2"},
                    "includesFullState": True,
                    "seriesState": make_full_state("g-valid", 6000.0, -4500.0, p1_hp=82),
                },
                {
                    "id": "w-1",
                    "type": "team-won-round",
                    "actor": {"type": "team", "id": "t1"},
                    "includesFullState": False,
                },
                {
                    "id": "end-1",
                    "type": "game-ended-round",
                    "includesFullState": False,
                },
            ],
        },
    ]

    supp = [
        {
            "series_id": "9001",
            "game_id": "g-valid",
            "grid_event_id": "ab-1",
            "in_grid": True,
            "quality": "gap_exceeded",
            "frame_before": {"offset_ms": -40, "position": {"x": 5200.0, "y": -3200.0, "z": 0.0}, "view": {"x": 0.0, "y": 1.0, "z": 0.0}},
            "frame_after": {"offset_ms": 1400, "position": {"x": 0.0, "y": 0.0, "z": 0.0}, "view": {"x": 0.0, "y": -1.0, "z": 0.0}},
            "interpolated": {"position": {"x": 9999.0, "y": 9999.0, "z": 0.0}, "view": {"x": 1.0, "y": 0.0, "z": 0.0}},
        }
    ]

    _write_zst(tmp_path / "val" / "events_9001_grid.jsonl.zst", events)
    _write_zst(tmp_path / "val-ability-supplements" / "9001.jsonl.zst", supp)
    return tmp_path, "val/events_9001_grid.jsonl.zst", "val-ability-supplements/9001.jsonl.zst"


def test_map_geometry_helpers() -> None:
    pt = normalize_point("ascent", 6154.0, -6626.0)
    assert 0.30 <= pt.nx <= 0.40
    assert 0.10 <= pt.ny <= 0.20

    proj = project_aim_point("ascent", 6154.0, -6626.0, 0.0, 1.0, 2000.0)
    assert proj.nx > pt.nx

    assert "A" in infer_callout_zone("ascent", 0.35, 0.14)
    assert "B" in infer_callout_zone("ascent", 0.285, 0.737)
    assert classify_time_bucket(12.0) == "0-20s"
    assert classify_time_bucket(28.0) == "20-40s"
    assert classify_time_bucket(80.0) == "70s+"
    assert classify_posture("defender", 0.55, 0.50, "ascent") == "Aggressive Forward"
    assert classify_posture("defender", 0.18, 0.44, "ascent") == "Passive Anchor"


def test_replay_engine_and_scouting_etl(tmp_path: Path) -> None:
    root, feed, supp = _build_synthetic_feed(tmp_path)
    streamer = GridStreamer(data_dir=root)
    games = parse_series_telemetry(streamer, "9001", feed, supp)

    assert len(games) == 1
    game = games[0]
    assert game.game_id == "g-valid"
    assert len(game.rounds) == 1

    rnd = game.rounds[0]
    assert rnd.winner_team_id == "t1"
    assert len(rnd.ability_events) == 1
    ab = rnd.ability_events[0]
    assert ab["category"] == "placeable_sentinel"
    assert ab["lowRate"] is True  # dt = 1440ms > 600ms
    # gap_exceeded should use frame_before (offset_ms=-40) not interpolated(9999)
    assert ab["castNx"] < 0.9
    assert ab["callout"] != ""

    timeline = reconstruct_round_timeline(game, rnd)
    assert timeline["durationSec"] == 16
    assert len(timeline["frames"]) == 17
    f16_p1 = next(p for p in timeline["frames"][16]["players"] if p["playerId"] == "p1")
    assert f16_p1["hp"] == 82
    assert f16_p1["armor"] == 50
    assert f16_p1["equippedWeapon"] == "operator"
    assert f16_p1["money"] == 1200

    scouting = extract_game_scouting(
        game,
        {"scheduled_start": "2026-05-01T18:00:00Z", "event": "VCT Americas 2026", "stage": "Playoffs", "teams": "Cloud9 vs Sentinels"},
        {"patch": "10.08"},
    )
    assert len(scouting["utilityEvents"]) == 1
    assert len(scouting["weaponRecords"]) == 1
    assert scouting["weaponRecords"][0]["weapon"] == "operator"
    assert scouting["weaponRecords"][0]["earlyPosture"] == "Aggressive Forward"

    games_meta, clusters = aggregate_utility_clusters(scouting["utilityEvents"])
    assert len(games_meta) == 1 and games_meta[0]["gameId"] == "g-valid"
    assert len(clusters) == 1
    assert clusters[0]["gi"] == 0
    assert clusters[0]["h"] == 1
    assert clusters[0]["rc"] == 1


def test_antistrat_evidence_citations() -> None:
    util = [
        {
            "teamName": "Team X",
            "map": "ascent",
            "side": "defender",
            "category": "placeable_sentinel",
            "agent": "cypher",
            "abilityName": "Trapwire",
            "callout": "B Main / Choke",
            "gameId": "g1",
            "seriesId": "s1",
            "roundNumber": r,
            "projNx": 0.2,
            "projNy": 0.55,
        }
        for r in range(1, 6)
    ]
    denoms = [{"teamName": "Team X", "map": "ascent", "side": "defender", "seriesId": "s1", "rounds": 6}]
    insights = generate_antistrats(util, [], denoms)
    assert len(insights) == 1
    assert "5/6 defender rounds" in insights[0]["evidence"]
    assert insights[0]["type"] == "anti_strat"


def test_fastapi_endpoints(tmp_path: Path, monkeypatch) -> None:
    root, _, _ = _build_synthetic_feed(tmp_path)
    api_main._SERIES_CACHE.clear()
    api_main._load_series_index.cache_clear()
    api_main._load_valid_games_index.cache_clear()
    monkeypatch.setattr(api_main, "get_streamer", lambda: GridStreamer(data_dir=root))

    client = TestClient(api_main.app)
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/api/catalog").json()["seriesCount"] == 1
    assert client.get("/api/series/9001/games").json()["games"][0]["rounds"][0]["roundNumber"] == 1
    rep = client.get("/api/replay/9001/g-valid/1").json()
    assert rep["durationSec"] == 16
    assert client.get("/api/scout/series/9001").json()["weaponRecords"][0]["weapon"] == "operator"
