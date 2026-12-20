# GGVAL — Execution Roadmap

**Target Completion:** Before January 12, 2027 (11:00 AM PT) — leaving buffer for video recording & Devpost polish.

## Phase 1: Remote Streamer Setup, Repo Hygiene & GRID Data Discovery
- **Goal:** Lock down `.gitignore` + MIT `LICENSE`, stream `meta/*.csv` & sample `.jsonl.zst` feeds **in RAM directly from Cloud9's GitHub raw URLs** (zero local 1.4 GB storage), verify map coordinate bounds (`map.bounds`), and catalog all 2025–2026 tournaments, teams, and Cloud9/GC series.
- **Skills:** `gsd-plan-phase`, `python-pro`
- **Done When:** Python remote streamer reads `meta/games.csv` and `val/series.csv` over HTTPS in memory, lists all maps/years/teams & Cloud9 matches, and `git ls-files` confirms zero data leakage.

## Phase 2: Streaming Python Telemetry ETL & Hugging Face Space Compute API
- **Goal:** Build `etl/` + FastAPI compute service (deployable to a **Hugging Face Space** via Docker—zero local downloads, no raw dataset uploaded) to stream `.jsonl.zst` + `val-ability-supplements` in memory, reconstruct second-by-second round timelines (HP, armor/shield, weapon/inventory, credits, positions), and output sanitized multi-filter aggregates, with `pytest` unit tests.
- **Skills:** `python-pro`, `python-fastapi-development`, `python-performance-optimization`, `pytest-skill`
- **Done When:** Streaming API serves per-round second-by-second replay frames in RAM from Cloud9's GitHub raw URLs, all `pytest` unit tests pass, and aggregate JSONs load in <100ms.

## Phase 3: VALORANT Tactical HUD Frontend & Round Replay Theatre (`web/`)
- **Goal:** Build the official-VALORANT-themed web app with full filtering (**Year, Tournament, Team, Match, Map, Player, Agent, Side, Weapon, Time Window**), `lineupsvalorant.com`-style **Agent/Ability icon strip + Start/End map cue pins**, **2D Round Replay Theatre** (click any player at any second for HP, shield, gun, credits, abilities), Evidence Drawer, Cloud9 Self-Scout mode, and Coach Brief PDF/print export.
- **Skills:** `gsd-ui-phase`, `frontend-design`, `frontend-ui-dark-ts`, `tailwind-design-system`, `react-patterns`, `nextjs-best-practices`
- **Done When:** All core views work end-to-end with real aggregated GRID data, responsive layout, Riot disclaimer footer, and zero console errors.

## Phase 4: Post-Core Add-Ons ("Ask GGVAL" Copilot + Coach Lineups Vault) & JetBrains Verification
- **Goal:** **Only after Phase 3's main scouting & replay product is complete:** (1) wrap an evidence-grounded **"Ask GGVAL"** stats chatbot around it, and (2) add the **Coach Lineups Playbook Vault** where coaches/players can pin and save their own custom lineups on the map. Then open `ggval/` in JetBrains WebStorm/PyCharm/Air, run tests and inspections, commit `.idea/` evidence, run Playwright E2E checks, and write `README.md`, Methodology Write-up, and `AI_WORKFLOW.md`.
- **Skills:** `gsd-ui-review`, `gsd-verify-work`, `webapp-testing`, `browser-testing-with-devtools`, `e2e-testing-patterns`
- **Done When:** Main UI, Q&A agent, and Coach Lineups Vault pass Playwright checks across all filters, JetBrains `.idea/` & screenshots captured, and docs are submission-ready.

## Phase 5: Live Deployment, Demo Video & Devpost Submission
- **Goal:** Deploy `web/` to a public URL (Vercel / GitHub Pages), record & upload a crisp <3-minute YouTube demo showing real tactical insights for Cloud9, verify `git ls-files` clean, and submit on Devpost.
- **Skills:** `gsd-ship`
- **Done When:** Live URL, public GitHub repo, YouTube video, Methodology, Tooling explanation, and Bonus AI Workflow link are all submitted on Devpost ahead of Jan 12, 2027.
