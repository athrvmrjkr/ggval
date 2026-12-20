"use client";

import React from "react";
import {
  Activity,
  Bomb,
  Pause,
  Play,
  Radio,
  Shield,
  SkipBack,
  SkipForward,
  User,
} from "lucide-react";
import { AGENT_ROLES, CATEGORY_STYLE, getMapSchematic } from "@/lib/maps";
import type { CatalogMatch, ReplayPlayerState, RoundReplay } from "@/lib/types";

interface RoundReplayTheatreProps {
  demoReplays: RoundReplay[];
  catalogMatches: CatalogMatch[];
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:7860").replace(/\/$/, "");

export function RoundReplayTheatre({
  demoReplays,
  catalogMatches,
}: RoundReplayTheatreProps) {
  const [activeReplay, setActiveReplay] = React.useState<RoundReplay | null>(
    demoReplays[0] ?? null
  );
  const [second, setSecond] = React.useState<number>(0);
  const [playing, setPlaying] = React.useState<boolean>(false);
  const [speed, setSpeed] = React.useState<number>(1);
  const [selectedPlayerId, setSelectedPlayerId] = React.useState<string | null>(null);

  // Live API streaming controls for any of the 857 series
  const [selectedSeriesId, setSelectedSeriesId] = React.useState<string>(
    demoReplays[0]?.seriesId ?? catalogMatches[0]?.seriesId ?? ""
  );
  const [seriesGames, setSeriesGames] = React.useState<
    { gameId: string; map: string; rounds: { roundNumber: number; winnerSide: string }[] }[]
  >([]);
  const [selectedGameId, setSelectedGameId] = React.useState<string>("");
  const [selectedRound, setSelectedRound] = React.useState<number>(1);
  const [apiLoading, setApiLoading] = React.useState<boolean>(false);
  const [apiError, setApiError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!activeReplay || !playing) return;
    const intervalMs = Math.max(150, Math.round(1000 / speed));
    const timer = window.setInterval(() => {
      setSecond((prev) => {
        if (prev >= activeReplay.durationSec) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, speed, activeReplay]);

  const currentFrame = React.useMemo(() => {
    if (!activeReplay || activeReplay.frames.length === 0) return null;
    return (
      activeReplay.frames[Math.min(second, activeReplay.frames.length - 1)] ??
      activeReplay.frames[0]
    );
  }, [activeReplay, second]);

  const players = currentFrame?.players ?? [];
  const attackers = players.filter((p) => p.side === "attacker");
  const defenders = players.filter((p) => p.side === "defender");

  const inspectedPlayer: ReplayPlayerState | null = React.useMemo(() => {
    if (players.length === 0) return null;
    return players.find((p) => p.playerId === selectedPlayerId) ?? players[0];
  }, [players, selectedPlayerId]);

  const activeAbilities = React.useMemo(() => {
    if (!activeReplay) return [];
    return activeReplay.abilityEvents.filter((ab) => ab.t >= second - 2 && ab.t <= second + 0.8);
  }, [activeReplay, second]);

  const recentKills = React.useMemo(() => {
    if (!activeReplay) return [];
    return activeReplay.killEvents.filter((k) => k.t <= second).slice(-5).reverse();
  }, [activeReplay, second]);

  async function fetchSeriesGames(sid: string) {
    setApiLoading(true);
    setApiError(null);
    try {
      const resp = await fetch(`${API_BASE}/api/series/${sid}/games`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      setSeriesGames(data.games ?? []);
      const firstGame = data.games?.[0];
      if (firstGame) {
        setSelectedGameId(firstGame.gameId);
        const firstRound = firstGame.rounds?.[0]?.roundNumber ?? 1;
        setSelectedRound(firstRound);
      }
    } catch {
      setApiError(
        `Live FastAPI stream unreachable at ${API_BASE}. Run \`uvicorn api.main:app --port 7860\` (or deploy api/ to HF Spaces) to stream all 857 matches, or use the pre-loaded Cloud9 rounds below.`
      );
    } finally {
      setApiLoading(false);
    }
  }

  async function loadLiveRound(sid: string, gid: string, rnum: number) {
    setApiLoading(true);
    setApiError(null);
    try {
      const resp = await fetch(`${API_BASE}/api/replay/${sid}/${gid}/${rnum}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const replay: RoundReplay = await resp.json();
      setActiveReplay(replay);
      setSecond(0);
      setPlaying(false);
      setSelectedPlayerId(null);
    } catch {
      setApiError(`Failed to stream round ${rnum} from ${API_BASE}.`);
    } finally {
      setApiLoading(false);
    }
  }

  const schematic = getMapSchematic(activeReplay?.map ?? "ascent");
  const bombPlanted =
    activeReplay?.bombPlantedSec !== null &&
    activeReplay?.bombPlantedSec !== undefined &&
    second >= activeReplay.bombPlantedSec;

  return (
    <div className="space-y-4">
      {/* Replay Source Bar: Instant Cloud9 Demo Rounds + Live 857-Series Streamer */}
      <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-display uppercase tracking-widest text-[#00AEEF] flex items-center gap-1">
              <Radio className="w-3.5 h-3.5" />
              INSTANT CLOUD9 DEMO ROUNDS:
            </span>
            {demoReplays.map((rep) => {
              const isCur =
                activeReplay?.seriesId === rep.seriesId &&
                activeReplay?.gameId === rep.gameId &&
                activeReplay?.roundNumber === rep.roundNumber;
              return (
                <button
                  key={`${rep.seriesId}-${rep.gameId}-${rep.roundNumber}`}
                  type="button"
                  onClick={() => {
                    setActiveReplay(rep);
                    setSecond(0);
                    setPlaying(false);
                    setSelectedPlayerId(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-mono-num border cursor-pointer ${
                    isCur
                      ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
                      : "bg-[#0F1923] border-[rgba(236,232,225,0.15)] text-[#ECE8E1]"
                  }`}
                >
                  Series {rep.seriesId} · {rep.map.toUpperCase()} R{rep.roundNumber}
                </button>
              );
            })}
          </div>

          {/* Live 857-Series API Streamer */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Stream Any Series"
              value={selectedSeriesId}
              onChange={(e) => setSelectedSeriesId(e.target.value)}
              className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-xs px-2 py-1.5 text-[#ECE8E1] max-w-[260px]"
            >
              {catalogMatches.slice(0, 120).map((m) => (
                <option key={m.seriesId} value={m.seriesId}>
                  [{m.year}] {m.teams} ({m.seriesId})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={apiLoading || !selectedSeriesId}
              onClick={() => fetchSeriesGames(selectedSeriesId)}
              className="px-3 py-1.5 text-xs font-display uppercase tracking-wider bg-[#FF4655] hover:bg-[#ff5a67] disabled:opacity-50 text-[#ECE8E1] font-bold cursor-pointer"
            >
              {apiLoading ? "Streaming..." : "Load Match from API"}
            </button>
          </div>
        </div>

        {seriesGames.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[rgba(236,232,225,0.1)]">
            <select
              aria-label="Select Map"
              value={selectedGameId}
              onChange={(e) => setSelectedGameId(e.target.value)}
              className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-xs px-2 py-1 text-[#ECE8E1]"
            >
              {seriesGames.map((g) => (
                <option key={g.gameId} value={g.gameId}>
                  {g.map.toUpperCase()} ({g.rounds.length} rounds)
                </option>
              ))}
            </select>
            <select
              aria-label="Select Round"
              value={selectedRound}
              onChange={(e) => setSelectedRound(Number(e.target.value))}
              className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-xs px-2 py-1 text-[#ECE8E1]"
            >
              {(seriesGames.find((g) => g.gameId === selectedGameId)?.rounds ?? []).map((r) => (
                <option key={r.roundNumber} value={r.roundNumber}>
                  Round {r.roundNumber} ({r.winnerSide || "complete"})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={apiLoading}
              onClick={() => loadLiveRound(selectedSeriesId, selectedGameId, selectedRound)}
              className="px-3 py-1 text-xs font-display uppercase bg-[#14B8A6] text-[#0F1923] font-bold cursor-pointer"
            >
              Play Live Round
            </button>
          </div>
        )}

        {apiError && (
          <div className="text-xs font-mono-num text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3 py-2">
            {apiError}
          </div>
        )}
      </div>

      {!activeReplay ? (
        <div className="p-8 text-center border border-[rgba(236,232,225,0.14)] bg-[#16222F] text-sm text-[#8B97A4]">
          No round replay loaded.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: 2D Minimap + Timeline Scrubber */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative w-full aspect-square max-h-[580px] bg-[#0B131B] border border-[rgba(236,232,225,0.15)] hud-chamfer overflow-hidden">
              <div className="absolute top-3 left-3 z-10 flex items-center gap-2 pointer-events-none">
                <span className="px-2 py-0.5 text-[11px] font-display uppercase tracking-widest bg-[#0F1923]/90 border border-[#00AEEF]/60 text-[#ECE8E1]">
                  {schematic.displayName} // ROUND {activeReplay.roundNumber}
                </span>
                <span className="px-2 py-0.5 text-xs font-mono-num bg-[#0F1923]/90 border border-[rgba(236,232,225,0.16)] text-[#ECE8E1]">
                  T+{second}s / {activeReplay.durationSec}s
                </span>
                {bombPlanted && (
                  <span className="px-2 py-0.5 text-[11px] font-display uppercase bg-[#FF4655] text-[#ECE8E1] font-bold flex items-center gap-1 animate-pulse">
                    <Bomb className="w-3 h-3" />
                    SPIKE PLANTED
                  </span>
                )}
              </div>

              <svg viewBox="0 0 1000 1000" className="w-full h-full">
                {schematic.lanes.map((lane, idx) => (
                  <line
                    key={idx}
                    x1={lane.x1 * 1000}
                    y1={lane.y1 * 1000}
                    x2={lane.x2 * 1000}
                    y2={lane.y2 * 1000}
                    stroke="rgba(139,151,164,0.15)"
                    strokeWidth="26"
                    strokeLinecap="round"
                  />
                ))}
                {schematic.zones.map((z) => (
                  <g key={z.label}>
                    <rect
                      x={z.nx * 1000}
                      y={z.ny * 1000}
                      width={z.w * 1000}
                      height={z.h * 1000}
                      rx={6}
                      fill={
                        z.kind === "site" ? "rgba(255,70,85,0.06)" : "rgba(236,232,225,0.035)"
                      }
                      stroke={
                        z.kind === "site" ? "rgba(255,70,85,0.35)" : "rgba(236,232,225,0.14)"
                      }
                      strokeWidth="1.2"
                    />
                    <text
                      x={(z.nx + z.w / 2) * 1000}
                      y={(z.ny + z.h / 2) * 1000}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="rgba(236,232,225,0.35)"
                      fontSize="15"
                      fontWeight="700"
                    >
                      {z.label}
                    </text>
                  </g>
                ))}

                {/* Active ability casts at second t */}
                {activeAbilities.map((ab, idx) => {
                  const st = CATEGORY_STYLE[ab.category] ?? { color: "#F59E0B" };
                  return (
                    <g key={`ab-${idx}`}>
                      <line
                        x1={ab.castNx * 1000}
                        y1={ab.castNy * 1000}
                        x2={ab.projNx * 1000}
                        y2={ab.projNy * 1000}
                        stroke={st.color}
                        strokeWidth="2.5"
                        strokeDasharray="5 3"
                      />
                      <circle
                        cx={ab.projNx * 1000}
                        cy={ab.projNy * 1000}
                        r={12}
                        fill={st.color}
                        fillOpacity="0.28"
                        stroke={st.color}
                        strokeWidth="1.8"
                      />
                    </g>
                  );
                })}

                {/* Spike Plant Marker */}
                {bombPlanted && activeReplay.bombPlantPos && (
                  <g>
                    <circle
                      cx={activeReplay.bombPlantPos.nx * 1000}
                      cy={activeReplay.bombPlantPos.ny * 1000}
                      r={18}
                      fill="rgba(255,70,85,0.22)"
                      stroke="#FF4655"
                      strokeWidth="2"
                    />
                    <text
                      x={activeReplay.bombPlantPos.nx * 1000}
                      y={activeReplay.bombPlantPos.ny * 1000 + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#FF4655"
                      fontSize="16"
                      fontWeight="700"
                    >
                      ✦
                    </text>
                  </g>
                )}

                {/* 10 Player Tokens */}
                {players.map((p) => {
                  const x = p.nx * 1000;
                  const y = p.ny * 1000;
                  const isAtk = p.side === "attacker";
                  const color = isAtk ? "#FF4655" : "#00AEEF";
                  const isSel = inspectedPlayer?.playerId === p.playerId;
                  const short =
                    AGENT_ROLES[p.agent]?.short ?? p.agent.slice(0, 3).toUpperCase();

                  return (
                    <g
                      key={p.playerId}
                      onClick={() => setSelectedPlayerId(p.playerId)}
                      className="cursor-pointer"
                    >
                      {isSel && (
                        <circle
                          cx={x}
                          cy={y}
                          r={24}
                          fill="none"
                          stroke="#ECE8E1"
                          strokeWidth="2"
                          strokeDasharray="4 3"
                        />
                      )}
                      {p.alive ? (
                        <>
                          <circle
                            cx={x}
                            cy={y}
                            r={15}
                            fill={color}
                            stroke="#0F1923"
                            strokeWidth="2.5"
                          />
                          <text
                            x={x}
                            y={y + 1}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#0F1923"
                            fontSize="10"
                            fontWeight="800"
                          >
                            {short}
                          </text>
                          <text
                            x={x}
                            y={y + 26}
                            textAnchor="middle"
                            fill="#ECE8E1"
                            fontSize="11"
                            fontWeight="600"
                          >
                            {p.name}
                          </text>
                        </>
                      ) : (
                        <g opacity="0.45">
                          <line
                            x1={x - 9}
                            y1={y - 9}
                            x2={x + 9}
                            y2={y + 9}
                            stroke={color}
                            strokeWidth="3"
                          />
                          <line
                            x1={x + 9}
                            y1={y - 9}
                            x2={x - 9}
                            y2={y + 9}
                            stroke={color}
                            strokeWidth="3"
                          />
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Playback & 1-Second Timeline Scrubber */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-3 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setSecond((s) => Math.max(0, s - 1));
                  }}
                  aria-label="Step Back 1 Second"
                  className="p-1.5 bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="px-3 py-1.5 bg-[#FF4655] text-[#ECE8E1] text-xs font-display uppercase font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setSecond((s) => Math.min(activeReplay.durationSec, s + 1));
                  }}
                  aria-label="Step Forward 1 Second"
                  className="p-1.5 bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <input
                type="range"
                aria-label="Round Timeline Scrubber"
                min={0}
                max={activeReplay.durationSec}
                value={second}
                onChange={(e) => {
                  setPlaying(false);
                  setSecond(Number(e.target.value));
                }}
                className="flex-1 accent-[#FF4655] cursor-pointer"
              />

              <div className="flex items-center gap-1">
                {[1, 2, 4].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`px-2 py-1 text-[11px] font-mono-num border cursor-pointer ${
                      speed === sp
                        ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
                        : "bg-[#0F1923] border-[rgba(236,232,225,0.15)] text-[#8B97A4]"
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Click-Any-Player Inspector + Live 5v5 Roster HUD */}
          <div className="lg:col-span-5 space-y-4">
            {/* Detailed Player Inspector */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.15)] p-4 hud-chamfer">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#00AEEF] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  Player Telemetry Inspector (T+{second}s)
                </h3>
                {inspectedPlayer && (
                  <span
                    className={`px-2 py-0.5 text-[10px] font-display uppercase font-bold ${
                      inspectedPlayer.alive
                        ? "bg-[#14B8A6]/20 text-[#14B8A6]"
                        : "bg-[#FF4655]/20 text-[#FF4655]"
                    }`}
                  >
                    {inspectedPlayer.alive ? "ALIVE" : "ELIMINATED"}
                  </span>
                )}
              </div>

              {inspectedPlayer ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-[rgba(236,232,225,0.1)] pb-2">
                    <div>
                      <div className="text-lg font-display uppercase font-bold text-[#ECE8E1]">
                        {inspectedPlayer.name}{" "}
                        <span className="text-sm text-[#8B97A4]">
                          ({inspectedPlayer.agent.toUpperCase()})
                        </span>
                      </div>
                      <div className="text-[#8B97A4]">
                        {inspectedPlayer.teamName} · {inspectedPlayer.side.toUpperCase()}
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-sm font-bold text-[#ECE8E1]">
                        {inspectedPlayer.kills} / {inspectedPlayer.deaths} / {inspectedPlayer.assists}
                      </div>
                      <div className="text-[10px] text-[#8B97A4]">K / D / A</div>
                    </div>
                  </div>

                  {/* HP, Armor, Credits, Equipped Gun */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num">
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)]">
                      <span className="text-[10px] text-[#8B97A4] block">HP</span>
                      <span className="text-base font-bold text-[#14B8A6]">
                        {inspectedPlayer.alive ? inspectedPlayer.hp : 0}
                      </span>
                    </div>
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)]">
                      <span className="text-[10px] text-[#8B97A4] flex items-center gap-1">
                        <Shield className="w-3 h-3 text-[#00AEEF]" /> ARMOR
                      </span>
                      <span className="text-base font-bold text-[#00AEEF]">
                        {inspectedPlayer.armor}
                      </span>
                    </div>
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)]">
                      <span className="text-[10px] text-[#8B97A4] block">CREDITS</span>
                      <span className="text-base font-bold text-[#F59E0B]">
                        ${inspectedPlayer.money.toLocaleString()}
                      </span>
                    </div>
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)]">
                      <span className="text-[10px] text-[#8B97A4] block">EQUIPPED</span>
                      <span className="text-sm font-bold uppercase text-[#FF4655] truncate block">
                        {inspectedPlayer.equippedWeapon}
                      </span>
                    </div>
                  </div>

                  {/* Full Weapons & Abilities */}
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] block mb-1">
                        INVENTORY WEAPONS (LOADOUT ${inspectedPlayer.loadoutValue.toLocaleString()})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {inspectedPlayer.weapons.map((w) => (
                          <span
                            key={w}
                            className="px-2 py-0.5 text-[11px] font-mono-num uppercase bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-[#ECE8E1]"
                          >
                            {w}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] block mb-1">
                        ABILITIES REMAINING
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[11px]">
                        {inspectedPlayer.abilities.map((ab) => (
                          <div
                            key={ab.id}
                            className={`px-2 py-1 border flex items-center justify-between ${
                              ab.charges > 0 || ab.ready
                                ? "bg-[#0F1923] border-[#00AEEF]/35 text-[#ECE8E1]"
                                : "bg-[#0F1923]/50 border-[rgba(236,232,225,0.06)] text-[#8B97A4]"
                            }`}
                          >
                            <span className="truncate pr-1">{ab.id}</span>
                            <span className="font-bold text-[#00AEEF]">{ab.charges}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#8B97A4]">
                  Click any player on the 2D minimap or in the 5v5 Roster HUD below.
                </p>
              )}
            </div>

            {/* Live 5v5 Roster HUD */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer space-y-3">
              <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#FF4655]" />
                5v5 Live Roster HUD (Click Any Player)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <RosterColumn
                  title="Attackers"
                  color="#FF4655"
                  players={attackers}
                  selectedId={inspectedPlayer?.playerId ?? null}
                  onSelect={setSelectedPlayerId}
                />
                <RosterColumn
                  title="Defenders"
                  color="#00AEEF"
                  players={defenders}
                  selectedId={inspectedPlayer?.playerId ?? null}
                  onSelect={setSelectedPlayerId}
                />
              </div>

              {recentKills.length > 0 && (
                <div className="pt-2 border-t border-[rgba(236,232,225,0.1)] space-y-1">
                  <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4]">
                    KILL FEED UP TO T+{second}s
                  </span>
                  {recentKills.map((k, idx) => (
                    <div
                      key={idx}
                      className="text-[11px] font-mono-num flex items-center justify-between text-[#ECE8E1]"
                    >
                      <span>
                        <span className="text-[#00AEEF]">{k.killerName}</span>{" "}
                        <span className="text-[#8B97A4]">[{k.killerWeapon}]</span> →{" "}
                        <span className="text-[#FF4655]">{k.victimName}</span>
                      </span>
                      <span className="text-[#8B97A4]">T+{Math.round(k.t)}s</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RosterColumn({
  title,
  color,
  players,
  selectedId,
  onSelect,
}: {
  title: string;
  color: string;
  players: ReplayPlayerState[];
  selectedId: string | null;
  onSelect: (pid: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] font-display uppercase tracking-widest" style={{ color }}>
        {title}
      </div>
      {players.map((p) => {
        const isSel = selectedId === p.playerId;
        return (
          <button
            key={p.playerId}
            type="button"
            onClick={() => onSelect(p.playerId)}
            className={`w-full text-left px-2.5 py-1.5 border text-xs flex items-center justify-between transition cursor-pointer ${
              isSel
                ? "bg-[#1B2938] border-[#ECE8E1]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.1)] hover:border-[rgba(236,232,225,0.3)]"
            } ${!p.alive ? "opacity-45" : ""}`}
          >
            <div className="truncate pr-2">
              <div className="font-semibold text-[#ECE8E1] truncate">{p.name}</div>
              <div className="text-[10px] font-mono-num text-[#8B97A4] uppercase">
                {p.agent} · {p.equippedWeapon}
              </div>
            </div>
            <div className="text-right font-mono-num shrink-0">
              <div className="text-[#14B8A6] font-bold">{p.alive ? `${p.hp}HP` : "DEAD"}</div>
              <div className="text-[10px] text-[#F59E0B]">${p.money}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
