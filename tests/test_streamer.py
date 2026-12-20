"""Unit tests for Phase 1 in-memory GRID telemetry streamer and discovery logic."""

from __future__ import annotations

import io
import json
from pathlib import Path

import httpx
import zstandard as zstd

from etl.discover import inspect_sample_series, summarize_metadata
from etl.streamer import GridStreamer


def _compress_jsonl(records: list[dict]) -> bytes:
    payload = "\n".join(json.dumps(r) for r in records) + "\n"
    return zstd.ZstdCompressor().compress(payload.encode("utf-8"))


def test_local_streamer_reads_csv_and_zst(tmp_path: Path) -> None:
    (tmp_path / "val").mkdir()
    (tmp_path / "val" / "series.csv").write_text(
        "series_id,event,stage,scheduled_start,teams,file,ability_supplement\n"
        "1001,VCT Americas,Playoffs,2026-05-01T18:00:00Z,Cloud9 vs Sentinels,"
        "val/events_1001_grid.jsonl.zst,val-ability-supplements/1001.jsonl.zst\n",
        encoding="utf-8",
    )

    sample_events = [
        {"sequenceNumber": 1, "occurredAt": "2026-05-01T18:00:00Z", "events": [{"id": "e1", "type": "grid-started-feed"}]},
        {"sequenceNumber": 2, "occurredAt": "2026-05-01T18:05:00Z", "events": [{"id": "e2", "type": "player-used-ability"}]},
    ]
    (tmp_path / "val" / "events_1001_grid.jsonl.zst").write_bytes(_compress_jsonl(sample_events))

    streamer = GridStreamer(data_dir=tmp_path)
    assert streamer.mode == "local"

    rows = streamer.read_csv("val/series.csv")
    assert len(rows) == 1
    assert rows[0]["series_id"] == "1001"

    streamed = list(streamer.stream_jsonl_zst("val/events_1001_grid.jsonl.zst"))
    assert len(streamed) == 2
    assert streamed[1]["events"][0]["id"] == "e2"


def test_remote_streamer_streams_zst_in_memory(monkeypatch) -> None:
    sample_events = [
        {
            "sequenceNumber": 1,
            "occurredAt": "2026-05-01T18:00:00Z",
            "events": [
                {
                    "id": "ev-1",
                    "type": "player-used-ability",
                    "includesFullState": True,
                    "seriesState": {
                        "games": [
                            {
                                "id": "g1",
                                "map": {"name": "Ascent", "bounds": {"min": {"x": -100, "y": -100}, "max": {"x": 100, "y": 100}}},
                                "segments": [{"id": "r1", "type": "round"}],
                                "teams": [
                                    {
                                        "name": "Cloud9",
                                        "score": 13,
                                        "players": [
                                            {
                                                "id": "p1",
                                                "name": "OXY",
                                                "currentHealth": 100,
                                                "inventory": {"items": []},
                                                "abilities": [{"id": "dash", "charges": 1}],
                                            }
                                        ],
                                    }
                                ],
                            }
                        ]
                    },
                }
            ],
        }
    ]
    compressed_feed = _compress_jsonl(sample_events)
    compressed_supp = _compress_jsonl(
        [
            {
                "series_id": "1001",
                "game_id": "g1",
                "grid_event_id": "ev-1",
                "in_grid": True,
                "quality": "ok",
                "slot": "ABILITY_1",
                "frame_before": {"offset_ms": -100},
                "frame_after": {"offset_ms": 100},
            }
        ]
    )

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path.endswith("events_1001_grid.jsonl.zst"):
            return httpx.Response(200, content=compressed_feed)
        if path.endswith("1001.jsonl.zst"):
            return httpx.Response(200, content=compressed_supp)
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    real_client = httpx.Client

    def mock_client(*args, **kwargs):
        kwargs["transport"] = transport
        return real_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "Client", mock_client)

    streamer = GridStreamer(data_dir=None, remote_base_url="https://example.test/repo")
    assert streamer.mode == "remote"

    summary = inspect_sample_series(
        streamer,
        {
            "series_id": "1001",
            "event": "VCT Americas",
            "teams": "Cloud9 vs Sentinels",
            "scheduled_start": "2026-05-01T18:00:00Z",
            "file": "val/events_1001_grid.jsonl.zst",
            "ability_supplement": "val-ability-supplements/1001.jsonl.zst",
        },
    )
    assert summary["envelope_count"] == 1
    assert summary["supplement"]["matched_to_grid_events"] == 1
    assert "Ascent" in summary["map_bounds"]


def test_summarize_metadata_filters_val_and_valid_games(tmp_path: Path) -> None:
    (tmp_path / "val").mkdir()
    (tmp_path / "meta").mkdir()

    (tmp_path / "val" / "series.csv").write_text(
        "series_id,event,stage,scheduled_start,teams,file,ability_supplement\n"
        "1001,VCT Americas 2026,Playoffs,2026-05-01T18:00:00Z,Cloud9 vs Sentinels,val/a.zst,val-ability-supplements/1001.jsonl.zst\n",
        encoding="utf-8",
    )
    (tmp_path / "meta" / "games.csv").write_text(
        "title,series_id,game_id,game_number,map,patch,started_at,finished,winner_team_id,team1_id,team1_name,team1_side,team1_score,team2_id,team2_name,team2_side,team2_score,session,session_valid\n"
        "val,1001,g1,1,Ascent,10.08,2026-05-01,true,t1,t1,Cloud9,attack,13,t2,Sentinels,defense,9,1,true\n"
        "val,1001,g0,1,Bind,10.08,2026-05-01,false,,t1,Cloud9,attack,0,t2,Sentinels,defense,0,1,false\n"
        "lol,2001,lg1,1,Summoner's Rift,15.1,2026-05-01,true,lt1,lt1,Cloud9 Kia,blue,1,lt2,TL,red,0,1,true\n",
        encoding="utf-8",
    )
    (tmp_path / "meta" / "teams.csv").write_text(
        "title,team_id,name,other_names,series_count,events,first_seen,last_seen\n"
        "val,t1,Cloud9,,1,VCT Americas 2026,2026-05-01,2026-05-01\n",
        encoding="utf-8",
    )
    (tmp_path / "meta" / "players.csv").write_text(
        "title,player_id,name,other_names,latest_team_id,latest_team_name,team_ids,series_count,first_seen,last_seen\n"
        "val,p1,OXY,,t1,Cloud9,t1,1,2026-05-01,2026-05-01\n",
        encoding="utf-8",
    )
    (tmp_path / "meta" / "characters.csv").write_text(
        "title,character_id,name,games_played\n"
        "val,jett,Jett,1\n",
        encoding="utf-8",
    )
    (tmp_path / "meta" / "tournaments.csv").write_text(
        "title,tournament_id,tournament_name,event,event_tournament_id,stage,series_count,first_scheduled,last_scheduled\n"
        "val,tour1,VCT Americas,VCT Americas 2026,tour0,Playoffs,1,2026-05-01,2026-05-01\n",
        encoding="utf-8",
    )

    streamer = GridStreamer(data_dir=tmp_path)
    meta = summarize_metadata(streamer)
    assert meta["series_count"] == 1
    assert meta["games_valid"] == 1
    assert meta["games_invalid"] == 1
    assert meta["maps"] == {"Ascent": 1}
    assert len(meta["c9_series"]) == 1
