# GGVAL — VALORANT Tactical Scouting, Utility Placement & Operator Profiler

> **Read this file first.** This is the single source of truth for building **GGVAL**, our winning entry for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 1: VAL/GC + Best AI-Powered Workflow Bonus).
>
> **Workspace Goal:** When you open Antigravity inside `ggval/`, load this brief and `.planning/` so every agent understands the exact hackathon rules, GRID data architecture, VALORANT tactical design system, JetBrains compliance requirements, and phased execution plan.

---

## 1. Hackathon Target & Winning Strategy

| Field | Details |
| :--- | :--- |
| **Hackathon** | Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 ([Devpost](https://cloud9.devpost.com/)) |
| **Primary Track** | **Category 1 (VAL/GC):** VALORANT Tactical Scouting, Utility Placement & Operator Profiler |
| **Bonus Track** | **Best AI-Powered Workflow Story** (stackable with Category 1) |
| **Submission Deadline** | **January 12, 2027 at 11:00 AM PT** (Jan 13, 2027 at 00:30 AM IST) |
| **Prizes** | 1st Place: **$6,000 USD cash** + GDC 2027 pass/flight/hotel + 1-yr JetBrains All Products Pack + $100 C9 gift card<br>2nd Place: **$2,000 USD cash** + JetBrains pack + $100 C9 gift card<br>Bonus Prize: **$1,000 USD cash** + JetBrains pack + $100 C9 gift card |
| **Judges** | Cloud9 leadership & coaches (CEO Jack Etienne, VP Tech Halee Mason, AI Engineer Dhruv Bhanderi, SWE Manager Julien Cheng) + JetBrains engineers/architects |

### What Judges Explicitly Want to See (Submission Specifics)
Judges are evaluating from the perspective of **non-technical VALORANT & Game Changers coaches** who want to replace hours of manual VOD scrubbing with instant, evidence-backed visual answers:
1. **Utility Placement & Ability Analysis:** Visualize where opponents place utility—prioritizing **Placeable Sentinel utility** (Cypher trapwires/cages, Killjoy alarmbots/turrets/nanoswarms, Vyse walls/thorns, Chamber trips, Deadlock sensors), followed by recon, smokes, reactive stall, and flashes.
2. **Operator Tendency & Sniper Profiler:** Track economy/buy & possession rate of high-impact weapons (**Operator**, **Odin**, **Outlaw**), which player/agent holds it, possession shifts, and **time-bucketed map positioning** (e.g., aggressive forward angles `0–20s` vs. passive anchor angles `20–40s+`).
3. **Coach-Friendly Visual Outputs (NOT a generic chatbot):** Clean heatmaps, density gradients, clear callout labels, and simple filters (Opponent Team, Map, Player, Agent, Comp, Patch, Side, Weapon, Ability, Time Window).
4. **Show the Evidence Behind Every Tendency:** Every claim must show sample size (`"14/20 defense rounds (70%) across 4 matches"`), never unverified AI hallucinations.
5. **"Next Level" Differentiators:**
   * **Auto Anti-Strat Solutions for Cloud9:** Data-backed counter-plays (e.g., *"Team X places Cypher utility at B Main in 68% of defense rounds → pair Sova shock/Raze nade clear before fast-hitting B"*).
   * **Cloud9 Self-Scouting Mode:** Run the exact same engine on `Cloud9` (VCT Americas) and `Cloud9 GC` (Game Changers) so coaches can spot where C9 is becoming predictable.
   * **1-Click Pre-Match Coach Brief (PDF/Print Export):** Printable match-prep dossier coaches can take straight into scrim/match prep.

---

## 2. Hard Compliance & Eligibility Rules (DO NOT VIOLATE)

### A. JetBrains Tool Requirement (Pass/Fail Stage 1 Gate)
* **Rule:** *"Your project must be built using at least one JetBrains tool: a JetBrains IDE (such as IntelliJ IDEA, PyCharm, WebStorm, Rider or DataGrip), JetBrains Air (standalone app, IDE plugin, web or CLI) or AI Coding Agent Junie. You may use more than one JetBrains tool, and you may use other editors alongside them."*
* **How we comply cleanly with Antigravity:**
  1. We architect, build, and automate fast using **Antigravity** as our primary coding agent.
  2. Once the free 2-month **JetBrains All Products Pack + AI Ultimate** trial codes arrive by email (or using WebStorm/PyCharm free non-commercial / 30-day trial / JetBrains Air), we **open this exact `ggval/` workspace in WebStorm and/or PyCharm (and JetBrains Air / Junie)** to inspect, run, test, refactor, manage Git, and verify the build.
  3. We commit our `.idea/` (and `.air/` / `.junie/` if used) configuration folders (excluding local secrets/caches) as supporting evidence, take screenshots of JetBrains in action, and write an honest, clear `AI_WORKFLOW.md` for both the **Tooling Explanation** and the **$1,000 Best AI-Powered Workflow Story** bonus prize.

### B. Official GRID Data License & Zero-Local-Storage Architecture (CRITICAL)
* **Source Data Repo:** `https://github.com/cloud9esports/stl-hackathon-2026-grid-starter` (~1.4 GB total; 857 VALORANT series / 2,081 games; 856 `val-ability-supplements` files; `meta/*.csv`).
* **DO NOT UPLOAD RAW DATA TO HUGGING FACE DATASETS (DISQUALIFICATION RISK):**
  * Cloud9's `LICENSE.md` Section 3(a) explicitly forbids uploading, mirroring, or re-hosting the raw GRID `.zst`, `.jsonl`, or `meta/*.csv` files on any *"dataset hub, file-sharing service, package registry or website"*.
  * **Never** upload Cloud9's raw dataset to Hugging Face Datasets or commit it to GitHub.
* **HOW WE ACHIEVE ZERO LOCAL STORAGE + LIVE REMOTE HOSTING (100% LICENSE-COMPLIANT):**
  1. **On-Demand Remote Streaming (Zero Local Disk Footprint):** Instead of downloading 1.4 GB (or decompressing 160 GB) onto your PC, our Python service (`etl/` / FastAPI backend—which **can** be hosted on a **Hugging Face Space** as compute!) fetches `meta/*.csv` and *only* the user-selected match `.jsonl.zst` files **in-memory over HTTPS directly from Cloud9's official GitHub repo** (`https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/...`) using `zstandard` streaming, discarding raw bytes immediately after extracting tactical stats. (We also optionally support `STL_DATA_DIR` if someone runs offline.)
  2. **Sanitized Aggregate JSONs for Instant UI Filtering:** Per Cloud9's `README.md` (*"Your code, charts, screenshots and aggregate results are fine to commit"*), we pre-compute compact, aggregate-only JSON summaries (heatmap bins, round counts, Operator timing percentages—zero raw event logs) so users can filter instantaneously across **Year (2025 / 2026), Tournament, Team, Individual Match, Map, Player, Agent, Side, Weapon, and Time Window** with zero lag.
  3. **Strict `.gitignore` Guard:** Still block `stl-hackathon-2026-grid-starter/`, `*.zst`, `*.jsonl`, `*.parquet`, `*.sqlite`, `*.duckdb`, and raw `meta/*.csv` in `.gitignore`, and check `git ls-files` before every push.
  4. **AI Privacy Rule:** Ensure any LLM/agent tools used on the GRID data have training/data retention opted out per `AGENTS.md`.

### C. Riot Games Legal & Theme Compliance
* **Aesthetic:** Official VALORANT tactical HUD theme—clean, sharp, military-sci-fi esports telemetry UI.
* **IP Guardrails:** Follow [Riot Games General Developer Policies](https://developer.riotgames.com/policies/general):
  * No betting/gambling, no crypto/blockchain, no MMR/ELO ladder alternatives.
  * Render clean original/vector top-down tactical map schematics and icons rather than ripping proprietary game binaries.
  * Display the required Riot disclaimer prominently in the app footer and `README.md`:
    > *ggval isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, VALORANT, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.*

---

## 3. Technical Architecture & Data Engineering Plan

### Overview: Hybrid Offline ETL + Zero-Lag Static/SPA Web App
Judges need a **fast, publicly hosted working URL** they can click and test immediately without downloading 1.4 GB of `.zst` files or running a heavy backend server.
Therefore, `ggval` uses a clean two-layer architecture:

1. **Layer 1 — Python GRID Telemetry Streamer & Stateless HF Space API (`etl/` + `api/`):**
   * **Tech:** Python 3.12+ (`zstandard` + `httpx` streaming), FastAPI (deployed on a **Hugging Face Space** via Docker alongside `web/`, or as the dedicated API Space—**100% Zero Local Download**!), `pytest`.
   * **Zero-Local-Download Data Strategy:**
     * Never download or clone the 1.4 GB repo onto the user's PC, and **never** upload raw GRID files to Hugging Face Datasets.
     * The Hugging Face Space backend fetches `meta/*.csv`, `val/series.csv`, and *only* the user-selected match `.jsonl.zst` + `val-ability-supplements/{seriesId}.jsonl.zst` **on-demand in RAM over HTTPS** directly from `https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/...`, caches only parsed/computed round timelines briefly in memory, and discards raw bytes.
     * Note on telemetry fidelity: GRID provides event-driven state snapshots (`includesFullState` + `seriesStateDelta` for `currentHealth`, `inventory`/guns/armor, `alive`, `abilities`, `position`) plus 5 Hz movement samples in `val-ability-supplements` (1 Hz in VCT Americas 2025). The Round Replay reconstructs per-second player states cleanly via forward-fill state merging + position interpolation between recorded samples!
   * **Key Engineering Rules (from `AGENTS.md` & `val-ability-supplements/README.md`):**
     * Stream `.zst` line-by-line (never decompress 160 GB to disk).
     * Index via `meta/*.csv` first; filter `session_valid == true` (skip 58 invalid series) and handle multi-session series (`2855006`, `2890336`) and rolled-back games (`series-!started-game`).
     * Reconstruct round timelines from `includesFullState` snapshots + partial deltas, computing **round elapsed time** (`0–20s`, `20–40s`, `40–70s`, `70s+` / post-plant) from `round-ended-freezetime`.
     * Join `val-ability-supplements` on `grid_event_id == events[].id` (`in_grid == true`), preferring `interpolated.position` & `interpolated.view` over GRID's lagging 2D coordinates.
     * Handle `quality` flags (`ok`, `gap_exceeded` → use closer frame, `missing_after`/`missing_before`) and flag 1 Hz low-rate series (`VCT Americas 2025`, `frame_after.offset_ms - frame_before.offset_ms ≈ 1000`) with lower spatial confidence weight.
     * **Ability Placement Inference:** Since GRID gives cast origin `(x, y, z)` + aim vector `view`, classify abilities into `Placeable Sentinel`, `Recon`, `Smoke`, `Stall/Molly`, `Flash/Other`, and compute both **Cast Position** and **Projected Setup / Landing Zone** (along `view` ray bounded by map geometry/range) so coaches see *where the setup covers* as well as where it was cast.
     * **Operator / Sniper Profiler:** Track `Operator`, `Odin`, `Outlaw` economy events (`player-purchased-item`, `player-pickedUp-item`, `player-dropped-item`, kills, survivability) + player positional snapshots at `0–20s`, `20–40s`, `40s+` to classify **Aggressive Forward Peek** vs. **Passive Anchor**.
     * **Deterministic Anti-Strat & Self-Scout Engine:** Rule-based statistical insights with exact sample-size citations (plus optional Gemini API enhancement for natural-language coach summaries if configured, with full deterministic fallback so live demo never breaks!).
   * **Outputs:** Compact, sanitized aggregate JSON bundles in `web/public/data/` (supporting instant multi-filter queries by Year, Tournament, Team, Match, Map, Player, Agent, Side, Weapon, and Time Window; zero raw GRID logs) + live FastAPI endpoint for on-demand match inspection & AI Analyst Q&A.

2. **Layer 2 — Interactive VALORANT Tactical Web App (`web/`):**
   * **Tech:** Next.js (App Router, TypeScript) or Vite + React + TypeScript, Tailwind CSS, HTML5 Canvas / SVG tactical map renderer, Playwright E2E verification.
   * **Deployable:** Static export / Vercel / GitHub Pages (with optional Hugging Face Space FastAPI backend for on-demand match streaming + AI Q&A agent).

3. **Layer 3 — Post-Core Add-On: "Ask GGVAL" Tactical Analyst Q&A Agent (`agent/`):**
   * **Built AFTER the core visual dashboard works end-to-end.**
   * **Purpose:** Lets coaches ask natural-language stat/scouting questions directly (e.g., *"How often did Team X run Cypher on Ascent in 2026, and where did they trap?"* or *"Compare Cloud9's Operator usage in 2025 vs 2026 on Haven"*).
   * **Architecture:** Tool-calling agent (using Gemini / OpenAI / HF inference) that **only** executes deterministic Python/JSON queries against our aggregated stats & match index—returning exact numbers, sample sizes, and clickable map deep-links (so it never hallucinates and never violates the judges' "not just a chatbot" rule, because it sits *around* the visual war room).

---

## 4. Official VALORANT Visual & UX Design Spec

* **Theme Identity:** VALORANT Tactical Protocol HUD ("VCT / Premier Coach War Room").
* **Color Palette:**
  * Primary Canvas: `#0F1923` (VALORANT Obsidian Navy)
  * Elevated Panel: `#16222F` / `#1B2938` with crisp `1px solid rgba(236, 232, 225, 0.12)`
  * Primary Accent (Opponent Threat / Operator / Hot Zone): `#FF4655` (VALORANT Crimson)
  * Secondary Accent (Cloud9 / Counter-Strat / Safe Line): `#00AEEF` (Cloud9 Sky Cyan)
  * Neutral Text: `#ECE8E1` (Off-White) & `#8B97A4` (Muted Tactical Slate)
  * Positive / Win Delta: `#14B8A6` (Teal) | Caution / Low Sample: `#F59E0B` (Amber)
* **Typography & Shape:**
  * Display Headers: Bold condensed uppercase (`Rajdhani` / `Oswald` / `Chakra Petch`)
  * Body: `Inter` | Telemetry Numbers / Round Clocks / Coordinates: `JetBrains Mono` (`tabular-nums`)
  * Tactical HUD framing: subtle chamfered (`clip-path`) corners, thin corner bracket reticles, zero cluttered neon bloat.
* **Core Views:**
  1. **Match Prep Overview (Command Bar + KPI Strip):** Multi-filter bar supporting **Year (`2025` / `2026`), Tournament / Stage, Team (Opponent or Cloud9 Self-Scout), Specific Match / Series, Map, Player, Agent, Side (Attack/Defense), Weapon, and Time Window**. Shows Matches Analyzed, Rounds Sampled, Op Buy Rate, Top Sentinel Anchor Zone, and Confidence Meter.
  2. **Interactive 2D Map Radar & Visual Lineup Cues (Inspired by `lineupsvalorant.com`):**
     * Visual **Agent Icon Strip + Ability Icon Filter Bar** (clean, clickable, zero clutter).
     * High-contrast top-down VALORANT map schematic (Ascent, Bind, Haven, Lotus, Sunset, Icebox, Abyss, Split, Pearl, Fracture, Corrode — matching `meta/games.csv`) with **Start-Zone / End-Zone click markers** (click any map area to see setups thrown *from* or *toward* that spot!).
     * **Visual Cue Overlay:** Shows **Stand Position → Aim Vector / Projected Landing Zone** arrows using `interpolated.position` + `interpolated.view`, color-coded by Sentinel Placeable / Recon / Smoke / Stall.
     * **Operator Setup & Sightline Vectors** with `0–20s`, `20–40s`, `40s+` time-bucket scrubber.
     * **Click-to-Inspect Pin:** Click any hotspot to see exact evidence (`"18/24 defense rounds · Player X (Cypher) · VCT Americas"`).
  3. **2D Round Replay Theatre ("Every-Second Tactical Minimap"):**
     * Pick any **Match → Map → Round** (streamed on-demand in RAM from Cloud9's GitHub via HF Space—no local download!).
     * **Play / Pause / 1-Second Timeline Scrubber (`0s → 100s+`)** showing all 10 players moving on the 2D map, live spike plant/defuse timers, ability casts, and kill feed markers.
     * **Click Any Player at Any Second** (plus live 5v5 side Roster HUD) to inspect exact state at that timestamp: **HP, Shield/Armor, Equipped Gun/Inventory, Credits, Abilities Remaining, and K/D/A**.
  4. **Operator & Economy Profiler Tab:** Player-by-player sniper ownership matrix, first-contact timing, aggressive vs. passive angle split, and economy trigger thresholds.
  5. **Anti-Strat & Self-Scout Playbook Tab:** Actionable counter-strats tied to exact map zones + **Export Coach Brief (Print/PDF)**.
  6. **Post-Core Add-Ons (Phase 4 — Built ONLY AFTER Main Product is Done):**
     * **"Ask GGVAL" Tactical Copilot Drawer:** Optional collapsible Q&A agent panel around the main product where coaches can ask direct stat/scouting questions and get cited answers + map jumps.
     * **Coach Lineups Playbook Vault:** A dedicated Lineups section (using the same `lineupsvalorant.com`-style map UI) where Cloud9 coaches and players can save, tag, and share their own custom anti-strat / counter-lineups (stand spot → land spot, agent, ability, notes/reference clip) alongside the pro match data.

---

## 5. Required Antigravity Skills to Use During Build

When executing each phase in Antigravity, load and follow the relevant installed skills in `C:\Users\athar\.agents\skills\` and `C:\Users\athar\.gemini\antigravity\skills\`:

* **GSD Workflow:** `gsd-plan-phase`, `gsd-execute-phase`, `gsd-ui-phase`, `gsd-ui-review`, `gsd-verify-work`, `gsd-ship`
* **Python ETL & Data:** `python-pro`, `python-performance-optimization`, `pytest-skill`
* **Frontend & VALORANT UI:** `frontend-design`, `frontend-ui-dark-ts`, `tailwind-design-system`, `react-patterns`, `react-best-practices`, `nextjs-best-practices`, `ui-visual-validator`
* **Verification & Browser QA:** `webapp-testing`, `browser-testing-with-devtools`, `e2e-testing-patterns`

---

## 6. Phased Execution Roadmap (GSD Summary)

See `.planning/ROADMAP.md` for full milestone & task breakdown:
* **Phase 1 — Remote Streamer Setup & Data Discovery:** Lock down `.gitignore` + MIT `LICENSE`, inspect `meta/*.csv` & sample `.jsonl.zst` feeds **by streaming in RAM directly from Cloud9's GitHub raw URLs** (zero 1.4 GB local storage!), verify map coordinate bounds (`map.bounds`), and catalog all 2025–2026 tournaments, teams, and Cloud9/GC series.
* **Phase 2 — Python Streaming Telemetry & Multi-Filter ETL Engine (Deployable to Hugging Face Space):** Build `etl/` to stream `.jsonl.zst` + `val-ability-supplements` in memory, compute per-year/tournament/team/match/map/agent/weapon/time-bucket stats, Anti-Strats, and Cloud9 Self-Scouting, with `pytest` unit tests.
* **Phase 3 — VALORANT HUD Frontend & Round Replay Theatre:** Build `ggval` web UI with official VALORANT tactical dark aesthetic, full multi-dimensional filtering (Year, Match, Team, Map, Player, Agent, Side, Time Window), `lineupsvalorant.com`-style Agent/Ability icon strip + Start/End map cue pins, 2D Round Replay Theatre (click any player at any second for HP, shield, gun, credits, abilities), Evidence Drawer, Self-Scout mode, and Coach Brief PDF/print export.
* **Phase 4 — Post-Core Add-Ons ("Ask GGVAL" Copilot + Coach Lineups Vault) & JetBrains Integration:** Only after Phase 3's main product is complete: (1) wrap an evidence-grounded Q&A stats chatbot around it, and (2) add the **Coach Lineups Playbook Vault** where coaches/players can save & pin their own custom counter-lineups on the map. Open `ggval/` in JetBrains WebStorm/PyCharm (and JetBrains Air/Junie), run tests, commit `.idea/`, and author `AI_WORKFLOW.md` + Methodology Write-up.
* **Phase 5 — E2E Verification, Live Deployment & Devpost Submission:** Playwright E2E + browser visual audit, deploy frontend + optional HF Space backend to public URLs, record <3-min YouTube demo video, run `git ls-files` safety audit, submit on Devpost before **Jan 12, 2027**.
