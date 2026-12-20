# GGVAL — Project Context

## What This Is
**GGVAL** is an automated VALORANT tactical scouting web application built for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 1: VAL/GC — VALORANT Tactical Scouting, Utility Placement & Operator Profiler, plus the Best AI-Powered Workflow Story bonus prize).

It transforms raw GRID match event feeds (`857` pro VALORANT series, `2,081` games, and `856` 3D ability-cast supplements across VCT Americas, Masters, and Game Changers) into a coach-ready, official-VALORANT-themed tactical war room featuring:
- Interactive 2D map heatmaps for Sentinel & ability placements
- Time-bucketed Operator / sniper positioning & economy profiling (`0–20s`, `20–40s`, `40s+`)
- Evidence-backed Anti-Strat recommendations for Cloud9 coaches
- Cloud9 & Cloud9 GC Self-Scouting mode
- 1-click printable/PDF Pre-Match Coach Briefing

## Core Value Proposition
Coaches have zero time for spreadsheet chaos or raw JSONL logs. Every insight in GGVAL is **visual-first, filterable in 2 clicks, backed by exact sample counts** (e.g., `14/20 defense rounds, 70%`), and runs instantaneously in a browser via pre-aggregated sanitized telemetry bundles.

## Hard Constraints
1. **Deadline:** January 12, 2027 at 11:00 AM PT (00:30 AM IST Jan 13).
2. **JetBrains Compliance:** Must use at least one JetBrains tool (`WebStorm`, `PyCharm`, `JetBrains Air`, or `Junie`), document its role in the submission, and commit `.idea/` (or `.air/`/`.junie/`) evidence alongside Antigravity workflow logs.
3. **GRID Data License (Zero-Local-Disk & Zero-Mirroring Rule):**
   - Never commit `stl-hackathon-2026-grid-starter/`, `.zst`, `.jsonl`, `meta/*.csv`, `.parquet`, `.sqlite`, or `.duckdb` to git.
   - **Never upload/mirror raw GRID files to Hugging Face Datasets** (`LICENSE.md` Section 3(a) explicitly forbids dataset hubs).
   - To keep **zero local data on disk**, stream `meta/*.csv` and selected `.jsonl.zst` files **in memory over HTTPS** from `https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/...` (optionally deployed as a stateless compute API on **Hugging Face Spaces**), and serve sanitized aggregate summary JSONs (`web/public/data/`) for instant multi-filter queries (Year, Tournament, Team, Match, Map, Player, Agent, Side, Weapon, Time Window).
4. **Post-Core AI Copilot:** After the main visual product is complete, wrap an evidence-grounded Q&A stats agent ("Ask GGVAL") around it that answers natural-language questions from real computed stats with sample-size citations.
5. **Riot Games Legal Policy:** Include the required Riot non-endorsement disclaimer in UI footer and README; no betting/MMR features; clean original vector map schematics.
6. **Open-Source License:** Root `LICENSE` file (`MIT`) visible on GitHub/GitLab/Bitbucket.

## Key Milestones
- **M1:** Data discovery, map coordinate calibration & ETL schema verified
- **M2:** Streaming Python ETL producing sanitized aggregates for all teams (including Cloud9 & Cloud9 GC)
- **M3:** VALORANT-themed interactive web app deployed live with zero console errors
- **M4:** JetBrains IDE / Air verification + AI workflow case study + 3-minute YouTube demo submitted on Devpost
