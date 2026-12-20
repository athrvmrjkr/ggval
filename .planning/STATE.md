# GGVAL — Project State

## Current Position
- **Milestone:** M1 — Project Initialization & Planning
- **Current Phase:** Phase 0 Complete (Brief & GSD `.planning/` initialized) → Ready for `/gsd-plan-phase 1`
- **Created:** 2026-12-20

## Active Context & Decisions
- **Project Name:** `ggval` (checked for Devpost/GitHub esports tool clashes: none found; minor unrelated `@GGVal99` YouTube clip channel and `PaesslerAG/gval` Go library exist).
- **Hackathon:** Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 (Category 1: VALORANT + Bonus AI Workflow). Deadline: Jan 12, 2027, 11:00 AM PT.
- **Wave 2 Queued:** Twilio Voice AI Hackathon (Jan 25, 2027) — user registered; confirm $25 promo code requested before Dec 23 holiday freeze.
- **JetBrains Constraint:** User does not currently have a JetBrains IDE installed; plan accounts for installing free/trial WebStorm/PyCharm or JetBrains Air once registration codes arrive (up to 5 business days) and committing `.idea/` evidence.
- **Architecture Locked:** Zero-local-disk HTTPS streamer (reads in memory from Cloud9's official GitHub repo; stateless FastAPI + Next.js deployable on **Hugging Face Spaces** — **never** uploading raw GRID data to HF Datasets per LICENSE Section 3(a)) + sanitized aggregate JSONs supporting full multi-dimensional filters (Year, Tournament, Team, Match, Map, Player, Agent, Side, Weapon, Time Window) + `lineupsvalorant.com`-inspired visual map cues & Agent/Ability filter strip + **2D Round Replay Theatre** (second-by-second HP, shield, gun, credits, abilities) + Phase 4 post-core add-ons (**"Ask GGVAL"** Q&A copilot + **Coach Lineups Playbook Vault**).

## Immediate Next Action
Open Antigravity in `c:\Users\athar\origin\comps\ggval\` and run `/gsd-plan-phase 1` (or tell the agent to begin Phase 1: building the in-memory HTTPS streamer against Cloud9's GitHub raw URLs and inspecting `meta/*.csv`).
