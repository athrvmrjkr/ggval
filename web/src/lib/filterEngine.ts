import type {
  AntiStratInsight,
  CatalogMatch,
  CompactUtilityCluster,
  FilterState,
  GameMeta,
  PlayerStat,
  RoundDenominator,
  TeamStat,
  WeaponMastery,
  WeaponRecord,
} from "./types";

// Open defaults: never force Cloud9 / Defense / Sentinel upfront — let the coach choose!
export const DEFAULT_FILTERS: FilterState = {
  year: "all",
  tournament: "all",
  team: "all",
  seriesId: "all",
  map: "all",
  player: "all",
  agent: "all",
  side: "all",
  weapon: "all",
  timeWindow: "all",
  category: "all",
  abilityId: "all",
};

export function filterUtilityClusters(
  clusters: CompactUtilityCluster[],
  gamesMeta: GameMeta[],
  f: FilterState
): CompactUtilityCluster[] {
  return clusters.filter((c) => {
    const gm = gamesMeta[c.gi];
    if (!gm) return false;
    if (f.year !== "all" && gm.year !== f.year) return false;
    if (f.tournament !== "all" && gm.event !== f.tournament) return false;
    if (f.seriesId !== "all" && gm.seriesId !== f.seriesId) return false;
    if (f.map !== "all" && gm.map !== f.map) return false;
    if (f.team !== "all" && c.t !== f.team) return false;
    if (f.side !== "all" && c.s !== f.side) return false;
    if (f.player !== "all" && c.p !== f.player) return false;
    if (f.agent !== "all" && c.a !== f.agent) return false;
    if (f.category !== "all" && c.cat !== f.category) return false;
    if (f.abilityId !== "all" && c.ab !== f.abilityId) return false;
    if (f.timeWindow !== "all" && c.tb !== f.timeWindow) return false;
    return true;
  });
}

export function filterWeaponRecords(
  records: WeaponRecord[],
  f: FilterState
): WeaponRecord[] {
  return records.filter((r) => {
    if (f.year !== "all" && r.year !== f.year) return false;
    if (f.tournament !== "all" && r.event !== f.tournament) return false;
    if (f.seriesId !== "all" && r.seriesId !== f.seriesId) return false;
    if (f.map !== "all" && r.map !== f.map) return false;
    if (f.team !== "all" && r.teamName !== f.team) return false;
    if (f.side !== "all" && r.side !== f.side) return false;
    if (f.player !== "all" && r.playerName !== f.player) return false;
    if (f.agent !== "all" && r.agent !== f.agent) return false;
    if (f.weapon !== "all" && r.weapon !== f.weapon) return false;
    if (f.timeWindow !== "all") {
      const wKey = f.timeWindow === "40-70s" || f.timeWindow === "70s+" ? "40s+" : f.timeWindow;
      if (!r.windows[wKey]) return false;
    }
    return true;
  });
}

export function filterTeamStats(stats: TeamStat[], f: FilterState): TeamStat[] {
  return stats.filter((s) => {
    if (f.year !== "all" && s.year !== f.year) return false;
    if (f.tournament !== "all" && s.event !== f.tournament) return false;
    if (f.seriesId !== "all" && s.seriesId !== f.seriesId) return false;
    if (f.map !== "all" && s.map !== f.map) return false;
    if (f.team !== "all" && s.teamName !== f.team) return false;
    return true;
  });
}

export function filterPlayerStats(stats: PlayerStat[], f: FilterState): PlayerStat[] {
  return stats.filter((s) => {
    if (f.year !== "all" && s.year !== f.year) return false;
    if (f.tournament !== "all" && s.event !== f.tournament) return false;
    if (f.seriesId !== "all" && s.seriesId !== f.seriesId) return false;
    if (f.map !== "all" && s.map !== f.map) return false;
    if (f.team !== "all" && s.teamName !== f.team) return false;
    if (f.player !== "all" && s.playerName !== f.player) return false;
    if (f.agent !== "all" && s.agent !== f.agent) return false;
    return true;
  });
}

export function filterWeaponMastery(items: WeaponMastery[], f: FilterState): WeaponMastery[] {
  return items.filter((m) => {
    if (f.year !== "all" && m.year !== f.year) return false;
    if (f.tournament !== "all" && m.event !== f.tournament) return false;
    if (f.seriesId !== "all" && m.seriesId !== f.seriesId) return false;
    if (f.map !== "all" && m.map !== f.map) return false;
    if (f.team !== "all" && m.teamName !== f.team) return false;
    if (f.player !== "all" && m.playerName !== f.player) return false;
    if (f.agent !== "all" && m.agent !== f.agent) return false;
    return true;
  });
}

export function countSampledRounds(
  denoms: RoundDenominator[],
  f: FilterState
): { rounds: number; seriesCount: number; gameCount: number } {
  let rounds = 0;
  const sids = new Set<string>();
  const gids = new Set<string>();
  for (const d of denoms) {
    if (f.year !== "all" && d.year !== f.year) continue;
    if (f.tournament !== "all" && d.event !== f.tournament) continue;
    if (f.seriesId !== "all" && d.seriesId !== f.seriesId) continue;
    if (f.map !== "all" && d.map !== f.map) continue;
    if (f.team !== "all" && d.teamName !== f.team) continue;
    if (f.side !== "all" && d.side !== f.side) continue;
    rounds += d.rounds;
    sids.add(d.seriesId);
    gids.add(d.gameId);
  }
  return { rounds, seriesCount: sids.size, gameCount: gids.size };
}

export function filterAntiStrats(
  items: AntiStratInsight[],
  f: FilterState
): AntiStratInsight[] {
  return items.filter((item) => {
    if (f.team !== "all" && item.teamName !== f.team) return false;
    if (f.map !== "all" && item.map !== f.map) return false;
    if (f.side !== "all" && item.side !== f.side) return false;
    if (f.agent !== "all" && item.agent !== f.agent) return false;
    return true;
  });
}

export function filterCatalogMatches(
  matches: CatalogMatch[],
  f: FilterState
): CatalogMatch[] {
  return matches.filter((m) => {
    if (f.year !== "all" && m.year !== f.year) return false;
    if (f.tournament !== "all" && m.event !== f.tournament) return false;
    if (f.team !== "all" && !m.teams.toLowerCase().includes(f.team.toLowerCase())) return false;
    if (f.map !== "all" && !m.games.some((g) => g.map === f.map)) return false;
    return true;
  });
}
