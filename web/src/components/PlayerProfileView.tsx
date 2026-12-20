"use client";

import React from "react";
import { Crosshair, Flame, MapPin, Shield, Sparkles, UserCheck } from "lucide-react";
import { RealMapCanvas } from "./RealMapCanvas";
import {
  AGENT_COLORS,
  formatAgentName,
  getAgentIconUrl,
  getWeaponIconUrl,
  type MapTransformInfo,
} from "@/lib/assets";
import type {
  CompactUtilityCluster,
  GameMeta,
  PlayerStat,
  WeaponMastery,
  WeaponRecord,
} from "@/lib/types";

interface PlayerProfileViewProps {
  selectedPlayer: string;
  onSelectPlayer: (name: string) => void;
  allPlayerStats: PlayerStat[];
  allWeaponMastery: WeaponMastery[];
  allWeaponRecords: WeaponRecord[];
  allClusters: CompactUtilityCluster[];
  gamesMeta: GameMeta[];
  mapTransforms: Record<string, MapTransformInfo>;
  abilityManifest: Record<string, { icon: string }>;
  weaponManifest: Record<string, string>;
}

export function PlayerProfileView({
  selectedPlayer,
  onSelectPlayer,
  allPlayerStats,
  allWeaponMastery,
  allWeaponRecords,
  allClusters,
  gamesMeta,
  mapTransforms,
  abilityManifest,
  weaponManifest,
}: PlayerProfileViewProps) {
  const [search, setSearch] = React.useState("");
  const [focusMap, setFocusMap] = React.useState<string>("auto");

  // Unique player directory sorted by total kills
  const directory = React.useMemo(() => {
    const agg = new Map<
      string,
      { name: string; team: string; agent: string; kills: number; deaths: number; maps: number }
    >();
    for (const p of allPlayerStats) {
      const cur = agg.get(p.playerName) ?? {
        name: p.playerName,
        team: p.teamName,
        agent: p.agent,
        kills: 0,
        deaths: 0,
        maps: 0,
      };
      cur.kills += p.kills;
      cur.deaths += p.deaths;
      cur.maps += 1;
      cur.team = p.teamName;
      cur.agent = p.agent;
      agg.set(p.playerName, cur);
    }
    return Array.from(agg.values()).sort((a, b) => b.kills - a.kills);
  }, [allPlayerStats]);

  const activeName = React.useMemo(() => {
    if (selectedPlayer && directory.some((d) => d.name === selectedPlayer)) {
      return selectedPlayer;
    }
    return directory[0]?.name ?? "";
  }, [selectedPlayer, directory]);

  const filteredDirectory = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return directory;
    return directory.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.team.toLowerCase().includes(q) ||
        d.agent.toLowerCase().includes(q)
    );
  }, [directory, search]);

  const pRows = React.useMemo(
    () => allPlayerStats.filter((p) => p.playerName === activeName),
    [allPlayerStats, activeName]
  );

  const pTotals = React.useMemo(() => {
    let rounds = 0,
      kills = 0,
      deaths = 0,
      assists = 0,
      hs = 0,
      dmg = 0,
      fk = 0,
      fd = 0,
      opK = 0;
    const agentCounts = new Map<string, number>();
    let teamName = "";
    for (const r of pRows) {
      teamName = r.teamName;
      rounds += r.roundsPlayed;
      kills += r.kills;
      deaths += r.deaths;
      assists += r.assists;
      hs += r.headshots;
      dmg += r.damageDealt;
      fk += r.firstKills;
      fd += r.firstDeaths;
      opK += r.opKills;
      agentCounts.set(r.agent, (agentCounts.get(r.agent) ?? 0) + 1);
    }
    const agentsSorted = Array.from(agentCounts.entries()).sort((a, b) => b[1] - a[1]);
    return {
      teamName,
      maps: pRows.length,
      rounds,
      kills,
      deaths,
      assists,
      kd: (kills / Math.max(1, deaths)).toFixed(2),
      adr: Math.round(dmg / Math.max(1, rounds)),
      hsPct: Math.round((hs / Math.max(1, kills)) * 100),
      fk,
      fd,
      opK,
      mainAgent: agentsSorted[0]?.[0] ?? "jett",
      agentsSorted,
    };
  }, [pRows]);

  const pWeapons = React.useMemo(() => {
    const byW = new Map<
      string,
      { weapon: string; kills: number; damage: number; hits: number; headshots: number }
    >();
    for (const m of allWeaponMastery) {
      if (m.playerName !== activeName) continue;
      const cur = byW.get(m.weapon) ?? {
        weapon: m.weapon,
        kills: 0,
        damage: 0,
        hits: 0,
        headshots: 0,
      };
      cur.kills += m.kills;
      cur.damage += m.damage;
      cur.hits += m.hits;
      cur.headshots += m.headshots;
      byW.set(m.weapon, cur);
    }
    return Array.from(byW.values())
      .map((w) => ({
        ...w,
        hsPct: w.hits > 0 ? Math.round((w.headshots / w.hits) * 100) : 0,
      }))
      .sort((a, b) => b.kills - a.kills || b.damage - a.damage)
      .slice(0, 6);
  }, [allWeaponMastery, activeName]);

  const pMapBreakdown = React.useMemo(() => {
    const byM = new Map<
      string,
      { map: string; games: number; kills: number; deaths: number; dmg: number; rounds: number; agents: Set<string> }
    >();
    for (const r of pRows) {
      const cur = byM.get(r.map) ?? {
        map: r.map,
        games: 0,
        kills: 0,
        deaths: 0,
        dmg: 0,
        rounds: 0,
        agents: new Set<string>(),
      };
      cur.games += 1;
      cur.kills += r.kills;
      cur.deaths += r.deaths;
      cur.dmg += r.damageDealt;
      cur.rounds += r.roundsPlayed;
      cur.agents.add(r.agent);
      byM.set(r.map, cur);
    }
    return Array.from(byM.values())
      .map((m) => ({
        ...m,
        kd: (m.kills / Math.max(1, m.deaths)).toFixed(2),
        adr: Math.round(m.dmg / Math.max(1, m.rounds)),
      }))
      .sort((a, b) => b.games - a.games);
  }, [pRows]);

  const pClusters = React.useMemo(
    () => allClusters.filter((c) => c.p === activeName),
    [allClusters, activeName]
  );

  const pOpRecords = React.useMemo(
    () => allWeaponRecords.filter((r) => r.playerName === activeName),
    [allWeaponRecords, activeName]
  );

  const activeMapName = React.useMemo(() => {
    if (focusMap !== "auto") return focusMap;
    return pMapBreakdown[0]?.map ?? "ascent";
  }, [focusMap, pMapBreakdown]);

  const mapFilteredClusters = React.useMemo(
    () => pClusters.filter((c) => gamesMeta[c.gi]?.map === activeMapName),
    [pClusters, gamesMeta, activeMapName]
  );

  const scoutingVerdict = React.useMemo(() => {
    if (!activeName) return "";
    const topWeapon = pWeapons[0];
    const opRate = pTotals.rounds > 0 ? Math.round((pOpRecords.length / pTotals.rounds) * 100) : 0;
    const aggOp = pOpRecords.filter((r) => r.earlyPosture === "Aggressive Forward").length;
    const aggOpPct = pOpRecords.length > 0 ? Math.round((aggOp / pOpRecords.length) * 100) : 0;
    const fkRatio = pTotals.fk > pTotals.fd ? "positive opening duelist" : "disciplined trader/anchor";
    return `${activeName} (${pTotals.teamName}) averages ${pTotals.adr} ADR and ${pTotals.kd} K/D across ${pTotals.maps} indexed maps, acting as a ${fkRatio} (${pTotals.fk} FK / ${pTotals.fd} FD). ${
      topWeapon
        ? `Top weapon is ${topWeapon.weapon.toUpperCase()} (${topWeapon.kills} kills, ${topWeapon.hsPct}% HS). `
        : ""
    }${
      pOpRecords.length > 0
        ? `Fields Operator/Heavy weapons in ${opRate}% of rounds, taking early 0–20s forward peeks ${aggOpPct}% of the time.`
        : "Primarily plays rifle/utility setups without heavy sniper reliance."
    }`;
  }, [activeName, pTotals, pWeapons, pOpRecords]);

  const accentColor = AGENT_COLORS[pTotals.mainAgent] ?? "#00AEEF";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Directory: Search & Click Any Player */}
      <aside className="lg:col-span-3 bg-[#16222F]/90 border border-[rgba(236,232,225,0.12)] rounded-md p-3 space-y-2.5 lg:sticky lg:top-20">
        <div className="text-xs font-display uppercase tracking-widest text-[#00AEEF] flex items-center gap-1.5">
          <UserCheck className="w-4 h-4" />
          Player Directory ({directory.length})
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search player, team, agent..."
          className="w-full bg-[#0B131B] border border-[rgba(236,232,225,0.16)] rounded-sm px-2.5 py-1.5 text-xs text-[#ECE8E1] focus:outline-none focus:border-[#00AEEF]"
        />
        <div className="max-h-[540px] overflow-y-auto space-y-1 pr-1">
          {filteredDirectory.map((d) => {
            const isSel = d.name === activeName;
            return (
              <button
                key={`${d.team}-${d.name}`}
                type="button"
                onClick={() => {
                  onSelectPlayer(d.name);
                  setFocusMap("auto");
                }}
                className={`w-full text-left px-2.5 py-2 rounded-sm border flex items-center justify-between gap-2 cursor-pointer transition ${
                  isSel
                    ? "bg-[#1B2D3E] border-[#00AEEF]"
                    : "bg-[#0F1923]/80 border-transparent hover:border-[rgba(236,232,225,0.18)]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={getAgentIconUrl(d.agent)}
                    alt={d.agent}
                    className="w-7 h-7 rounded-full border border-[rgba(236,232,225,0.2)] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#ECE8E1] truncate">{d.name}</div>
                    <div className="text-[10px] text-[#8B97A4] truncate">{d.team}</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono-num text-[#14B8A6] shrink-0">
                  {(d.kills / Math.max(1, d.deaths)).toFixed(2)}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Player Dossier */}
      <div className="lg:col-span-9 space-y-5">
        {/* Hero Banner */}
        <div
          style={{ borderTopColor: accentColor }}
          className="bg-gradient-to-r from-[#16222F] via-[#1B2A3A] to-[#121D28] border border-[rgba(236,232,225,0.14)] border-t-4 rounded-md p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={getAgentIconUrl(pTotals.mainAgent)}
                alt={pTotals.mainAgent}
                style={{ borderColor: accentColor }}
                className="w-16 h-16 rounded-full border-2 object-cover shadow-xl"
              />
              <div>
                <div className="text-xs font-display uppercase tracking-widest text-[#00AEEF]">
                  {pTotals.teamName} · {pTotals.maps} Indexed Maps ({pTotals.rounds} Rounds)
                </div>
                <h2 className="text-2xl font-display uppercase font-bold text-[#ECE8E1]">
                  {activeName}
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {pTotals.agentsSorted.map(([ag, cnt]) => (
                    <span
                      key={ag}
                      className="inline-flex items-center gap-1 bg-[#0B131B] border border-[rgba(236,232,225,0.14)] px-2 py-0.5 rounded-full text-[11px] text-[#ECE8E1]"
                    >
                      <img src={getAgentIconUrl(ag)} alt={ag} className="w-4 h-4 rounded-full" />
                      {formatAgentName(ag)} ({cnt})
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 text-center font-mono-num">
              <BigStat label="K/D" value={pTotals.kd} color="#14B8A6" />
              <BigStat label="ADR" value={`${pTotals.adr}`} color="#ECE8E1" />
              <BigStat label="HS%" value={`${pTotals.hsPct}%`} color="#00AEEF" />
              <BigStat label="FK / FD" value={`${pTotals.fk}/${pTotals.fd}`} color="#F59E0B" />
            </div>
          </div>

          {/* Plain-English AI Scouting Summary */}
          <div className="bg-[#0B131B]/85 border border-[rgba(236,232,225,0.1)] rounded-sm p-3 flex items-start gap-2.5 text-xs text-[#ECE8E1]/90 leading-relaxed">
            <Sparkles className="w-4 h-4 text-[#00AEEF] shrink-0 mt-0.5" />
            <span>{scoutingVerdict}</span>
          </div>
        </div>

        {/* Signature Weapons with Official Weapon PNG Silhouettes */}
        <div className="bg-[#16222F] border border-[rgba(236,232,225,0.13)] rounded-md p-4 space-y-3">
          <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-[#FF4655]" />
            Signature Weapons ({activeName})
          </h3>
          {pWeapons.length === 0 ? (
            <p className="text-xs text-[#8B97A4]">No weapon breakdown available.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {pWeapons.map((w) => {
                const wImg = getWeaponIconUrl(w.weapon, weaponManifest);
                return (
                  <div
                    key={w.weapon}
                    className="bg-[#0B131B] border border-[rgba(236,232,225,0.12)] rounded-sm p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="text-[11px] font-display uppercase font-bold text-[#FF4655]">
                      {w.weapon}
                    </div>
                    {wImg && (
                      <div className="h-9 flex items-center justify-center">
                        <img
                          src={wImg}
                          alt={w.weapon}
                          className="max-h-8 w-auto object-contain opacity-90"
                        />
                      </div>
                    )}
                    <div className="font-mono-num text-[11px] text-[#ECE8E1] space-y-0.5">
                      <div>
                        <strong>{w.kills}</strong> kills ·{" "}
                        <span className="text-[#00AEEF]">{w.hsPct}% HS</span>
                      </div>
                      <div className="text-[10px] text-[#8B97A4]">
                        {w.damage.toLocaleString()} dmg
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Map-by-Map Breakdown + Individual Player Map Radar */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 bg-[#16222F] border border-[rgba(236,232,225,0.13)] rounded-md p-4 space-y-2.5">
            <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
              Performance by Map (Click to View Radar)
            </h3>
            <div className="space-y-2">
              {pMapBreakdown.map((m) => {
                const active = activeMapName === m.map;
                return (
                  <button
                    key={m.map}
                    type="button"
                    onClick={() => setFocusMap(m.map)}
                    className={`w-full text-left px-3 py-2.5 rounded-sm border flex items-center justify-between cursor-pointer transition ${
                      active
                        ? "bg-[#1B2D3E] border-[#FF4655]"
                        : "bg-[#0B131B] border-[rgba(236,232,225,0.1)] hover:border-[rgba(236,232,225,0.25)]"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-display uppercase font-bold text-[#ECE8E1]">
                        {m.map} ({m.games}g)
                      </div>
                      <div className="text-[10px] text-[#8B97A4]">
                        {Array.from(m.agents).map(formatAgentName).join(", ")}
                      </div>
                    </div>
                    <div className="text-right font-mono-num text-xs">
                      <div className="text-[#14B8A6] font-bold">{m.kd} K/D</div>
                      <div className="text-[10px] text-[#8B97A4]">{m.adr} ADR</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-7 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#8B97A4] px-1">
              <span className="flex items-center gap-1.5 font-display uppercase text-[#ECE8E1]">
                <MapPin className="w-3.5 h-3.5 text-[#00AEEF]" />
                {activeName}&apos;s Utility Placements on {activeMapName.toUpperCase()}
              </span>
              <span className="font-mono-num">{mapFilteredClusters.length} clusters</span>
            </div>
            <RealMapCanvas
              mapName={activeMapName}
              callouts={mapTransforms[activeMapName]?.callouts ?? []}
              clusters={mapFilteredClusters}
              abilityManifest={abilityManifest}
              mode="utility"
              maxPins={22}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function BigStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-[#0B131B]/80 border border-[rgba(236,232,225,0.12)] rounded-sm px-3 py-2">
      <div className="text-lg font-bold" style={{ color }}>
        {value}
      </div>
      <div className="text-[10px] text-[#8B97A4] uppercase">{label}</div>
    </div>
  );
}
