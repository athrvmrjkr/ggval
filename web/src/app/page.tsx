"use client";

import React from "react";
import {
  Crosshair,
  Database,
  PlaySquare,
  Radar,
  ShieldAlert,
  Swords,
} from "lucide-react";
import { AntiStratPlaybookView } from "@/components/AntiStratPlaybookView";
import { FilterCommandBar } from "@/components/FilterCommandBar";
import { OperatorProfilerView } from "@/components/OperatorProfilerView";
import { RoundReplayTheatre } from "@/components/RoundReplayTheatre";
import { UtilityRadarView } from "@/components/UtilityRadarView";
import {
  countSampledRounds,
  DEFAULT_FILTERS,
  filterAntiStrats,
  filterCatalogMatches,
  filterUtilityClusters,
  filterWeaponRecords,
} from "@/lib/filterEngine";
import type {
  CompactUtilityCluster,
  FilterState,
  MatchCatalog,
  RoundReplay,
  ScoutingSummary,
} from "@/lib/types";

type TabId = "utility" | "operator" | "antistrat" | "replay" | "catalog";

export default function HomePage() {
  const [tab, setTab] = React.useState<TabId>("utility");
  const [filters, setFilters] = React.useState<FilterState>(DEFAULT_FILTERS);

  const [summary, setSummary] = React.useState<ScoutingSummary | null>(null);
  const [catalog, setCatalog] = React.useState<MatchCatalog | null>(null);
  const [clusters, setClusters] = React.useState<CompactUtilityCluster[]>([]);
  const [demoReplays, setDemoReplays] = React.useState<RoundReplay[]>([]);
  const [loadingCore, setLoadingCore] = React.useState(true);
  const [loadingClusters, setLoadingClusters] = React.useState(true);
  const [catalogQuery, setCatalogQuery] = React.useState("");

  React.useEffect(() => {
    let alive = true;
    async function loadCore() {
      try {
        const [sumRes, catRes, repRes] = await Promise.all([
          fetch("/data/scouting_summary.json"),
          fetch("/data/catalog.json"),
          fetch("/data/demo_replays.json"),
        ]);
        const [sumJson, catJson, repJson] = await Promise.all([
          sumRes.json(),
          catRes.json(),
          repRes.json(),
        ]);
        if (!alive) return;
        setSummary(sumJson);
        setCatalog(catJson);
        setDemoReplays(repJson.replays ?? []);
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
      if (!seen.has(c.ab)) {
        seen.set(c.ab, { id: c.ab, name: c.abn, category: c.cat });
      }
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

  const sampledStats = React.useMemo(
    () => countSampledRounds(summary?.roundDenominators ?? [], filters),
    [summary, filters]
  );

  const filteredAntiStrats = React.useMemo(
    () => filterAntiStrats(summary?.antiStrats ?? [], filters),
    [summary, filters]
  );

  const filteredCatalog = React.useMemo(() => {
    const base = filterCatalogMatches(catalog?.matches ?? [], filters);
    if (!catalogQuery.trim()) return base;
    const q = catalogQuery.trim().toLowerCase();
    return base.filter(
      (m) =>
        m.teams.toLowerCase().includes(q) ||
        m.event.toLowerCase().includes(q) ||
        m.seriesId.includes(q)
    );
  }, [catalog, filters, catalogQuery]);

  const topSentinelZone = React.useMemo(() => {
    const zoneHits = new Map<string, number>();
    for (const c of filteredClusters) {
      zoneHits.set(c.c, (zoneHits.get(c.c) ?? 0) + c.h);
    }
    const top = Array.from(zoneHits.entries()).sort((a, b) => b[1] - a[1])[0];
    return top ? `${top[0]} (${top[1]})` : "—";
  }, [filteredClusters]);

  const opBuyRate =
    sampledStats.rounds > 0
      ? `${((filteredWeapons.length / sampledStats.rounds) * 100).toFixed(1)}%`
      : "0.0%";

  return (
    <div className="min-h-screen hud-grid-bg flex flex-col">
      {/* Top VALORANT Tactical HUD Header */}
      <header className="no-print border-b border-[rgba(236,232,225,0.12)] bg-[#0F1923]/95 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#FF4655] hud-chamfer-sm flex items-center justify-center font-display font-bold text-[#ECE8E1] text-base">
              GV
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-display font-bold uppercase tracking-wider text-[#ECE8E1]">
                  GGVAL // TACTICAL WAR ROOM
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-mono-num uppercase bg-[#00AEEF]/15 border border-[#00AEEF]/50 text-[#00AEEF]">
                  CLOUD9 × JETBRAINS
                </span>
              </div>
              <p className="text-[11px] text-[#8B97A4] font-mono-num">
                GRID Telemetry · {summary?.meta.processedSeriesCount ?? 42} Deep-Indexed Series ·{" "}
                {catalog?.seriesCount ?? 857} Match Catalog
              </p>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Primary Views">
            <TabButton
              active={tab === "utility"}
              onClick={() => setTab("utility")}
              icon={<Radar className="w-3.5 h-3.5" />}
              label="Utility Radar"
            />
            <TabButton
              active={tab === "operator"}
              onClick={() => setTab("operator")}
              icon={<Crosshair className="w-3.5 h-3.5" />}
              label="Operator Profiler"
            />
            <TabButton
              active={tab === "antistrat"}
              onClick={() => setTab("antistrat")}
              icon={<Swords className="w-3.5 h-3.5" />}
              label={`Anti-Strats (${filteredAntiStrats.length})`}
            />
            <TabButton
              active={tab === "replay"}
              onClick={() => setTab("replay")}
              icon={<PlaySquare className="w-3.5 h-3.5" />}
              label="2D Round Replay"
            />
            <TabButton
              active={tab === "catalog"}
              onClick={() => setTab("catalog")}
              icon={<Database className="w-3.5 h-3.5" />}
              label={`857 Matches`}
            />
          </nav>
        </div>
      </header>

      <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4 flex-1">
        {/* KPI Telemetry Strip */}
        <section className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Series / Maps Sampled"
            value={`${sampledStats.seriesCount} / ${sampledStats.gameCount}`}
            sub={filters.selfScoutMode ? "Cloud9 Self-Scout active" : "Filtered scope"}
            accent="#00AEEF"
          />
          <KpiCard
            label="Rounds Analyzed"
            value={`${sampledStats.rounds}`}
            sub={`Side: ${filters.side.toUpperCase()}`}
          />
          <KpiCard
            label={`${filters.weapon === "all" ? "Heavy/Op" : filters.weapon.toUpperCase()} Rate`}
            value={opBuyRate}
            sub={`${filteredWeapons.length} weapon rounds`}
            accent="#FF4655"
          />
          <KpiCard
            label="Top Utility Zone"
            value={topSentinelZone}
            sub={filters.category.replace("_", " ").toUpperCase()}
          />
          <KpiCard
            label="Evidence Insights"
            value={`${filteredAntiStrats.length}`}
            sub="100% sample-cited"
            accent="#14B8A6"
          />
        </section>

        {/* Multi-Dimensional Filter Command Bar */}
        {tab !== "replay" && (
          <FilterCommandBar
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
            gamesMeta={gamesMeta}
            teams={teams}
            players={players}
            agents={agents}
            abilitiesForAgent={abilitiesForAgent}
            catalogMatches={catalog?.matches ?? []}
            onPrintBrief={() => {
              setTab("antistrat");
              window.setTimeout(() => window.print(), 150);
            }}
          />
        )}

        {loadingCore ? (
          <div className="p-12 text-center border border-[rgba(236,232,225,0.14)] bg-[#16222F] font-mono-num text-sm text-[#8B97A4]">
            Initializing GGVAL Telemetry Engine...
          </div>
        ) : (
          <>
            {tab === "utility" && (
              <UtilityRadarView
                filters={filters}
                onSelectMap={(m) => setFilters((prev) => ({ ...prev, map: m }))}
                clusters={filteredClusters}
                gamesMeta={gamesMeta}
                totalSampledRounds={sampledStats.rounds}
                loadingClusters={loadingClusters}
              />
            )}

            {tab === "operator" && (
              <OperatorProfilerView
                filters={filters}
                onSelectMap={(m) => setFilters((prev) => ({ ...prev, map: m }))}
                records={filteredWeapons}
                totalSampledRounds={sampledStats.rounds}
              />
            )}

            {tab === "antistrat" && (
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
              <RoundReplayTheatre
                demoReplays={demoReplays}
                catalogMatches={catalog?.matches ?? []}
              />
            )}

            {tab === "catalog" && (
              <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-display uppercase tracking-wider text-[#ECE8E1] flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#00AEEF]" />
                    Complete 2025–2026 GRID VALORANT Series Index ({filteredCatalog.length} matches)
                  </h2>
                  <input
                    type="search"
                    placeholder="Search team, tournament, or series ID..."
                    value={catalogQuery}
                    onChange={(e) => setCatalogQuery(e.target.value)}
                    className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] px-3 py-1.5 text-xs text-[#ECE8E1] w-72"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[rgba(236,232,225,0.12)] text-[10px] font-display uppercase text-[#8B97A4]">
                        <th className="py-2 pr-2">Date</th>
                        <th className="py-2 px-2">Series</th>
                        <th className="py-2 px-2">Event</th>
                        <th className="py-2 px-2">Maps & Scores</th>
                        <th className="py-2 pl-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(236,232,225,0.06)] font-mono-num">
                      {filteredCatalog.slice(0, 60).map((m) => (
                        <tr key={m.seriesId} className="hover:bg-[#1B2938]/60">
                          <td className="py-2 pr-2 text-[#8B97A4]">{m.scheduledStart.slice(0, 10)}</td>
                          <td className="py-2 px-2 font-sans font-semibold text-[#ECE8E1]">
                            {m.teams} <span className="text-[10px] text-[#8B97A4]">#{m.seriesId}</span>
                          </td>
                          <td className="py-2 px-2 font-sans text-[#8B97A4]">
                            {m.event} · {m.stage}
                          </td>
                          <td className="py-2 px-2 text-[11px] text-[#ECE8E1]">
                            {m.games
                              .map((g) => `${g.map.toUpperCase()} ${g.team1Score}-${g.team2Score}`)
                              .join(" · ") || "—"}
                          </td>
                          <td className="py-2 pl-2 text-right">
                            {m.deepIndexed ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setFilters((prev) => ({ ...prev, seriesId: m.seriesId, team: "all", selfScoutMode: false }));
                                  setTab("utility");
                                }}
                                className="px-2 py-0.5 text-[10px] bg-[#14B8A6]/20 border border-[#14B8A6] text-[#14B8A6] cursor-pointer"
                              >
                                DEEP INDEXED
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setTab("replay")}
                                className="px-2 py-0.5 text-[10px] bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#8B97A4] hover:text-[#ECE8E1] cursor-pointer"
                              >
                                STREAM VIA API
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mandatory Riot Games Legal Policy Footer */}
      <footer className="border-t border-[rgba(236,232,225,0.1)] bg-[#0B131B] px-4 sm:px-6 py-4 text-[11px] text-[#8B97A4]">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <p className="max-w-4xl leading-relaxed">
            ggval isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, VALORANT, and all associated properties are trademarks or registered trademarks of Riot Games, Inc. Match data provided by GRID via Cloud9 × JetBrains Sky&apos;s The Limit Hackathon 2026.
          </p>
          <span className="font-mono-num shrink-0 text-[#ECE8E1]/60">GGVAL v0.3 · MIT LICENSE</span>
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
      className={`px-3 py-1.5 text-xs font-display uppercase tracking-wider border transition flex items-center gap-1.5 cursor-pointer hud-chamfer-sm ${
        active
          ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
          : "bg-[#16222F] border-[rgba(236,232,225,0.14)] text-[#8B97A4] hover:text-[#ECE8E1]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function KpiCard({
  label,
  value,
  sub,
  accent = "#ECE8E1",
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
}) {
  return (
    <div className="bg-[#16222F]/90 border border-[rgba(236,232,225,0.13)] px-3.5 py-3 hud-chamfer-sm">
      <div className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4]">
        {label}
      </div>
      <div
        className="text-lg sm:text-xl font-mono-num font-bold mt-0.5 truncate"
        style={{ color: accent }}
      >
        {value}
      </div>
      <div className="text-[10px] text-[#8B97A4] truncate mt-0.5">{sub}</div>
    </div>
  );
}
