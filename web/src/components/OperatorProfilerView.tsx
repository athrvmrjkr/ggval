"use client";

import React from "react";
import { Crosshair, Timer, TrendingUp } from "lucide-react";
import { TacticalMapSvg } from "./TacticalMapSvg";
import type { FilterState, WeaponRecord } from "@/lib/types";

interface OperatorProfilerViewProps {
  filters: FilterState;
  onSelectMap: (m: string) => void;
  records: WeaponRecord[];
  totalSampledRounds: number;
}

export function OperatorProfilerView({
  filters,
  onSelectMap,
  records,
  totalSampledRounds,
}: OperatorProfilerViewProps) {
  const [bucket, setBucket] = React.useState<"0-20s" | "20-40s" | "40s+">("0-20s");

  const activeMap = React.useMemo(() => {
    if (filters.map !== "all") return filters.map;
    const counts = new Map<string, number>();
    for (const r of records) {
      counts.set(r.map, (counts.get(r.map) ?? 0) + 1);
    }
    let best = "ascent";
    let bestN = -1;
    for (const [m, n] of counts.entries()) {
      if (n > bestN) {
        best = m;
        bestN = n;
      }
    }
    return best;
  }, [filters.map, records]);

  const mapRecords = React.useMemo(
    () => records.filter((r) => r.map === activeMap),
    [records, activeMap]
  );

  const availableMaps = React.useMemo(
    () => Array.from(new Set(records.map((r) => r.map))).sort(),
    [records]
  );

  // Player-level sniper ownership & posture summary
  const playerMatrix = React.useMemo(() => {
    const byPlayer = new Map<
      string,
      {
        player: string;
        team: string;
        weapon: string;
        agents: Set<string>;
        rounds: number;
        pickups: number;
        aggEarly: number;
        wins: number;
        kills: number;
        econSum: number;
        callouts: Map<string, number>;
      }
    >();

    for (const r of records) {
      const k = `${r.teamName}::${r.playerName}::${r.weapon}`;
      const cur = byPlayer.get(k) ?? {
        player: r.playerName,
        team: r.teamName,
        weapon: r.weapon,
        agents: new Set<string>(),
        rounds: 0,
        pickups: 0,
        aggEarly: 0,
        wins: 0,
        kills: 0,
        econSum: 0,
        callouts: new Map<string, number>(),
      };
      cur.agents.add(r.agent.toUpperCase());
      cur.rounds += 1;
      if (r.acquisition === "pickup") cur.pickups += 1;
      if (r.earlyPosture === "Aggressive Forward") cur.aggEarly += 1;
      if (r.wonRound) cur.wins += 1;
      cur.kills += r.kills;
      cur.econSum += r.teamEconomyTotal;
      const winPos = r.windows[bucket] ?? Object.values(r.windows)[0];
      if (winPos?.callout) {
        cur.callouts.set(winPos.callout, (cur.callouts.get(winPos.callout) ?? 0) + 1);
      }
      byPlayer.set(k, cur);
    }

    return Array.from(byPlayer.values())
      .map((p) => {
        const topCallout =
          Array.from(p.callouts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N/A";
        return {
          ...p,
          agentsText: Array.from(p.agents).join(", "),
          aggPct: Math.round((p.aggEarly / p.rounds) * 100),
          winPct: Math.round((p.wins / p.rounds) * 100),
          avgEcon: Math.round(p.econSum / p.rounds),
          topCallout,
        };
      })
      .sort((a, b) => b.rounds - a.rounds);
  }, [records, bucket]);

  const aggCount = mapRecords.filter(
    (r) => (r.windows[bucket]?.posture ?? r.earlyPosture) === "Aggressive Forward"
  ).length;
  const aggPct = mapRecords.length ? Math.round((aggCount / mapRecords.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Time-Bucket Scrubber & Map Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#16222F]/70 border border-[rgba(236,232,225,0.12)] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] mr-1">
            MAP:
          </span>
          {(availableMaps.length > 0 ? availableMaps : ["ascent"]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSelectMap(m)}
              className={`px-2.5 py-1 text-[11px] font-display uppercase border cursor-pointer ${
                activeMap === m
                  ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
                  : "bg-[#0F1923] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5 text-[#00AEEF]" />
          <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] mr-1">
            ROUND CLOCK WINDOW:
          </span>
          {(["0-20s", "20-40s", "40s+"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBucket(b)}
              className={`px-2.5 py-1 text-xs font-mono-num border cursor-pointer ${
                bucket === b
                  ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
                  : "bg-[#0F1923] border-[rgba(236,232,225,0.15)] text-[#ECE8E1]"
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sniper Positioning Map */}
        <div className="lg:col-span-6 space-y-2">
          <TacticalMapSvg
            mapName={activeMap}
            weaponRecords={mapRecords}
            timeWindow={bucket}
            mode="operator"
          />
          <div className="flex items-center justify-between text-[11px] font-mono-num text-[#8B97A4] px-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#FF4655] inline-block rotate-45" />
              Aggressive Forward ({aggPct}%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#00AEEF] inline-block rotate-45" />
              Passive Anchor ({100 - aggPct}%)
            </span>
          </div>
        </div>

        {/* Player Ownership & Economy Trigger Matrix */}
        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <StatMini
              label="Weapon Rounds"
              value={`${records.length}`}
              sub={
                totalSampledRounds > 0
                  ? `${((records.length / totalSampledRounds) * 100).toFixed(1)}% possession rate`
                  : "filtered slice"
              }
            />
            <StatMini
              label={`${bucket} Forward`}
              value={`${aggPct}%`}
              sub={`${aggCount}/${mapRecords.length} on ${activeMap.toUpperCase()}`}
              accent="#FF4655"
            />
            <StatMini
              label="Mid-Round Pickups"
              value={`${records.filter((r) => r.acquisition === "pickup").length}`}
              sub="Possession shifts"
              accent="#00AEEF"
            />
          </div>

          <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer overflow-x-auto">
            <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] mb-3 flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-[#FF4655]" />
              Player Sniper & Heavy Ownership Matrix ({bucket})
            </h3>

            {playerMatrix.length === 0 ? (
              <p className="text-xs text-[#8B97A4]">
                No Operator, Odin, or Outlaw rounds match the current filters.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[rgba(236,232,225,0.12)] text-[10px] font-display uppercase tracking-wider text-[#8B97A4]">
                    <th className="py-2 pr-2">Player (Team)</th>
                    <th className="py-2 px-2">Weapon</th>
                    <th className="py-2 px-2 text-right">Rnds</th>
                    <th className="py-2 px-2 text-right">Fwd%</th>
                    <th className="py-2 px-2 text-right">Win%</th>
                    <th className="py-2 px-2">Primary Zone</th>
                    <th className="py-2 pl-2 text-right">Avg Team $</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-[rgba(236,232,225,0.06)]">
                  {playerMatrix.slice(0, 12).map((row) => (
                    <tr key={`${row.team}-${row.player}-${row.weapon}`} className="hover:bg-[#1B2938]/70">
                      <td className="py-2 pr-2 font-sans">
                        <div className="font-semibold text-[#ECE8E1]">{row.player}</div>
                        <div className="text-[10px] text-[#8B97A4]">
                          {row.team} · {row.agentsText}
                        </div>
                      </td>
                      <td className="py-2 px-2 uppercase text-[#FF4655] font-semibold">
                        {row.weapon}
                        {row.pickups > 0 && (
                          <span className="ml-1 text-[10px] text-[#00AEEF]">+{row.pickups}p</span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right text-[#ECE8E1]">{row.rounds}</td>
                      <td className="py-2 px-2 text-right text-[#F59E0B]">{row.aggPct}%</td>
                      <td className="py-2 px-2 text-right text-[#14B8A6]">{row.winPct}%</td>
                      <td className="py-2 px-2 font-sans text-[#ECE8E1]">{row.topCallout}</td>
                      <td className="py-2 pl-2 text-right text-[#8B97A4]">
                        ${row.avgEcon.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-[#0F1923] border border-[rgba(236,232,225,0.1)] p-3 flex items-center gap-2 text-xs text-[#8B97A4]">
            <TrendingUp className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <span>
              <strong className="text-[#ECE8E1]">+p</strong> indicates rounds where the player acquired the Operator/Odin/Outlaw mid-round via drop or enemy loot rather than round-start buy.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatMini({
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
    <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-3 hud-chamfer-sm">
      <div className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4]">{label}</div>
      <div className="text-xl font-mono-num font-bold mt-0.5" style={{ color: accent }}>
        {value}
      </div>
      <div className="text-[10px] text-[#8B97A4] mt-0.5">{sub}</div>
    </div>
  );
}
