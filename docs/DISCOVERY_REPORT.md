# GGVAL Phase 1 — GRID Data Discovery Report

- **Streamer Mode:** `remote` (in-memory HTTPS, zero local dataset storage)
- **VALORANT Series:** `857` (`856` with ability supplements)
- **VALORANT Game Rows:** `2081` (`1983` valid, `98` invalid/rolled-back)
- **Multi-Session Series IDs:** `2855006, 2890336`
- **Teams / Players / Agents / Tournaments:** `160` teams · `820` players · `29` agents · `63` tournament stages
- **Seasons Covered:** `{'2025': 548, '2026': 309}`

## Cloud9 & Cloud9 GC Coverage

Found **28** VALORANT series featuring Cloud9 / Cloud9 GC:

| Series ID | Date (UTC) | Event | Stage | Matchup |
|---|---|---|---|---|
| `2748746` | 2025-01-18 | VCT Americas - Kickoff 2025 | Knockouts | NRG vs Cloud9 |
| `2748750` | 2025-01-20 | VCT Americas - Kickoff 2025 | Knockouts | Cloud9 vs G2 Esports |
| `2748754` | 2025-01-24 | VCT Americas - Kickoff 2025 | Knockouts | Cloud9 vs MIBR |
| `2775953` | 2025-03-21 | VCT Americas - Stage 1 2025 | Regular Season | Cloud9 vs NRG |
| `2775964` | 2025-03-31 | VCT Americas - Stage 1 2025 | Regular Season | Cloud9 vs Leviatán Esports |
| `2775970` | 2025-04-07 | VCT Americas - Stage 1 2025 | Regular Season | Cloud9 vs MIBR |
| `2775973` | 2025-04-12 | VCT Americas - Stage 1 2025 | Regular Season | FURIA vs Cloud9 |
| `2775977` | 2025-04-18 | VCT Americas - Stage 1 2025 | Regular Season | G2 Esports vs Cloud9 |
| `2775984` | 2025-04-25 | VCT Americas - Stage 1 2025 | Playoffs | Sentinels vs Cloud9 |
| `2775986` | 2025-04-26 | VCT Americas - Stage 1 2025 | Playoffs | Cloud9 vs Evil Geniuses (1) |
| `2819676` | 2025-07-18 | VCT Americas - Stage 2 2025 | Regular Season | Cloud9 vs FURIA |
| `2819686` | 2025-07-27 | VCT Americas - Stage 2 2025 | Regular Season | Cloud9 vs Evil Geniuses (1) |
| `2819690` | 2025-08-02 | VCT Americas - Stage 2 2025 | Regular Season | Sentinels vs Cloud9 |
| `2819694` | 2025-08-08 | VCT Americas - Stage 2 2025 | Regular Season | Cloud9 vs 2GAME eSports |
| `2819704` | 2025-08-17 | VCT Americas - Stage 2 2025 | Regular Season | G2 Esports vs Cloud9 |
| `2843060` | 2025-08-21 | VCT Americas - Stage 2 2025 | Playoffs | Leviatán Esports vs Cloud9 |
| `2843062` | 2025-08-22 | VCT Americas - Stage 2 2025 | Playoffs | Cloud9 vs Sentinels |
| `2843066` | 2025-08-25 | VCT Americas - Stage 2 2025 | Playoffs | Cloud9 vs 100 Thieves |
| `2843069` | 2025-08-30 | VCT Americas - Stage 2 2025 | Playoffs | Cloud9 vs NRG |
| `2972877` | 2026-07-13 | Game Changers NA - Split 2 2026 | Swiss | Cloud9 GC vs ROSO GC |
| `2972883` | 2026-07-20 | Game Changers NA - Split 2 2026 | Swiss | Cloud9 GC vs FlyQuest Red |
| `2972893` | 2026-07-27 | Game Changers NA - Split 2 2026 | Swiss | Cloud9 GC vs The Spiders |
| `2972904` | 2026-08-03 | Game Changers NA - Split 2 2026 | Swiss | Cloud9 GC vs :3 |
| `2972913` | 2026-08-10 | Game Changers NA - Split 2 2026 | Swiss | Revitalize GC vs Cloud9 GC |
| `2972924` | 2026-08-12 | Game Changers NA - Split 2 2026 | Swiss | Los Chudeles vs Cloud9 GC |
| `2972926` | 2026-08-17 | Game Changers NA - Split 2 2026 | Swiss | SEN Otters vs Cloud9 GC |
| `2972931` | 2026-09-01 | Game Changers NA - Split 2 2026 | Playoffs | Cloud9 GC vs SwimTrek Blue |
| `2972936` | 2026-09-02 | Game Changers NA - Split 2 2026 | Playoffs | HIMMERS vs Cloud9 GC |

