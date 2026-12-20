"use client";

import React from "react";
import { Award, Crosshair, Shield, Swords } from "lucide-react";
import { formatAgentName, getAgentIconUrl } from "@/lib/assets";
import type { PlayerStat, TeamStat, WeaponRecord } from "@/lib/types";

interface StatsViewProps {
  teamStats: TeamStat[];
  playerStats: PlayerStat[];
  weaponRecords: WeaponRecord[];
}

export function StatsView({ teamStats, playerStats, weaponRecords }: StatsViewProps) {
  const teamTotals = React.useMemo(() => {
    let rounds = 0;
    let wins = 0;
    let atkR = 0;
    let atkW = 0;
    let defR = 0;
    let defW = 0;
    let ppAtkR = 0;
    let ppAtkW = 0;
    let ppDefR = 0;
    let ppDefW = 0;
    let firstBloods = 0;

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

  // Aggregate Player Leaderboard across filtered games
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

  // Agent Pick & Performance Summary
  const agentStats = React.useMemo(() => {
    const byAgent = new Map<
      string,
      { agent: string; picks: number; kills: number; deaths: number; fk: number }
    >();
    for (const p of playerStats) {
      const cur = byAgent.get(p.agent) ?? {
        agent: p.agent,
        picks: 0,
        kills: 0,
        deaths: 0,
        fk: 0,
      };
      cur.picks += 1;
      cur.kills += p.kills;
      cur.deaths += p.deaths;
      cur.fk += p.firstKills;
      byAgent.set(p.agent, cur);
    }
    return Array.from(byAgent.values())
      .sort((a, b) => b.picks - a.picks)
      .slice(0, 10);
  }, [playerStats]);

  return (
    <div className="space-y-5">
      {/* 4 Clean Team Performance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          detail={`Retake Success on Defense: ${teamTotals.ppDefPct}`}
        />
        <MetricCard
          icon={<Shield className="w-4 h-4 text-[#00AEEF]" />}
          label="Opening Duel (First Blood)"
          value={teamTotals.fbPct}
          detail={`Across ${teamTotals.rounds} total rounds`}
        />
        <MetricCard
          icon={<Crosshair className="w-4 h-4 text-[#F59E0B]" />}
          label="Operator / Heavy Win %"
          value={teamTotals.opPct}
          detail={`${teamTotals.opR} rounds with Op / Odin / Outlaw`}
        />
      </div>

      {/* Agent Pick Frequency Strip with Real Agent Faces */}
      {agentStats.length > 0 && (
        <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-3">
          <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
            Most Played Agents (Filtered Scope)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
            {agentStats.map((ag) => (
              <div
                key={ag.agent}
                className="bg-[#0F1923] border border-[rgba(236,232,225,0.1)] rounded-sm p-2.5 flex flex-col items-center text-center gap-1.5"
              >
                <img
                  src={getAgentIconUrl(ag.agent)}
                  alt={ag.agent}
                  className="w-11 h-11 rounded-full border border-[rgba(236,232,225,0.25)]"
                />
                <div className="text-xs font-display uppercase font-bold text-[#ECE8E1]">
                  {formatAgentName(ag.agent)}
                </div>
                <div className="text-[11px] font-mono-num text-[#8B97A4]">
                  {ag.picks} maps · {(ag.kills / Math.max(1, ag.deaths)).toFixed(2)} K/D
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Player Leaderboard */}
      <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 overflow-x-auto">
        <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] mb-3">
          Player Match Performance Leaderboard ({playerBoard.length} players)
        </h3>
        {playerBoard.length === 0 ? (
          <p className="text-xs text-[#8B97A4]">
            No player stats match the current filters.
          </p>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[rgba(236,232,225,0.14)] text-[10px] font-display uppercase text-[#8B97A4]">
                <th className="py-2 pr-3">Player</th>
                <th className="py-2 px-2">Agents</th>
                <th className="py-2 px-2 text-right">Maps</th>
                <th className="py-2 px-2 text-right">K / D / A</th>
                <th className="py-2 px-2 text-right">K/D</th>
                <th className="py-2 px-2 text-right">ADR</th>
                <th className="py-2 px-2 text-right">HS%</th>
                <th className="py-2 px-2 text-right">FK / FD</th>
                <th className="py-2 pl-2 text-right">Op Kills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(236,232,225,0.06)] font-mono-num">
              {playerBoard.slice(0, 25).map((p) => (
                <tr key={`${p.teamName}-${p.playerName}`} className="hover:bg-[#1B2938]/60">
                  <td className="py-2.5 pr-3 font-sans">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getAgentIconUrl(p.mainAgent)}
                        alt={p.mainAgent}
                        className="w-7 h-7 rounded-full border border-[rgba(236,232,225,0.25)]"
                      />
                      <div>
                        <div className="font-semibold text-[#ECE8E1]">{p.playerName}</div>
                        <div className="text-[10px] text-[#8B97A4]">{p.teamName}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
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
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#8B97A4]">{p.maps}</td>
                  <td className="py-2.5 px-2 text-right text-[#ECE8E1]">
                    {p.kills}/{p.deaths}/{p.assists}
                  </td>
                  <td className="py-2.5 px-2 text-right font-bold text-[#14B8A6]">{p.kd}</td>
                  <td className="py-2.5 px-2 text-right text-[#ECE8E1]">{p.adr}</td>
                  <td className="py-2.5 px-2 text-right text-[#00AEEF]">{p.hsPct}%</td>
                  <td className="py-2.5 px-2 text-right text-[#F59E0B]">
                    {p.fk} / {p.fd}
                  </td>
                  <td className="py-2.5 pl-2 text-right text-[#FF4655]">{p.opKills}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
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
