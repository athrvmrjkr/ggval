# GGVAL — Requirements

## Functional Requirements (v1 — Hackathon Submission)

### DATA-01: Zero-Local-Storage Remote Data Ingestion
- Stream `meta/*.csv`, `val/series.csv`, and specific `.jsonl.zst` files **in memory over HTTPS** directly from `https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/...` (with optional `STL_DATA_DIR` override) — zero 1.4 GB data stored permanently on local disk.
- Never upload raw GRID data to Hugging Face Datasets; deploy Python compute API cleanly (e.g., stateless Hugging Face Space) if needed.
- Enforce `.gitignore` rules blocking `*.zst`, `*.jsonl`, `*.parquet`, `*.sqlite`, `*.duckdb`, and `stl-hackathon-2026-grid-starter/`.

### DATA-02: Accurate GRID Replay & Supplement Join
- Stream `.jsonl.zst` files line-by-line (no full-corpus decompression).
- Exclude invalid sessions (`session_valid == false`), handle multi-session series (`2855006`, `2890336`), and drop rolled-back `series-!started-game` games.
- Join `val-ability-supplements/{seriesId}.jsonl.zst` on `grid_event_id == events[].id` (`in_grid == true`), preferring `interpolated.position` & `interpolated.view` and respecting `quality` / 1 Hz low-rate flags.

### SCOUT-01: Utility Placement & Ability Analysis Engine
- Categorize abilities into: `Placeable Sentinel` (highest priority: Cypher, Killjoy, Vyse, Chamber, Deadlock), `Recon`, `Smoke`, `Stall/Molly`, `Flash/Other`.
- Compute cast origin coordinates, projected aim-ray target zones, and round-frequency stats per `(team, map, side, agent, ability)`.

### SCOUT-02: Operator & Sniper Tendency Profiler
- Track `Operator` (plus `Odin` / `Outlaw` toggle) buy/pickup/possession rates per team, player, and agent, including possession shifts.
- Bucket sniper positions by round clock (`0–20s` early-round / aggressive, `20–40s` mid-round, `40s+` late/retake) and classify setup posture (aggressive forward vs. passive anchor).

### SCOUT-03: Anti-Strat & Cloud9 Self-Scout Engine
- Generate deterministic, evidence-cited tactical recommendations (e.g., `"X/Y rounds (Z%)"` + counter-utility/ban/pathing suggestion).
- Support **Self-Scout Mode** specifically highlighting `Cloud9` (VCT Americas) and `Cloud9 GC` (Game Changers) predictable tendencies.

### UI-01: Official VALORANT Tactical HUD Web App & Visual Lineup Cues
- Dark obsidian (`#0F1923`) + VALORANT crimson (`#FF4655`) + Cloud9 sky-cyan (`#00AEEF`) design system with tabular monospace telemetry.
- Clickable **Agent & Ability icon filter strip** + **Start-Zone / End-Zone map markers** (inspired by `lineupsvalorant.com`) showing Cast Origin → Aim Vector / Landing Zone visual cues.
- Full multi-dimensional filters: **Year (2025 / 2026), Tournament, Team (Opponent or Cloud9 Self-Scout), Specific Match, Map, Player, Agent, Side, Weapon, and Time Window**.
- Evidence Inspector drawer showing sample size, match list, and round breakdown for any hotspot.
- Printable / PDF Pre-Match Coach Briefing view + mandatory Riot Games disclaimer footer.

### REPLAY-01: 2D Round Replay Theatre (Second-by-Second Player Inspector)
- Stream single match `.jsonl.zst` on-demand in RAM via Hugging Face Space FastAPI backend (zero local disk storage).
- Reconstruct per-second round frames (`seriesState` + `seriesStateDelta` state merging + position interpolation) with a **Play / Pause / 1-second timeline scrubber**.
- Click any of the 10 players at any second in the round (or read the live 5v5 Roster HUD) to inspect **HP, Shield/Armor, Equipped Gun/Inventory, Credits, Abilities Remaining, and K/D/A**.

### AGENT-01: "Ask GGVAL" Tactical Copilot Add-On (Post-Core — Phase 4)
- Built after the core visual dashboard is complete and verified.
- Collapsible natural-language Q&A assistant wired strictly via tool calls to GGVAL's structured stats/aggregates (never raw hallucinated text), returning exact numbers, sample sizes, and deep-links onto the 2D map.

### LINEUP-01: Coach Lineups Playbook Vault (Post-Core — Phase 4)
- Built after the core visual dashboard is complete and verified.
- Dedicated Lineups tab reusing the `lineupsvalorant.com`-style Agent/Ability bar and Start/End map markers where coaches or players can create, save, filter, and export their own custom counter-lineups (stand position, landing target, agent, ability, tactical note, optional reference clip).

### COMP-01: JetBrains & Submission Readiness
- Open, build, run, and verify `ggval` inside a JetBrains IDE (`WebStorm`/`PyCharm`) and/or `JetBrains Air`; commit `.idea/` evidence.
- Include root `LICENSE` (MIT), comprehensive `README.md`, Methodology write-up, Tooling explanation, `AI_WORKFLOW.md` (bonus prize), live deployed URL, and <3-minute YouTube demo video.