## Maps & Sample Counts (Valid Games)

- **haven**: 396 games
- **lotus**: 330 games
- **split**: 221 games
- **ascent**: 184 games
- **pearl**: 174 games
- **sunset**: 138 games
- **bind**: 127 games
- **icebox**: 115 games
- **fracture**: 92 games
- **corrode**: 78 games
- **breeze**: 73 games
- **abyss**: 52 games
- **summit**: 3 games

## Agents in Dataset

`astra`, `breach`, `brimstone`, `chamber`, `clove`, `cypher`, `deadlock`, `fade`, `gekko`, `harbor`, `iso`, `jett`, `kay/o`, `killjoy`, `miks`, `neon`, `omen`, `phoenix`, `raze`, `reyna`, `sage`, `skye`, `sova`, `tejo`, `veto`, `viper`, `vyse`, `waylay`, `yoru`

## Sample Series Stream Verification

- **Sampled Series:** `2972936` — HIMMERS vs Cloud9 GC (Game Changers NA - Split 2 2026, 2026-09-02)
- **Envelopes / Full States:** `5132` envelopes · `319` `includesFullState` snapshots
- **Final Scores:** `[{'game_id': '108220d1-e4ec-40da-a74a-dca608db47a6', 'map': 'abyss', 'scores': {'HIMMERS': 13, 'Cloud9 GC': 8}}, {'game_id': 'b5608a33-3b5d-4a35-9595-4479aba0f039', 'map': 'lotus', 'scores': {'HIMMERS': 7, 'Cloud9 GC': 13}}, {'game_id': 'ebcb3f4e-5b78-45c6-8851-0fb3406e9cdf', 'map': 'ascent', 'scores': {'HIMMERS': 13, 'Cloud9 GC': 8}}]`
- **Map Bounds Verified:** `{'abyss': {'min': {'x': -6000.0, 'y': -6800.0}, 'max': {'x': 6000.0, 'y': 5800.0}}, 'lotus': {'min': {'x': 300.0, 'y': -5500.0}, 'max': {'x': 11000.0, 'y': 6550.0}}, 'ascent': {'min': {'x': -4850.0, 'y': -11100.0}, 'max': {'x': 7550.0, 'y': 2200.0}}}`
- **Player State Keys:** `['abilities', 'alive', 'character', 'currentArmor', 'currentHealth', 'damageDealt', 'damageDealtSources', 'damageDealtTargets', 'damageTaken', 'deaths', 'firstKill', 'headshots', 'id', 'inventory', 'killAssistsGiven', 'killAssistsReceived', 'killAssistsReceivedFromPlayer', 'kills', 'loadoutValue', 'maxHealth', 'money', 'multikills', 'name', 'netWorth', 'objectives', 'participationStatus', 'position', 'roles', 'selfdamageDealt', 'selfdamageTaken', 'selfkills', 'statePath', 'statusEffects', 'structuresCaptured', 'structuresDestroyed', 'teamHeadshots', 'teamdamageDealt', 'teamdamageTaken', 'teamkillAssistsGiven', 'teamkillAssistsReceived', 'teamkillAssistsReceivedFromPlayer', 'teamkills', 'ultimatePoints', 'unitKills', 'weaponKills', 'weaponTeamkills']`
- **Inventory Keys:** `['items']`
- **Ability Keys:** `['charges', 'id', 'name', 'ready', 'statePath']`
- **Segment (Round) Keys:** `['draftActions', 'duration', 'finished', 'id', 'segments', 'sequenceNumber', 'started', 'startedAt', 'statePath', 'teams', 'type']`
- **Ability Supplement Join:** `1976/1976` `in_grid` casts matched (`2151` total casts; quality={'ok': 2141, 'gap_exceeded': 10})

### Top Event Types in Sample

- `player-damaged-player`: 1978
- `player-used-ability`: 1976
- `player-killed-player`: 454
- `game-set-gameClock`: 184
- `player-pickedUp-item`: 122
- `game-started-round`: 62
- `round-started-freezetime`: 62
- `round-ended-freezetime`: 62
- `team-won-round`: 62
- `game-ended-round`: 62
- `player-dropped-item`: 54
- `player-completed-plantBomb`: 42
- `player-completed-beginDefuseBomb`: 42
- `player-completed-stopDefuseBomb`: 42
- `player-completed-captureUltimateOrb`: 29
- `player-completed-reachDefuseBombCheckpoint`: 22
- `player-completed-defuseBomb`: 20
- `freezetime-started-timeout`: 9
- `freezetime-ended-timeout`: 9
- `player-teamdamaged-player`: 8
- `player-selfrevived-player`: 6
- `player-selfdamaged-player`: 6
- `player-completed-explodeBomb`: 5
- `player-selfkilled-player`: 5
- `player-revived-player`: 4
