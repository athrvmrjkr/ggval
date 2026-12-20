"use client";

import React from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  AGENT_COLORS,
  CATEGORY_STYLE,
  formatAgentName,
  getAbilityIconUrl,
  getAgentIconUrl,
} from "@/lib/assets";
import type { CatalogMatch, FilterState, GameMeta } from "@/lib/types";

interface FilterCommandBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  gamesMeta: GameMeta[];
  teams: string[];
  players: string[];
  agents: string[];
  abilitiesForAgent: { id: string; name: string; category: string }[];
  abilityManifest: Record<string, { icon: string }>;
  catalogMatches: CatalogMatch[];
  showUtilityControls?: boolean;
}

export function FilterCommandBar({
  filters,
  onChange,
  onReset,
  gamesMeta,
  teams,
  players,
  agents,
  abilitiesForAgent,
  abilityManifest,
  catalogMatches,
  showUtilityControls = true,
}: FilterCommandBarProps) {
  const [showMore, setShowMore] = React.useState(false);

  const years = React.useMemo(
    () => Array.from(new Set(gamesMeta.map((g) => g.year).filter(Boolean))).sort(),
    [gamesMeta]
  );

  // Cascading tournaments filtered by selected Year
  const tournaments = React.useMemo(() => {
    const s = new Set<string>();
    for (const g of gamesMeta) {
      if (filters.year !== "all" && g.year !== filters.year) continue;
      if (g.event) s.add(g.event);
    }
    return Array.from(s).sort();
  }, [gamesMeta, filters.year]);

  // Cascading matches filtered by Year, Tournament, and Team
  const scopedMatches = React.useMemo(() => {
    return catalogMatches
      .filter((m) => {
        if (!m.deepIndexed) return false;
        if (filters.year !== "all" && m.year !== filters.year) return false;
        if (filters.tournament !== "all" && m.event !== filters.tournament) return false;
        if (filters.team !== "all" && !m.teams.toLowerCase().includes(filters.team.toLowerCase()))
          return false;
        return true;
      })
      .sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  }, [catalogMatches, filters.year, filters.tournament, filters.team]);

  // Cascading maps filtered by selected Match / Tournament / Team
  const maps = React.useMemo(() => {
    const s = new Set<string>();
    for (const g of gamesMeta) {
      if (filters.year !== "all" && g.year !== filters.year) continue;
      if (filters.tournament !== "all" && g.event !== filters.tournament) continue;
      if (filters.seriesId !== "all" && g.seriesId !== filters.seriesId) continue;
      if (g.map) s.add(g.map);
    }
    return Array.from(s).sort();
  }, [gamesMeta, filters.year, filters.tournament, filters.seriesId]);

  const setField = <K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    const next = { ...filters, [key]: val };
    if (key === "year") {
      next.tournament = "all";
      next.seriesId = "all";
    }
    if (key === "tournament") {
      next.seriesId = "all";
    }
    if (key === "agent") {
      next.abilityId = "all";
    }
    if (key === "team") {
      next.player = "all";
    }
    onChange(next);
  };

  return (
    <section className="no-print bg-[#16222F]/90 border border-[rgba(236,232,225,0.12)] rounded-sm p-3.5 space-y-3">
      {/* Cascading Primary Filters: Comp -> Match # -> Team -> Map -> Side */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Tournament"
            value={filters.tournament}
            onChange={(e) => setField("tournament", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#ECE8E1] text-xs px-2.5 py-1.5 rounded-sm max-w-[230px]"
          >
            <option value="all">All Competitions ({tournaments.length})</option>
            {tournaments.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Match"
            value={filters.seriesId}
            onChange={(e) => setField("seriesId", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#ECE8E1] text-xs px-2.5 py-1.5 rounded-sm max-w-[260px]"
          >
            <option value="all">All Matches ({scopedMatches.length})</option>
            {scopedMatches.map((m, idx) => (
              <option key={m.seriesId} value={m.seriesId}>
                M{idx + 1}: {m.teams} ({m.scheduledStart.slice(5, 10)})
              </option>
            ))}
          </select>

          <select
            aria-label="Team"
            value={filters.team}
            onChange={(e) => setField("team", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#ECE8E1] text-xs px-2.5 py-1.5 rounded-sm"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Map"
            value={filters.map}
            onChange={(e) => setField("map", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#ECE8E1] text-xs px-2.5 py-1.5 rounded-sm uppercase"
          >
            <option value="all">All Maps</option>
            {maps.map((m) => (
              <option key={m} value={m}>
                {m.toUpperCase()}
              </option>
            ))}
          </select>

          {/* Side Pills */}
          <div className="flex items-center bg-[#0F1923] border border-[rgba(236,232,225,0.15)] rounded-sm p-0.5">
            {[
              { value: "all", label: "Both" },
              { value: "defender", label: "Defense" },
              { value: "attacker", label: "Attack" },
            ].map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setField("side", s.value)}
                className={`px-2.5 py-1 text-xs font-display uppercase cursor-pointer transition ${
                  filters.side === s.value
                    ? "bg-[#FF4655] text-[#ECE8E1] font-bold"
                    : "text-[#8B97A4] hover:text-[#ECE8E1]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className={`px-2.5 py-1.5 text-xs rounded-sm border flex items-center gap-1.5 cursor-pointer ${
              showMore
                ? "bg-[#ECE8E1]/10 border-[#ECE8E1]/40 text-[#ECE8E1]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            More
          </button>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="px-2.5 py-1.5 text-xs bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1] rounded-sm flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset All
        </button>
      </div>

      {/* Collapsible Secondary Filters */}
      {showMore && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[rgba(236,232,225,0.08)]">
          <select
            aria-label="Year"
            value={filters.year}
            onChange={(e) => setField("year", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1]"
          >
            <option value="all">All Years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y} Season
              </option>
            ))}
          </select>

          <select
            aria-label="Player"
            value={filters.player}
            onChange={(e) => setField("player", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1]"
          >
            <option value="all">All Players</option>
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Time Window"
            value={filters.timeWindow}
            onChange={(e) => setField("timeWindow", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1]"
          >
            <option value="all">Full Round</option>
            <option value="0-20s">0–20s (Early)</option>
            <option value="20-40s">20–40s (Mid)</option>
            <option value="40-70s">40–70s (Exec)</option>
            <option value="70s+">70s+ (Post-Plant)</option>
          </select>

          <select
            aria-label="Weapon"
            value={filters.weapon}
            onChange={(e) => setField("weapon", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1]"
          >
            <option value="all">All Heavy / Snipers</option>
            <option value="operator">Operator</option>
            <option value="odin">Odin</option>
            <option value="outlaw">Outlaw</option>
          </select>
        </div>
      )}

      {/* Visual Agent Faces + Official Role Icon Filters */}
      {showUtilityControls && (
        <div className="pt-2 border-t border-[rgba(236,232,225,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            <button
              type="button"
              onClick={() => setField("agent", "all")}
              className={`px-2.5 h-8 text-[11px] font-display uppercase rounded-full border shrink-0 cursor-pointer ${
                filters.agent === "all"
                  ? "bg-[#ECE8E1] text-[#0F1923] border-[#ECE8E1] font-bold"
                  : "bg-[#0F1923] text-[#8B97A4] border-[rgba(236,232,225,0.15)] hover:text-[#ECE8E1]"
              }`}
            >
              All
            </button>
            {agents.map((ag) => {
              const active = filters.agent === ag;
              const col = AGENT_COLORS[ag] ?? "#ECE8E1";
              return (
                <button
                  key={ag}
                  type="button"
                  onClick={() => setField("agent", active ? "all" : ag)}
                  title={formatAgentName(ag)}
                  style={{ borderColor: active ? col : "rgba(236,232,225,0.18)" }}
                  className={`relative w-8 h-8 rounded-full border-2 shrink-0 transition cursor-pointer overflow-hidden ${
                    active ? "scale-110 ring-2 ring-white/50" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={getAgentIconUrl(ag)}
                    alt={ag}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>

          {/* Role Icon Filters + Ability Icon Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(CATEGORY_STYLE).map(([catKey, st]) => {
              const active = filters.category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  title={st.label}
                  onClick={() => setField("category", active ? "all" : catKey)}
                  style={{
                    borderColor: active ? st.color : "rgba(236,232,225,0.14)",
                    backgroundColor: active ? st.bg : "#0F1923",
                  }}
                  className="px-2 py-1 rounded-sm border flex items-center gap-1.5 cursor-pointer transition"
                >
                  <img src={st.roleIcon} alt={st.label} className="w-4 h-4 object-contain" />
                  <span
                    className="text-[11px] font-display uppercase"
                    style={{ color: active ? st.color : "#8B97A4" }}
                  >
                    {st.label}
                  </span>
                </button>
              );
            })}

            {filters.agent !== "all" && abilitiesForAgent.length > 0 && (
              <div className="flex items-center gap-1 pl-2 border-l border-[rgba(236,232,225,0.12)]">
                {abilitiesForAgent.map((ab) => {
                  const iconUrl = getAbilityIconUrl(ab.id, filters.agent, abilityManifest);
                  const active = filters.abilityId === ab.id;
                  return (
                    <button
                      key={ab.id}
                      type="button"
                      title={ab.name}
                      onClick={() => setField("abilityId", active ? "all" : ab.id)}
                      className={`p-1 rounded-sm border cursor-pointer transition flex items-center gap-1 ${
                        active
                          ? "bg-[#00AEEF]/25 border-[#00AEEF] text-[#ECE8E1]"
                          : "bg-[#0F1923] border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1]"
                      }`}
                    >
                      {iconUrl && (
                        <img src={iconUrl} alt={ab.name} className="w-4 h-4 object-contain" />
                      )}
                      <span className="text-[10px] font-mono-num">{ab.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
