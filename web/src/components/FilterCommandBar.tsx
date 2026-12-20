"use client";

import React from "react";
import { Crosshair, Printer, RotateCcw, ShieldAlert } from "lucide-react";
import { AGENT_ROLES, CATEGORY_STYLE } from "@/lib/maps";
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
}: FilterCommandBarProps) {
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
    if (key === "agent") {
      next.abilityId = "all";
    }
    if (key === "team") {
      next.player = "all";
      next.selfScoutMode = String(val).toLowerCase().includes("cloud9");
    }
    onChange(next);
  };

  return (
    <section className="no-print bg-[#16222F]/95 border border-[rgba(236,232,225,0.14)] p-4 space-y-3 hud-chamfer">
      {/* Row 1: Primary Team / Self-Scout Mode / Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
            className={`px-3 py-1.5 text-xs font-display uppercase tracking-wider border transition flex items-center gap-1.5 cursor-pointer ${
              filters.selfScoutMode
                ? "bg-[#00AEEF]/20 border-[#00AEEF] text-[#00AEEF]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.18)] text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Cloud9 Self-Scout: {filters.selfScoutMode ? "ON" : "OFF"}
          </button>

          {filters.selfScoutMode && (
            <div className="flex items-center gap-1 bg-[#0F1923] p-0.5 border border-[#00AEEF]/40">
              {["Cloud9", "Cloud9 GC"].map((c9) => (
                <button
                  key={c9}
                  type="button"
                  onClick={() => setField("team", c9)}
                  className={`px-2.5 py-1 text-[11px] font-display uppercase tracking-wider cursor-pointer transition ${
                    filters.team === c9
                      ? "bg-[#00AEEF] text-[#0F1923] font-bold"
                      : "text-[#8B97A4] hover:text-[#ECE8E1]"
                  }`}
                >
                  {c9}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="px-2.5 py-1.5 text-xs font-mono-num bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onPrintBrief}
            className="px-3 py-1.5 text-xs font-display uppercase tracking-wider bg-[#FF4655] hover:bg-[#ff5a67] text-[#ECE8E1] font-bold flex items-center gap-1.5 cursor-pointer hud-chamfer-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            Export Coach Brief (PDF)
          </button>
        </div>
      </div>

      {/* Row 2: Multi-Dimensional Filter Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2">
        <SelectFilter
          label="Year"
          value={filters.year}
          onChange={(v) => setField("year", v)}
          options={years.map((y) => ({ value: y, label: y }))}
          allLabel="All Years"
        />
        <SelectFilter
          label="Tournament"
          value={filters.tournament}
          onChange={(v) => setField("tournament", v)}
          options={tournaments.map((t) => ({ value: t, label: t }))}
          allLabel="All Events"
        />
        <SelectFilter
          label="Team"
          value={filters.team}
          onChange={(v) => setField("team", v)}
          options={teams.map((t) => ({ value: t, label: t }))}
          allLabel="All Teams"
        />
        <SelectFilter
          label="Match"
          value={filters.seriesId}
          onChange={(v) => setField("seriesId", v)}
          options={deepMatches.map((m) => ({
            value: m.seriesId,
            label: `${m.teams} (${m.scheduledStart.slice(0, 10)})`,
          }))}
          allLabel="All 42 Indexed"
        />
        <SelectFilter
          label="Map"
          value={filters.map}
          onChange={(v) => setField("map", v)}
          options={maps.map((m) => ({ value: m, label: m.toUpperCase() }))}
          allLabel="All Maps"
        />
        <SelectFilter
          label="Player"
          value={filters.player}
          onChange={(v) => setField("player", v)}
          options={players.map((p) => ({ value: p, label: p }))}
          allLabel="All Players"
        />
        <SelectFilter
          label="Side"
          value={filters.side}
          onChange={(v) => setField("side", v)}
          options={[
            { value: "defender", label: "Defender" },
            { value: "attacker", label: "Attacker" },
          ]}
          allLabel="Both Sides"
        />
        <SelectFilter
          label="Time Window"
          value={filters.timeWindow}
          onChange={(v) => setField("timeWindow", v)}
          options={[
            { value: "0-20s", label: "0–20s (Early)" },
            { value: "20-40s", label: "20–40s (Mid)" },
            { value: "40-70s", label: "40–70s (Exec)" },
            { value: "70s+", label: "70s+ (Post)" },
          ]}
          allLabel="Full Round"
        />
        <SelectFilter
          label="Weapon"
          value={filters.weapon}
          onChange={(v) => setField("weapon", v)}
          options={[
            { value: "operator", label: "Operator" },
            { value: "odin", label: "Odin" },
            { value: "outlaw", label: "Outlaw" },
          ]}
          allLabel="All Heavy/Sniper"
        />
      </div>

      {/* Row 3: lineupsvalorant.com-inspired Agent Icon Strip + Ability Category Pills */}
      <div className="pt-2 border-t border-[rgba(236,232,225,0.09)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] mr-1 shrink-0">
            AGENT
          </span>
          <button
            type="button"
            onClick={() => setField("agent", "all")}
            className={`px-2.5 py-1 text-[11px] font-display uppercase tracking-wider border shrink-0 cursor-pointer ${
              filters.agent === "all"
                ? "bg-[#ECE8E1] text-[#0F1923] border-[#ECE8E1] font-bold"
                : "bg-[#0F1923] text-[#8B97A4] border-[rgba(236,232,225,0.14)] hover:text-[#ECE8E1]"
            }`}
          >
            ALL
          </button>
          {agents.map((ag) => {
            const meta = AGENT_ROLES[ag] ?? { short: ag.slice(0, 3).toUpperCase(), color: "#8B97A4" };
            const active = filters.agent === ag;
            return (
              <button
                key={ag}
                type="button"
                onClick={() => setField("agent", active ? "all" : ag)}
                title={ag.toUpperCase()}
                className={`px-2 py-1 text-[11px] font-mono-num uppercase border shrink-0 transition cursor-pointer flex items-center gap-1 ${
                  active
                    ? "bg-[#FF4655]/25 border-[#FF4655] text-[#ECE8E1] font-bold"
                    : "bg-[#0F1923] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.short}
              </button>
            );
          })}
        </div>

        {/* Ability Category & Specific Ability Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setField("category", "all")}
            className={`px-2 py-1 text-[11px] font-display uppercase tracking-wider border cursor-pointer ${
              filters.category === "all"
                ? "bg-[#ECE8E1]/15 border-[#ECE8E1]/50 text-[#ECE8E1]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.12)] text-[#8B97A4]"
            }`}
          >
            All Util
          </button>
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
                className="px-2 py-1 text-[11px] font-display uppercase tracking-wider border cursor-pointer transition"
              >
                {st.label}
              </button>
            );
          })}
          {abilitiesForAgent.length > 0 && (
            <select
              aria-label="Specific Ability"
              value={filters.abilityId}
              onChange={(e) => setField("abilityId", e.target.value)}
              className="bg-[#0F1923] border border-[#00AEEF]/50 text-[#00AEEF] text-xs px-2 py-1 font-mono-num"
            >
              <option value="all">All Abilities ({abilitiesForAgent.length})</option>
              {abilitiesForAgent.map((ab) => (
                <option key={ab.id} value={ab.id}>
                  {ab.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    </section>
  );
}

function SelectFilter({
  label,
  value,
  onChange,
  options,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
  allLabel: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] flex items-center gap-1">
        <Crosshair className="w-2.5 h-2.5 text-[#FF4655]" />
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-[#ECE8E1] text-xs px-2 py-1.5 focus:outline-none focus:border-[#00AEEF]"
      >
        <option value="all">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
