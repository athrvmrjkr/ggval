"use client";

import React from "react";
import { BarChart3, Crosshair, PlaySquare, Radar, Swords, UserCheck } from "lucide-react";
import { AntiStratPlaybookView } from "@/components/AntiStratPlaybookView";
import { FilterCommandBar } from "@/components/FilterCommandBar";
import { OperatorProfilerView } from "@/components/OperatorProfilerView";
import { PlayerProfileView } from "@/components/PlayerProfileView";
import { ReplayAndFreeBoard } from "@/components/ReplayAndFreeBoard";
import { StatsView } from "@/components/StatsView";
import { UtilityRadarView } from "@/components/UtilityRadarView";
import type { MapTransformInfo } from "@/lib/assets";
import {
  countSampledRounds,
  DEFAULT_FILTERS,
  filterAntiStrats,
  filterPlayerStats,
  filterTeamStats,
  filterUtilityClusters,
  filterWeaponMastery,
  filterWeaponRecords,
} from "@/lib/filterEngine";
import type {
  CompactUtilityCluster,
  FilterState,
  MatchCatalog,
  RoundReplay,
  ScoutingSummary,
} from "@/lib/types";

type TabId = "utility" | "player" | "operator" | "stats" | "tendencies" | "replay";

export default function HomePage() {
  const [tab, setTab] = React.useState<TabId>("utility");
  const [filters, setFilters] = React.useState<FilterState>(DEFAULT_FILTERS);
  const [focusedPlayer, setFocusedPlayer] = React.useState<string>("");

  const [summary, setSummary] = React.useState<ScoutingSummary | null>(null);
  const [catalog, setCatalog] = React.useState<MatchCatalog | null>(null);
  const [clusters, setClusters] = React.useState<CompactUtilityCluster[]>([]);
  const [demoReplays, setDemoReplays] = React.useState<RoundReplay[]>([]);
  const [mapTransforms, setMapTransforms] = React.useState<Record<string, MapTransformInfo>>({});
  const [abilityManifest, setAbilityManifest] = React.useState<Record<string, { icon: string }>>({});
  const [byAgentAbilities, setByAgentAbilities] = React.useState<
    Record<string, { id: string; name: string; slot: string; icon: string }[]>
  >({});
  const [weaponManifest, setWeaponManifest] = React.useState<Record<string, string>>({});
  const [loadingCore, setLoadingCore] = React.useState(true);
  const [loadingClusters, setLoadingClusters] = React.useState(true);

  React.useEffect(() => {
    let alive = true;
    async function loadCore() {
      try {
        const [sumRes, catRes, repRes, trRes, abRes] = await Promise.all([
          fetch("/data/scouting_summary.json"),
          fetch("/data/catalog.json"),
          fetch("/data/demo_replays.json"),
          fetch("/assets/map_transforms.json"),
          fetch("/assets/abilities_manifest.json"),
        ]);
        const [sumJson, catJson, repJson, trJson, abJson] = await Promise.all([
          sumRes.json(),
          catRes.json(),
          repRes.json(),
          trRes.json(),
          abRes.json(),
        ]);
        if (!alive) return;
        setSummary(sumJson);
        setCatalog(catJson);
        setDemoReplays(repJson.replays ?? []);
        setMapTransforms(trJson);
        setAbilityManifest(abJson.abilities ?? {});
        setByAgentAbilities(abJson.byAgent ?? {});
        setWeaponManifest(abJson.weapons ?? {});
      } finally {
        if (alive) setLoadingCore(false);
      }
    }
    async function loadClusters() {
      try {
        const res = await fetch("/data/utility_clusters.json");
        const json = await res.json();
        if (alive) setClusters(json.clusters ?? []);
      } finally {
        if (alive) setLoadingClusters(false);
      }
    }
    loadCore();
    loadClusters();
    return () => {
      alive = false;
    };
  }, []);

  const gamesMeta = summary?.gamesMeta ?? [];

  const teams = React.useMemo(() => {
    const s = new Set<string>();
    for (const d of summary?.roundDenominators ?? []) s.add(d.teamName);
    return Array.from(s).sort();
  }, [summary]);

  const players = React.useMemo(() => {
    const s = new Set<string>();
    for (const c of clusters) {
      if (filters.team === "all" || c.t === filters.team) s.add(c.p);
    }
    for (const w of summary?.weaponRecords ?? []) {
      if (filters.team === "all" || w.teamName === filters.team) s.add(w.playerName);
    }
    return Array.from(s).sort();
  }, [clusters, summary, filters.team]);

  const agents = React.useMemo(() => {
    const s = new Set<string>();
    for (const c of clusters) s.add(c.a);
    return Array.from(s).sort();
  }, [clusters]);

  const abilitiesForAgent = React.useMemo(() => {
    const seen = new Map<string, { id: string; name: string; category: string }>();
    for (const c of clusters) {
      if (filters.agent !== "all" && c.a !== filters.agent) continue;
      if (filters.category !== "all" && c.cat !== filters.category) continue;
      if (!seen.has(c.ab)) seen.set(c.ab, { id: c.ab, name: c.abn, category: c.cat });
    }
    return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [clusters, filters.agent, filters.category]);

  const filteredClusters = React.useMemo(
    () => filterUtilityClusters(clusters, gamesMeta, filters),
    [clusters, gamesMeta, filters]
  );

  const filteredWeapons = React.useMemo(
    () => filterWeaponRecords(summary?.weaponRecords ?? [], filters),
    [summary, filters]
  );

  const filteredTeamStats = React.useMemo(
    () => filterTeamStats(summary?.teamStats ?? [], filters),
    [summary, filters]
  );

  const filteredPlayerStats = React.useMemo(
    () => filterPlayerStats(summary?.playerStats ?? [], filters),
    [summary, filters]
  );

  const filteredWeaponMastery = React.useMemo(
    () => filterWeaponMastery(summary?.weaponMastery ?? [], filters),
    [summary, filters]
  );

  const sampledStats = React.useMemo(
    () => countSampledRounds(summary?.roundDenominators ?? [], filters),
    [summary, filters]
  );

  const filteredAntiStrats = React.useMemo(
    () => filterAntiStrats(summary?.antiStrats ?? [], filters),
    [summary, filters]
  );

  return (
    <div className="min-h-screen bg-[#0F1923] flex flex-col">
      {/* VCT Broadcast Navigation Header */}
      <header className="no-print border-b border-[rgba(236,232,225,0.1)] bg-[#0B131B]/95 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-gradient-to-br from-[#FF4655] to-[#D92D3C] rounded-sm flex items-center justify-center font-display font-bold text-[#ECE8E1] text-sm shadow">
              GV
            </div>
            <div>
              <span className="text-base font-display font-bold uppercase tracking-wider text-[#ECE8E1]">
                GGVAL
              </span>
              <span className="ml-2 text-xs text-[#8B97A4] hidden md:inline">
                VALORANT Scouting, Player Dossiers & Replay Board
              </span>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Primary Views">
            <TabButton
              active={tab === "utility"}
              onClick={() => setTab("utility")}
              icon={<Radar className="w-3.5 h-3.5" />}
              label="Utility Map"
            />
            <TabButton
              active={tab === "player"}
              onClick={() => setTab("player")}
              icon={<UserCheck className="w-3.5 h-3.5" />}
              label="Player Scout"
            />
            <TabButton
              active={tab === "operator"}
              onClick={() => setTab("operator")}
              icon={<Crosshair className="w-3.5 h-3.5" />}
              label="Sniper Angles"
            />
            <TabButton
              active={tab === "stats"}
              onClick={() => setTab("stats")}
              icon={<BarChart3 className="w-3.5 h-3.5" />}
              label="Stats & Guns"
            />
            <TabButton
              active={tab === "tendencies"}
              onClick={() => setTab("tendencies")}
              icon={<Swords className="w-3.5 h-3.5" />}
              label="Tendencies"
            />
            <TabButton
              active={tab === "replay"}
              onClick={() => setTab("replay")}
              icon={<PlaySquare className="w-3.5 h-3.5" />}
              label="Replay & Free Mode"
            />
          </nav>
        </div>
      </header>

      <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4 flex-1">
        {tab !== "replay" && tab !== "player" && (
          <FilterCommandBar
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
            gamesMeta={gamesMeta}
            teams={teams}
            players={players}
            agents={agents}
            abilitiesForAgent={abilitiesForAgent}
            abilityManifest={abilityManifest}
            catalogMatches={catalog?.matches ?? []}
            showUtilityControls={tab === "utility"}
          />
        )}

        {loadingCore ? (
          <div className="p-12 text-center border border-[rgba(236,232,225,0.12)] bg-[#16222F] text-sm text-[#8B97A4] rounded-md">
            Loading GGVAL Tactical Data...
          </div>
        ) : (
          <>
            {tab === "utility" && (
              <UtilityRadarView
                filters={filters}
                onSelectMap={(m) => setFilters((prev) => ({ ...prev, map: m }))}
                clusters={filteredClusters}
                gamesMeta={gamesMeta}
                mapTransforms={mapTransforms}
                abilityManifest={abilityManifest}
                totalSampledRounds={sampledStats.rounds}
                loadingClusters={loadingClusters}
              />
            )}

            {tab === "player" && (
              <PlayerProfileView
                selectedPlayer={focusedPlayer}
                onSelectPlayer={setFocusedPlayer}
                allPlayerStats={summary?.playerStats ?? []}
                allWeaponMastery={summary?.weaponMastery ?? []}
                allWeaponRecords={summary?.weaponRecords ?? []}
                allClusters={clusters}
                gamesMeta={gamesMeta}
                mapTransforms={mapTransforms}
                abilityManifest={abilityManifest}
                weaponManifest={weaponManifest}
              />
            )}

            {tab === "operator" && (
              <OperatorProfilerView
                filters={filters}
                onSelectMap={(m) => setFilters((prev) => ({ ...prev, map: m }))}
                records={filteredWeapons}
                mapTransforms={mapTransforms}
                totalSampledRounds={sampledStats.rounds}
              />
            )}

            {tab === "stats" && (
              <StatsView
                teamStats={filteredTeamStats}
                playerStats={filteredPlayerStats}
                weaponRecords={filteredWeapons}
                weaponMastery={filteredWeaponMastery}
                weaponManifest={weaponManifest}
                onInspectPlayer={(pname) => {
                  setFocusedPlayer(pname);
                  setTab("player");
                }}
              />
            )}

            {tab === "tendencies" && (
              <AntiStratPlaybookView
                insights={filteredAntiStrats}
                filters={filters}
                onJumpToMap={(mapName, side, agent) => {
                  setFilters((prev) => ({
                    ...prev,
                    map: mapName,
                    side,
                    agent: agent || "all",
                    category: "all",
                  }));
                  setTab("utility");
                }}
              />
            )}

            {tab === "replay" && (
              <ReplayAndFreeBoard
                demoReplays={demoReplays}
                catalogMatches={catalog?.matches ?? []}
                mapTransforms={mapTransforms}
                abilityManifest={abilityManifest}
                byAgentAbilities={byAgentAbilities}
                weaponManifest={weaponManifest}
                teamRosters={summary?.teamRosters ?? {}}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[rgba(236,232,225,0.09)] bg-[#0B131B] px-4 sm:px-6 py-4 text-[11px] text-[#8B97A4]">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <p className="max-w-4xl leading-relaxed">
            ggval isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, VALORANT, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
          </p>
          <span className="font-mono-num shrink-0 text-[#ECE8E1]/60">
            {summary?.meta.processedSeriesCount ?? 42} Series Indexed · {catalog?.seriesCount ?? 857} Match Catalog
          </span>
        </div>
      </footer>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-display uppercase tracking-wider rounded-sm border transition flex items-center gap-1.5 cursor-pointer ${
        active
          ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
          : "bg-[#16222F] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
