"use client";

import React from "react";
import { Crosshair, Timer } from "lucide-react";
import { RealMapCanvas } from "./RealMapCanvas";
import { formatAgentName, getAgentIconUrl, type MapTransformInfo } from "@/lib/assets";
import type { FilterState, WeaponRecord } from "@/lib/types";

interface OperatorProfilerViewProps {
  filters: FilterState;
  onSelectMap: (m: string) => void;
  records: WeaponRecord[];
  mapTransforms: Record<string, MapTransformInfo>;
  totalSampledRounds: number;
}

export function OperatorProfilerView({
  filters,
  onSelectMap,
  records,
  mapTransforms,
  totalSampledRounds,
}: OperatorProfilerViewProps) {
  const [bucket, setBucket] = React.useState<"0-20s" | "20-40s" | "40s+">("0-20s");
  const [selectedWeapon, setSelectedWeapon] = React.useState<WeaponRecord | null>(null);

  const activeMap = React.useMemo(() => {
    if (filters.map !== "all") return filters.map;
    const counts = new Map<string, number>();
    for (const r of records) counts.set(r.map, (counts.get(r.map) ?? 0) + 1);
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

  const playerMatrix = React.useMemo(() => {
    const byPlayer = new Map<
      string,
      {
        player: string;
        team: string;
        weapon: string;
        mainAgent: string;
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
        mainAgent: r.agent,
        rounds: 0,
        pickups: 0,
        aggEarly: 0,
        wins: 0,
        kills: 0,
        econSum: 0,
        callouts: new Map<string, number>(),
      };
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(availableMaps.length > 0 ? availableMaps : ["ascent"]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setSelectedWeapon(null);
                onSelectMap(m);
              }}
              className={`px-3 py-1 text-xs font-display uppercase rounded-sm border cursor-pointer ${
                activeMap === m
                  ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
                  : "bg-[#16222F] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5 text-[#00AEEF]" />
          {(["0-20s", "20-40s", "40s+"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBucket(b)}
              className={`px-2.5 py-1 text-xs font-mono-num rounded-sm border cursor-pointer ${
                bucket === b
                  ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
                  : "bg-[#16222F] border-[rgba(236,232,225,0.14)] text-[#ECE8E1]"
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-2">
          <RealMapCanvas
            mapName={activeMap}
            callouts={mapTransforms[activeMap]?.callouts ?? []}
            weaponRecords={mapRecords}
            timeWindow={bucket}
            selectedWeapon={selectedWeapon}
            onSelectWeapon={setSelectedWeapon}
            mode="operator"
          />
          <div className="flex items-center justify-between text-xs text-[#8B97A4] px-1">
            <span>
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#FF4655] mr-1.5" />
              Aggressive Forward ({aggPct}%)
            </span>
            <span>
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#00AEEF] mr-1.5" />
              Passive Anchor ({100 - aggPct}%)
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          {selectedWeapon && (
            <div className="bg-[#16222F] border border-[#00AEEF]/40 rounded-sm p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={getAgentIconUrl(selectedWeapon.agent)}
                  alt={selectedWeapon.agent}
                  className="w-10 h-10 rounded-full border-2 border-[#FF4655]"
                />
                <div>
                  <div className="text-sm font-display uppercase font-bold text-[#ECE8E1]">
                    {selectedWeapon.playerName} · {selectedWeapon.weapon.toUpperCase()}
                  </div>
                  <div className="text-xs text-[#8B97A4]">
                    {selectedWeapon.matchup} · Round {selectedWeapon.roundNumber} ·{" "}
                    {selectedWeapon.windows[bucket]?.callout ?? selectedWeapon.earlyCallout}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono-num text-xs">
                <div className="text-[#14B8A6] font-bold">
                  {selectedWeapon.wonRound ? "WON ROUND" : "LOST ROUND"}
                </div>
                <div className="text-[#8B97A4]">
                  {selectedWeapon.kills} kills · ${selectedWeapon.teamEconomyTotal.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 overflow-x-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-[#FF4655]" />
                Sniper & Heavy Ownership ({totalSampledRounds} rounds)
              </h3>
              <span className="text-xs font-mono-num text-[#8B97A4]">
                {records.length} weapon rounds
              </span>
            </div>

            {playerMatrix.length === 0 ? (
              <p className="text-xs text-[#8B97A4]">
                No Operator, Odin, or Outlaw rounds match the current filters.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[rgba(236,232,225,0.12)] text-[10px] font-display uppercase text-[#8B97A4]">
                    <th className="py-2 pr-2">Player</th>
                    <th className="py-2 px-2">Weapon</th>
                    <th className="py-2 px-2 text-right">Rnds</th>
                    <th className="py-2 px-2 text-right">Fwd%</th>
                    <th className="py-2 px-2 text-right">Win%</th>
                    <th className="py-2 px-2">Primary Zone</th>
                    <th className="py-2 pl-2 text-right">Avg Econ</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-[rgba(236,232,225,0.06)]">
                  {playerMatrix.slice(0, 10).map((row) => (
                    <tr key={`${row.team}-${row.player}-${row.weapon}`} className="hover:bg-[#1B2938]/60">
                      <td className="py-2 pr-2 font-sans">
                        <div className="flex items-center gap-2">
                          <img
                            src={getAgentIconUrl(row.mainAgent)}
                            alt={row.mainAgent}
                            className="w-6 h-6 rounded-full"
                          />
                          <div>
                            <div className="font-semibold text-[#ECE8E1]">{row.player}</div>
                            <div className="text-[10px] text-[#8B97A4]">
                              {row.team} · {formatAgentName(row.mainAgent)}
                            </div>
                          </div>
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
        </div>
      </div>
    </div>
  );
}
