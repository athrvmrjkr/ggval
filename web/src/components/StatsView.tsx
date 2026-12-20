"use client";

import React from "react";
import { Award, Crosshair, Crown, Shield, Swords } from "lucide-react";
import { AGENT_COLORS, formatAgentName, getAgentIconUrl, getWeaponIconUrl } from "@/lib/assets";
import type { PlayerStat, TeamStat, WeaponMastery, WeaponRecord } from "@/lib/types";

interface StatsViewProps {
  teamStats: TeamStat[];
  playerStats: PlayerStat[];
  weaponRecords: WeaponRecord[];
  weaponMastery: WeaponMastery[];
  weaponManifest: Record<string, string>;
  onInspectPlayer?: (playerName: string) => void;
}

export function StatsView({
  teamStats,
  playerStats,
  weaponRecords,
  weaponMastery,
  weaponManifest,
  onInspectPlayer,
}: StatsViewProps) {
  const [subTab, setSubTab] = React.useState<"players" | "agents" | "weapons">("players");
  const [selectedGun, setSelectedGun] = React.useState<string>("all");

  const teamTotals = React.useMemo(() => {
    let rounds = 0,
      wins = 0,
      atkR = 0,
      atkW = 0,
      defR = 0,
      defW = 0,
      ppAtkR = 0,
      ppAtkW = 0,
      ppDefR = 0,
      ppDefW = 0,
      firstBloods = 0;

    for (const s of teamStats) {
      rounds += s.roundsPlayed;
      wins += s.roundsWon;
      atkR += s.attackRounds;
      atkW += s.attackWins;
      defR += s.defenseRounds;
      defW += s.defenseWins;
      ppAtkR += s.postPlantAttackRounds;
      ppAtkW += s.postPlantAttackWins;
      ppDefR += s.postPlantDefenseRounds;
      ppDefW += s.postPlantDefenseWins;
      firstBloods += s.firstBloods;
    }

    const opR = weaponRecords.length;
    const opW = weaponRecords.filter((w) => w.wonRound).length;
    const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");

    return {
      maps: teamStats.length,
      rounds,
      winPct: pct(wins, rounds),
      atkPct: pct(atkW, atkR),
      defPct: pct(defW, defR),
      ppAtkPct: pct(ppAtkW, ppAtkR),
      ppDefPct: pct(ppDefW, ppDefR),
      fbPct: pct(firstBloods, rounds),
      opPct: pct(opW, opR),
      opR,
    };
  }, [teamStats, weaponRecords]);

  // Player Cards aggregation
  const playerBoard = React.useMemo(() => {
    const byPlayer = new Map<
      string,
      {
        playerName: string;
        teamName: string;
        agents: Set<string>;
        mainAgent: string;
        maps: number;
        rounds: number;
        kills: number;
        deaths: number;
        assists: number;
        headshots: number;
        damage: number;
        fk: number;
        fd: number;
        opKills: number;
      }
    >();

    for (const p of playerStats) {
      const key = `${p.teamName}::${p.playerName}`;
      const cur = byPlayer.get(key) ?? {
        playerName: p.playerName,
        teamName: p.teamName,
        agents: new Set<string>(),
        mainAgent: p.agent,
        maps: 0,
        rounds: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        headshots: 0,
        damage: 0,
        fk: 0,
        fd: 0,
        opKills: 0,
      };
      cur.agents.add(p.agent);
      cur.maps += 1;
      cur.rounds += p.roundsPlayed;
      cur.kills += p.kills;
      cur.deaths += p.deaths;
      cur.assists += p.assists;
      cur.headshots += p.headshots;
      cur.damage += p.damageDealt;
      cur.fk += p.firstKills;
      cur.fd += p.firstDeaths;
      cur.opKills += p.opKills;
      byPlayer.set(key, cur);
    }

    return Array.from(byPlayer.values())
      .map((p) => ({
        ...p,
        kd: (p.kills / Math.max(1, p.deaths)).toFixed(2),
        adr: Math.round(p.damage / Math.max(1, p.rounds)),
        hsPct: Math.round((p.headshots / Math.max(1, p.kills)) * 100),
      }))
      .sort((a, b) => Number(b.kd) - Number(a.kd));
  }, [playerStats]);

  // Agent Cards + Map-wise Agent Matrix
  const agentStats = React.useMemo(() => {
    const byAgent = new Map<
      string,
      { agent: string; picks: number; kills: number; deaths: number; fk: number; maps: Map<string, number> }
    >();
    for (const p of playerStats) {
      const cur = byAgent.get(p.agent) ?? {
        agent: p.agent,
        picks: 0,
        kills: 0,
        deaths: 0,
        fk: 0,
        maps: new Map<string, number>(),
      };
      cur.picks += 1;
      cur.kills += p.kills;
      cur.deaths += p.deaths;
      cur.fk += p.firstKills;
      cur.maps.set(p.map, (cur.maps.get(p.map) ?? 0) + 1);
      byAgent.set(p.agent, cur);
    }
    return Array.from(byAgent.values()).sort((a, b) => b.picks - a.picks);
  }, [playerStats]);

  // Map-wise top agents
  const mapAgentMatrix = React.useMemo(() => {
    const byMap = new Map<string, Map<string, number>>();
    for (const p of playerStats) {
      const mm = byMap.get(p.map) ?? new Map<string, number>();
      mm.set(p.agent, (mm.get(p.agent) ?? 0) + 1);
      byMap.set(p.map, mm);
    }
    return Array.from(byMap.entries())
      .map(([map, agMap]) => ({
        map,
        topAgents: Array.from(agMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6),
      }))
      .sort((a, b) => a.map.localeCompare(b.map));
  }, [playerStats]);

  // All-Gun Mastery + Best Player Per Weapon
  const gunAggregated = React.useMemo(() => {
    const byPlayerGun = new Map<
      string,
      {
        weapon: string;
        playerName: string;
        teamName: string;
        agent: string;
        kills: number;
        damage: number;
        hits: number;
        headshots: number;
      }
    >();

    for (const m of weaponMastery) {
      const key = `${m.weapon}::${m.teamName}::${m.playerName}`;
      const cur = byPlayerGun.get(key) ?? {
        weapon: m.weapon,
        playerName: m.playerName,
        teamName: m.teamName,
        agent: m.agent,
        kills: 0,
        damage: 0,
        hits: 0,
        headshots: 0,
      };
      cur.kills += m.kills;
      cur.damage += m.damage;
      cur.hits += m.hits;
      cur.headshots += m.headshots;
      byPlayerGun.set(key, cur);
    }

    const rows = Array.from(byPlayerGun.values()).map((r) => ({
      ...r,
      hsPct: r.hits > 0 ? Math.round((r.headshots / r.hits) * 100) : 0,
    }));

    // Find #1 Best Player per Weapon
    const bestByWeapon = new Map<string, (typeof rows)[number] & { totalKillsForGun: number }>();
    const totalByWeapon = new Map<string, number>();
    for (const r of rows) {
      totalByWeapon.set(r.weapon, (totalByWeapon.get(r.weapon) ?? 0) + r.kills);
    }

    for (const r of rows) {
      const prev = bestByWeapon.get(r.weapon);
      if (!prev || r.kills > prev.kills || (r.kills === prev.kills && r.damage > prev.damage)) {
        bestByWeapon.set(r.weapon, {
          ...r,
          totalKillsForGun: totalByWeapon.get(r.weapon) ?? r.kills,
        });
      }
    }

    const bestCards = Array.from(bestByWeapon.values()).sort(
      (a, b) => b.totalKillsForGun - a.totalKillsForGun
    );

    const gunList = bestCards.map((b) => b.weapon);
    const tableRows = (selectedGun === "all" ? rows : rows.filter((r) => r.weapon === selectedGun))
      .sort((a, b) => b.kills - a.kills || b.damage - a.damage)
      .slice(0, 40);

    return { bestCards, gunList, tableRows };
  }, [weaponMastery, selectedGun]);

  return (
    <div className="space-y-5">
      {/* 4 Clean Team Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricCard
          icon={<Award className="w-4 h-4 text-[#14B8A6]" />}
          label="Round Win Rate"
          value={teamTotals.winPct}
          detail={`Attack ${teamTotals.atkPct} · Defense ${teamTotals.defPct} (${teamTotals.maps} maps)`}
        />
        <MetricCard
          icon={<Swords className="w-4 h-4 text-[#FF4655]" />}
          label="Post-Plant Conversion"
          value={teamTotals.ppAtkPct}
          detail={`Defense Retake Win: ${teamTotals.ppDefPct}`}
        />
        <MetricCard
          icon={<Shield className="w-4 h-4 text-[#00AEEF]" />}
          label="Opening Duel (First Blood)"
          value={teamTotals.fbPct}
          detail={`${teamTotals.rounds} rounds sampled`}
        />
        <MetricCard
          icon={<Crosshair className="w-4 h-4 text-[#F59E0B]" />}
          label="Operator / Heavy Win %"
          value={teamTotals.opPct}
          detail={`${teamTotals.opR} rounds with Op / Odin / Outlaw`}
        />
      </div>

      {/* Sub-navigation: Player Cards / Agent & Map Breakdown / All-Gun Mastery */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(236,232,225,0.1)] pb-2.5">
        {[
          { id: "players", label: `Player Cards (${playerBoard.length})` },
          { id: "agents", label: `Agent & Map Breakdown (${agentStats.length})` },
          { id: "weapons", label: `All-Gun Mastery & Best Players (${gunAggregated.bestCards.length} guns)` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3.5 py-1.5 text-xs font-display uppercase rounded-sm border cursor-pointer transition ${
              subTab === t.id
                ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
                : "bg-[#16222F] border-[rgba(236,232,225,0.14)] text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PLAYER CARDS */}
      {subTab === "players" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {playerBoard.slice(0, 24).map((p) => {
            const col = AGENT_COLORS[p.mainAgent] ?? "#00AEEF";
            return (
              <button
                key={`${p.teamName}-${p.playerName}`}
                type="button"
                onClick={() => onInspectPlayer?.(p.playerName)}
                className="text-left bg-[#16222F] hover:bg-[#1B2A3B] border border-[rgba(236,232,225,0.13)] hover:border-[#00AEEF]/60 rounded-md p-4 space-y-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={getAgentIconUrl(p.mainAgent)}
                      alt={p.mainAgent}
                      style={{ borderColor: col }}
                      className="w-11 h-11 rounded-full border-2 object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-display uppercase font-bold text-[#ECE8E1] truncate">
                        {p.playerName}
                      </div>
                      <div className="text-[11px] text-[#8B97A4] truncate">
                        {p.teamName} · {p.maps} maps
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-base font-bold text-[#14B8A6]">{p.kd}</div>
                    <div className="text-[10px] text-[#8B97A4]">K/D</div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5 bg-[#0F1923] p-2 rounded-sm text-center font-mono-num">
                  <div>
                    <div className="text-xs font-bold text-[#ECE8E1]">{p.adr}</div>
                    <div className="text-[9px] text-[#8B97A4]">ADR</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#00AEEF]">{p.hsPct}%</div>
                    <div className="text-[9px] text-[#8B97A4]">HS%</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F59E0B]">
                      {p.fk}/{p.fd}
                    </div>
                    <div className="text-[9px] text-[#8B97A4]">FK/FD</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#FF4655]">{p.opKills}</div>
                    <div className="text-[9px] text-[#8B97A4]">OP K</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#8B97A4]">
                  <span className="font-mono-num">
                    {p.kills}K / {p.deaths}D / {p.assists}A
                  </span>
                  <div className="flex items-center gap-1">
                    {Array.from(p.agents)
                      .slice(0, 4)
                      .map((ag) => (
                        <img
                          key={ag}
                          src={getAgentIconUrl(ag)}
                          alt={ag}
                          title={formatAgentName(ag)}
                          className="w-5 h-5 rounded-full border border-[rgba(236,232,225,0.2)]"
                        />
                      ))}
                  </div>
                </div>
                <div className="text-[10px] font-display uppercase tracking-wider text-[#00AEEF]">
                  Click to open full Player Dossier →
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 2: AGENT CARDS & MAP-WISE AGENT MATRIX */}
      {subTab === "agents" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {agentStats.map((ag) => {
              const col = AGENT_COLORS[ag.agent] ?? "#00AEEF";
              const topMap = Array.from(ag.maps.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
              return (
                <div
                  key={ag.agent}
                  className="bg-[#16222F] border border-[rgba(236,232,225,0.13)] rounded-sm p-3 flex items-center gap-3"
                >
                  <img
                    src={getAgentIconUrl(ag.agent)}
                    alt={ag.agent}
                    style={{ borderColor: col }}
                    className="w-10 h-10 rounded-full border-2 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-display uppercase font-bold text-[#ECE8E1] truncate">
                      {formatAgentName(ag.agent)}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#14B8A6]">
                      {(ag.kills / Math.max(1, ag.deaths)).toFixed(2)} K/D · {ag.picks}x
                    </div>
                    <div className="text-[10px] text-[#8B97A4] truncate">
                      Top: {topMap?.toUpperCase() ?? "—"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Map-wise Agent Picks */}
          <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-3">
            <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
              Most Picked Agents by Map
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {mapAgentMatrix.map((row) => (
                <div
                  key={row.map}
                  className="bg-[#0F1923] border border-[rgba(236,232,225,0.1)] rounded-sm p-3 flex items-center justify-between gap-3"
                >
                  <span className="text-xs font-display uppercase font-bold text-[#FF4655] w-20 shrink-0">
                    {row.map}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    {row.topAgents.map(([ag, cnt]) => (
                      <div
                        key={ag}
                        className="flex items-center gap-1 bg-[#16222F] px-2 py-0.5 rounded-full border border-[rgba(236,232,225,0.12)]"
                      >
                        <img
                          src={getAgentIconUrl(ag)}
                          alt={ag}
                          className="w-4 h-4 rounded-full"
                        />
                        <span className="text-[10px] font-mono-num text-[#ECE8E1]">{cnt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALL-GUN MASTERY & BEST PLAYER PER WEAPON */}
      {subTab === "weapons" && (
        <div className="space-y-5">
          <div>
            <h3 className="text-xs font-display uppercase tracking-widest text-[#F59E0B] mb-2.5 flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              #1 Top Player Per Weapon (Click a Weapon to Filter)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {gunAggregated.bestCards.slice(0, 15).map((b) => {
                const active = selectedGun === b.weapon;
                const wImg = getWeaponIconUrl(b.weapon, weaponManifest);
                return (
                  <button
                    key={b.weapon}
                    type="button"
                    onClick={() => setSelectedGun(active ? "all" : b.weapon)}
                    className={`text-left p-3 rounded-md border transition cursor-pointer space-y-2 ${
                      active
                        ? "bg-[#FF4655]/15 border-[#FF4655]"
                        : "bg-[#16222F] border-[rgba(236,232,225,0.13)] hover:border-[rgba(236,232,225,0.3)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-display uppercase font-bold text-[#FF4655]">
                        {b.weapon}
                      </span>
                      <span className="text-[10px] font-mono-num text-[#F59E0B] flex items-center gap-0.5">
                        <Crown className="w-3 h-3" /> #1
                      </span>
                    </div>
                    {wImg && (
                      <div className="h-9 bg-[#0B131B]/70 rounded-sm flex items-center justify-center p-1.5">
                        <img
                          src={wImg}
                          alt={b.weapon}
                          className="max-h-7 w-auto object-contain opacity-95"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <img
                        src={getAgentIconUrl(b.agent)}
                        alt={b.agent}
                        className="w-7 h-7 rounded-full border border-[#F59E0B]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#ECE8E1] truncate">
                          {b.playerName}
                        </div>
                        <div className="text-[10px] text-[#8B97A4] truncate">{b.teamName}</div>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono-num text-[#14B8A6]">
                      {b.kills} kills · {b.hsPct}% HS · {b.damage.toLocaleString()} dmg
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
                Weapon Leaderboard ({selectedGun === "all" ? "All Weapons" : selectedGun.toUpperCase()})
              </h3>
              <select
                value={selectedGun}
                onChange={(e) => setSelectedGun(e.target.value)}
                className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-xs px-2.5 py-1 rounded-sm text-[#ECE8E1] uppercase"
              >
                <option value="all">All Weapons</option>
                {gunAggregated.gunList.map((g) => (
                  <option key={g} value={g}>
                    {g.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[rgba(236,232,225,0.12)] text-[10px] font-display uppercase text-[#8B97A4]">
                  <th className="py-2 pr-2">Player</th>
                  <th className="py-2 px-2">Weapon</th>
                  <th className="py-2 px-2 text-right">Kills</th>
                  <th className="py-2 px-2 text-right">Damage</th>
                  <th className="py-2 px-2 text-right">Hits</th>
                  <th className="py-2 pl-2 text-right">HS%</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-[rgba(236,232,225,0.06)]">
                {gunAggregated.tableRows.map((r, idx) => (
                  <tr key={`${r.weapon}-${r.teamName}-${r.playerName}-${idx}`} className="hover:bg-[#1B2938]/60">
                    <td className="py-2 pr-2 font-sans">
                      <div className="flex items-center gap-2">
                        <img src={getAgentIconUrl(r.agent)} alt={r.agent} className="w-6 h-6 rounded-full" />
                        <div>
                          <div className="font-semibold text-[#ECE8E1]">{r.playerName}</div>
                          <div className="text-[10px] text-[#8B97A4]">{r.teamName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-2 uppercase text-[#FF4655] font-semibold">{r.weapon}</td>
                    <td className="py-2 px-2 text-right font-bold text-[#ECE8E1]">{r.kills}</td>
                    <td className="py-2 px-2 text-right text-[#8B97A4]">{r.damage.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right text-[#8B97A4]">{r.hits}</td>
                    <td className="py-2 pl-2 text-right text-[#00AEEF]">{r.hsPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-1">
      <div className="flex items-center justify-between text-[11px] font-display uppercase tracking-wider text-[#8B97A4]">
        <span>{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-mono-num font-bold text-[#ECE8E1]">{value}</div>
      <div className="text-[11px] text-[#8B97A4]">{detail}</div>
    </div>
  );
}
