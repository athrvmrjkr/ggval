"use client";

import React from "react";
import { Printer, RotateCcw, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { CATEGORY_STYLE, formatAgentName, getAgentIconUrl } from "@/lib/assets";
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
  catalogMatches: CatalogMatch[];
  onPrintBrief: () => void;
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
  catalogMatches,
  onPrintBrief,
  showUtilityControls = true,
}: FilterCommandBarProps) {
  const [showMore, setShowMore] = React.useState(false);

  const years = React.useMemo(
    () => Array.from(new Set(gamesMeta.map((g) => g.year).filter(Boolean))).sort(),
    [gamesMeta]
  );
  const tournaments = React.useMemo(
    () => Array.from(new Set(gamesMeta.map((g) => g.event).filter(Boolean))).sort(),
    [gamesMeta]
  );
  const maps = React.useMemo(
    () => Array.from(new Set(gamesMeta.map((g) => g.map).filter(Boolean))).sort(),
    [gamesMeta]
  );
  const deepMatches = React.useMemo(
    () => catalogMatches.filter((m) => m.deepIndexed),
    [catalogMatches]
  );

  const setField = <K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    const next = { ...filters, [key]: val };
    if (key === "agent") next.abilityId = "all";
    if (key === "team") {
      next.player = "all";
      next.selfScoutMode = String(val).toLowerCase().includes("cloud9");
    }
    onChange(next);
  };

  return (
    <section className="no-print bg-[#16222F]/90 border border-[rgba(236,232,225,0.12)] rounded-sm p-3.5 space-y-3">
      {/* Clean Single-Row Primary Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Team */}
          <select
            aria-label="Team"
            value={filters.team}
            onChange={(e) => setField("team", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#ECE8E1] text-xs px-3 py-1.5 rounded-sm font-medium"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {/* Self-Scout Toggle */}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...filters,
                selfScoutMode: !filters.selfScoutMode,
                team: !filters.selfScoutMode ? "Cloud9" : "all",
                player: "all",
              })
            }
            className={`px-2.5 py-1.5 text-xs font-display uppercase tracking-wider rounded-sm border flex items-center gap-1.5 cursor-pointer transition ${
              filters.selfScoutMode
                ? "bg-[#00AEEF]/20 border-[#00AEEF] text-[#00AEEF]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.16)] text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Self-Scout
          </button>

          {/* Map */}
          <select
            aria-label="Map"
            value={filters.map}
            onChange={(e) => setField("map", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-[#ECE8E1] text-xs px-3 py-1.5 rounded-sm font-medium uppercase"
          >
            <option value="all">Auto Best Map</option>
            {maps.map((m) => (
              <option key={m} value={m}>
                {m.toUpperCase()}
              </option>
            ))}
          </select>

          {/* Side Pills */}
          <div className="flex items-center bg-[#0F1923] border border-[rgba(236,232,225,0.15)] rounded-sm p-0.5">
            {[
              { value: "defender", label: "Defense" },
              { value: "attacker", label: "Attack" },
              { value: "all", label: "Both" },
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
            More Filters
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="px-2.5 py-1.5 text-xs bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1] rounded-sm flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onPrintBrief}
            className="px-3 py-1.5 text-xs font-display uppercase tracking-wider bg-[#FF4655] hover:bg-[#ff5b68] text-[#ECE8E1] font-bold rounded-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Coach Brief PDF
          </button>
        </div>
      </div>

      {/* Collapsible Secondary Filters (keeps main screen clean!) */}
      {showMore && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-[rgba(236,232,225,0.08)]">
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
            aria-label="Tournament"
            value={filters.tournament}
            onChange={(e) => setField("tournament", e.target.value)}
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1]"
          >
            <option value="all">All Tournaments</option>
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
            className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1]"
          >
            <option value="all">All Indexed Matches</option>
            {deepMatches.map((m) => (
              <option key={m.seriesId} value={m.seriesId}>
                {m.teams} ({m.scheduledStart.slice(0, 10)})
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
            <option value="operator">Operator</option>
            <option value="odin">Odin</option>
            <option value="outlaw">Outlaw</option>
            <option value="all">All Op / Odin / Outlaw</option>
          </select>
        </div>
      )}

      {/* Real Agent Face Portrait Strip + Clean Category Pills */}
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
              All Agents
            </button>
            {agents.map((ag) => {
              const active = filters.agent === ag;
              return (
                <button
                  key={ag}
                  type="button"
                  onClick={() => setField("agent", active ? "all" : ag)}
                  title={formatAgentName(ag)}
                  className={`relative w-8 h-8 rounded-full border-2 shrink-0 transition cursor-pointer overflow-hidden ${
                    active
                      ? "border-[#FF4655] ring-2 ring-[#FF4655]/40 scale-110"
                      : "border-[rgba(236,232,225,0.18)] opacity-75 hover:opacity-100"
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

          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(CATEGORY_STYLE).map(([catKey, st]) => {
              const active = filters.category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setField("category", active ? "all" : catKey)}
                  style={{
                    borderColor: active ? st.color : "rgba(236,232,225,0.12)",
                    backgroundColor: active ? st.bg : "#0F1923",
                    color: active ? st.color : "#8B97A4",
                  }}
                  className="px-2.5 py-1 text-[11px] font-display uppercase rounded-sm border cursor-pointer transition"
                >
                  {st.short}
                </button>
              );
            })}
            {abilitiesForAgent.length > 0 && (
              <select
                aria-label="Specific Ability"
                value={filters.abilityId}
                onChange={(e) => setField("abilityId", e.target.value)}
                className="bg-[#0F1923] border border-[#00AEEF]/40 text-[#00AEEF] text-xs px-2 py-1 rounded-sm"
              >
                <option value="all">All Abilities</option>
                {abilitiesForAgent.map((ab) => (
                  <option key={ab.id} value={ab.id}>
                    {ab.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
