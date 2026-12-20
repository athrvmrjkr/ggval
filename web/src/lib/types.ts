export type AbilityCategory =
  | "placeable_sentinel"
  | "recon"
  | "smoke"
  | "stall"
  | "flash";

export interface GameMeta {
  gameId: string;
  seriesId: string;
  map: string;
  year: string;
  event: string;
  stage: string;
  matchup: string;
  patch: string;
}

export interface RoundDenominator {
  seriesId: string;
  gameId: string;
  map: string;
  year: string;
  event: string;
  teamId: string;
  teamName: string;
  side: "attacker" | "defender" | string;
  rounds: number;
}

export interface CompactUtilityCluster {
  gi: number;
  t: string;
  s: string;
  p: string;
  a: string;
  ab: string;
  abn: string;
  cat: AbilityCategory;
  shp?: "circle" | "corridor" | "cone" | "point" | string;
  rad?: number;
  ult?: boolean;
  tb: "0-20s" | "20-40s" | "40-70s" | "70s+" | string;
  c: string;
  cx: number;
  cy: number;
  px: number;
  py: number;
  h: number;
  lr: boolean;
  rc: number;
}

export interface WeaponWindowPos {
  nx: number;
  ny: number;
  callout: string;
  posture: string;
}

export interface WeaponRecord {
  seriesId: string;
  gameId: string;
  map: string;
  year: string;
  event: string;
  stage: string;
  matchup: string;
  patch: string;
  roundNumber: number;
  teamId: string;
  teamName: string;
  side: string;
  playerId: string;
  playerName: string;
  agent: string;
  weapon: "operator" | "odin" | "outlaw" | string;
  acquisition: "start" | "pickup" | string;
  teamEconomyTotal: number;
  wonRound: boolean;
  kills: number;
  earlyPosture: string;
  earlyCallout: string;
  windows: Record<string, WeaponWindowPos>;
}

export interface WeaponMastery {
  seriesId: string;
  gameId: string;
  map: string;
  year: string;
  event: string;
  teamName: string;
  playerName: string;
  agent: string;
  weapon: string;
  kills: number;
  damage: number;
  hits: number;
  headshots: number;
}

export interface TeamStat {
  seriesId: string;
  gameId: string;
  map: string;
  year: string;
  event: string;
  matchup: string;
  teamId: string;
  teamName: string;
  roundsPlayed: number;
  roundsWon: number;
  attackRounds: number;
  attackWins: number;
  defenseRounds: number;
  defenseWins: number;
  postPlantAttackRounds: number;
  postPlantAttackWins: number;
  postPlantDefenseRounds: number;
  postPlantDefenseWins: number;
  firstBloods: number;
}

export interface PlayerStat {
  seriesId: string;
  gameId: string;
  map: string;
  year: string;
  event: string;
  matchup: string;
  teamId: string;
  teamName: string;
  playerId: string;
  playerName: string;
  agent: string;
  roundsPlayed: number;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  damageDealt: number;
  firstKills: number;
  firstDeaths: number;
  opKills: number;
}

export interface AntiStratInsight {
  id: string;
  type: "anti_strat" | "self_scout_alert";
  category: string;
  teamName: string;
  map: string;
  side: string;
  agent: string;
  abilityName: string;
  callout: string;
  nx: number;
  ny: number;
  title: string;
  claim: string;
  evidence: string;
  sampleHits: number;
  sampleTotal: number;
  pct: number;
  confidence: "high" | "medium" | "low";
  counterPlay: string;
}

export interface ScoutingSummary {
  meta: {
    scope: string;
    processedSeriesCount: number;
    processedSeriesIds: string[];
    utilityClusterCount: number;
    weaponRecordCount: number;
    antiStratCount: number;
    teamStatCount?: number;
    playerStatCount?: number;
    weaponMasteryCount?: number;
  };
  gamesMeta: GameMeta[];
  roundDenominators: RoundDenominator[];
  weaponRecords: WeaponRecord[];
  teamStats?: TeamStat[];
  playerStats?: PlayerStat[];
  weaponMastery?: WeaponMastery[];
  teamRosters?: Record<string, { name: string; agent: string }[]>;
  antiStrats: AntiStratInsight[];
}

export interface CatalogGame {
  gameId: string;
  gameNumber: number;
  map: string;
  patch: string;
  team1Name: string;
  team1Score: number;
  team2Name: string;
  team2Score: number;
}

export interface CatalogMatch {
  seriesId: string;
  year: string;
  scheduledStart: string;
  event: string;
  stage: string;
  teams: string;
  deepIndexed: boolean;
  games: CatalogGame[];
}

export interface MatchCatalog {
  seriesCount: number;
  matches: CatalogMatch[];
}

export interface ReplayPlayerState {
  playerId: string;
  name: string;
  teamId: string;
  teamName: string;
  side: "attacker" | "defender" | string;
  agent: string;
  alive: boolean;
  hp: number;
  armor: number;
  money: number;
  loadoutValue: number;
  equippedWeapon: string;
  weapons: string[];
  abilities: { id: string; charges: number; ready: boolean }[];
  nx: number;
  ny: number;
  kills: number;
  deaths: number;
  assists: number;
}

export interface ReplayFrame {
  t: number;
  players: ReplayPlayerState[];
}

export interface AffectedPlayerInfo {
  playerId: string;
  playerName: string;
  side: string;
  reason: string;
}

export interface ReplayAbilityEvent {
  t: number;
  timeBucket: string;
  roundNumber: number;
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  side: string;
  agent: string;
  abilityId: string;
  abilityName: string;
  category: string;
  aoeShape?: string;
  aoeRadiusNorm?: number;
  durationSec?: number;
  isUltimate?: boolean;
  castNx: number;
  castNy: number;
  projNx: number;
  projNy: number;
  callout: string;
  quality: string;
  lowRate: boolean;
  affectedPlayers?: AffectedPlayerInfo[];
}

export interface ReplayDamageEvent {
  t: number;
  shooterId: string;
  shooterName: string;
  shooterSide: string;
  victimId: string;
  victimName: string;
  victimSide: string;
  source: string;
  hitbox: "head" | "body" | "legs" | string;
  damage: number;
  shooterNx: number | null;
  shooterNy: number | null;
  victimNx: number | null;
  victimNy: number | null;
}

export interface ReplayKillEvent {
  t: number;
  killerId: string;
  killerName: string;
  killerTeamId: string;
  killerSide: string;
  killerWeapon: string;
  killerNx: number | null;
  killerNy: number | null;
  victimId: string;
  victimName: string;
  victimTeamId: string;
  victimNx: number | null;
  victimNy: number | null;
}

export interface RoundReplay {
  seriesId: string;
  gameId: string;
  map: string;
  roundNumber: number;
  durationSec: number;
  winnerTeamId: string;
  winnerSide: string;
  bombPlantedSec: number | null;
  bombDefusedSec: number | null;
  bombExplodedSec: number | null;
  bombPlantPos: { nx: number; ny: number } | null;
  frames: ReplayFrame[];
  abilityEvents: ReplayAbilityEvent[];
  killEvents: ReplayKillEvent[];
  damageEvents?: ReplayDamageEvent[];
}

export interface FilterState {
  year: string;
  tournament: string;
  team: string;
  seriesId: string;
  map: string;
  player: string;
  agent: string;
  side: string;
  weapon: string;
  timeWindow: string;
  category: string;
  abilityId: string;
}
