"use client";

import React from "react";
import {
  ArrowRight,
  Bomb,
  Bot,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Hand,
  Move,
  Pause,
  Pencil,
  Play,
  Radio,
  RotateCcw,
  Shield,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Undo2,
  User,
} from "lucide-react";
import {
  AGENT_COLORS,
  ALL_AGENTS,
  ALL_MAPS,
  buildYouTubeVodUrl,
  CATEGORY_STYLE,
  formatAgentName,
  getAbilityIconUrl,
  getAgentAllAbilities,
  getAgentIconUrl,
  getMapImageUrl,
  getWeaponIconUrl,
  selectVisibleCallouts,
  type AgentAbilityPreset,
  type MapTransformInfo,
} from "@/lib/assets";
import { analyzeRoundTelemetry } from "@/lib/commentary";
import type {
  CatalogMatch,
  ReplayAbilityEvent,
  ReplayPlayerState,
  RoundReplay,
} from "@/lib/types";

interface ReplayAndFreeBoardProps {
  demoReplays: RoundReplay[];
  catalogMatches: CatalogMatch[];
  mapTransforms: Record<string, MapTransformInfo>;
  abilityManifest: Record<string, { icon: string }>;
  byAgentAbilities: Record<string, { id: string; name: string; slot: string; icon: string }[]>;
  weaponManifest: Record<string, string>;
  teamRosters: Record<string, { name: string; agent: string }[]>;
}

interface FreeToken {
  id: string;
  label: string;
  agent: string;
  side: "attacker" | "defender";
  nx: number;
  ny: number;
}

interface FreeTrap {
  id: string;
  abilityId: string;
  abilityName: string;
  agent: string;
  icon: string;
  color: string;
  radiusNorm: number;
  nx: number;
  ny: number;
}

interface DrawStroke {
  id: string;
  kind: "pen" | "arrow";
  color: string;
  points: { nx: number; ny: number }[];
}

const DEFAULT_FREE_TOKENS: FreeToken[] = [
  { id: "a1", label: "ATK 1", agent: "jett", side: "attacker", nx: 0.78, ny: 0.44 },
  { id: "a2", label: "ATK 2", agent: "sova", side: "attacker", nx: 0.80, ny: 0.50 },
  { id: "a3", label: "ATK 3", agent: "omen", side: "attacker", nx: 0.82, ny: 0.56 },
  { id: "a4", label: "ATK 4", agent: "kay/o", side: "attacker", nx: 0.76, ny: 0.60 },
  { id: "a5", label: "ATK 5", agent: "cypher", side: "attacker", nx: 0.74, ny: 0.66 },
  { id: "d1", label: "DEF 1", agent: "killjoy", side: "defender", nx: 0.22, ny: 0.24 },
  { id: "d2", label: "DEF 2", agent: "sova", side: "defender", nx: 0.18, ny: 0.36 },
  { id: "d3", label: "DEF 3", agent: "omen", side: "defender", nx: 0.20, ny: 0.48 },
  { id: "d4", label: "DEF 4", agent: "jett", side: "defender", nx: 0.24, ny: 0.58 },
  { id: "d5", label: "DEF 5", agent: "breach", side: "defender", nx: 0.22, ny: 0.70 },
];

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:7860").replace(/\/$/, "");

export function ReplayAndFreeBoard({
  demoReplays,
  catalogMatches,
  mapTransforms,
  abilityManifest,
  byAgentAbilities,
  weaponManifest,
  teamRosters,
}: ReplayAndFreeBoardProps) {
  const [boardMode, setBoardMode] = React.useState<"replay" | "free">("replay");

  // --- Replay State ---
  const [activeReplay, setActiveReplay] = React.useState<RoundReplay | null>(
    demoReplays[0] ?? null
  );
  const [second, setSecond] = React.useState<number>(0);
  const [playing, setPlaying] = React.useState<boolean>(false);
  const [speed, setSpeed] = React.useState<number>(1);
  const [selectedPlayerId, setSelectedPlayerId] = React.useState<string | null>(null);
  const [selectedAbility, setSelectedAbility] = React.useState<ReplayAbilityEvent | null>(null);
  const [showCommentary, setShowCommentary] = React.useState<boolean>(false);

  const [compFilter, setCompFilter] = React.useState<string>("all");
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

  // --- Free Mode State ---
  const [freeMap, setFreeMap] = React.useState<string>(demoReplays[0]?.map ?? "ascent");
  const [freeTokens, setFreeTokens] = React.useState<FreeToken[]>(DEFAULT_FREE_TOKENS);
  const [freeTraps, setFreeTraps] = React.useState<FreeTrap[]>([]);
  const [selectedFreeTokenId, setSelectedFreeTokenId] = React.useState<string>("d1");
  const [selectedTrapId, setSelectedTrapId] = React.useState<string | null>(null);
  const [pendingAbility, setPendingAbility] = React.useState<AgentAbilityPreset | null>(null);
  const [freeTool, setFreeTool] = React.useState<"move" | "arrow" | "pen" | "trap">("move");
  const [drawColor, setDrawColor] = React.useState<string>("#FF4655");
  const [strokes, setStrokes] = React.useState<DrawStroke[]>([]);
  const [activeStroke, setActiveStroke] = React.useState<DrawStroke | null>(null);
  const [draggingTokenId, setDraggingTokenId] = React.useState<string | null>(null);
  const [draggingTrapId, setDraggingTrapId] = React.useState<string | null>(null);
  const [showCallouts, setShowCallouts] = React.useState<boolean>(true);
  const [atkTeamPreset, setAtkTeamPreset] = React.useState<string>("custom");
  const [defTeamPreset, setDefTeamPreset] = React.useState<string>("custom");

  const boardRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!activeReplay && demoReplays.length > 0) {
      setActiveReplay(demoReplays[0]);
      setFreeMap(demoReplays[0].map);
    }
  }, [demoReplays, activeReplay]);

  React.useEffect(() => {
    if (boardMode !== "free") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedTrapId) {
          e.preventDefault();
          setFreeTraps((prev) => prev.filter((t) => t.id !== selectedTrapId));
          setSelectedTrapId(null);
        } else if (strokes.length > 0) {
          e.preventDefault();
          setStrokes((prev) => prev.slice(0, -1));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [boardMode, selectedTrapId, strokes.length]);

  React.useEffect(() => {
    if (!activeReplay || !playing || boardMode !== "replay") return;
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
  }, [playing, speed, activeReplay, boardMode]);

  const comps = React.useMemo(
    () => Array.from(new Set(catalogMatches.map((m) => m.event).filter(Boolean))).sort(),
    [catalogMatches]
  );

  const compMatches = React.useMemo(() => {
    return catalogMatches
      .filter((m) => compFilter === "all" || m.event === compFilter)
      .sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  }, [catalogMatches, compFilter]);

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
    return activeReplay.abilityEvents.filter((ab) => {
      const dur = ab.durationSec ?? 4.0;
      return second >= Math.floor(ab.t) && second <= ab.t + dur;
    });
  }, [activeReplay, second]);

  const activeShots = React.useMemo(() => {
    if (!activeReplay) return [];
    return (activeReplay.damageEvents ?? []).filter(
      (d) => d.t >= second - 1.2 && d.t <= second + 0.5
    );
  }, [activeReplay, second]);

  const affectedPlayerReasons = React.useMemo(() => {
    const map = new Map<string, string[]>();
    for (const ab of activeAbilities) {
      for (const ap of ab.affectedPlayers ?? []) {
        const list = map.get(ap.playerId) ?? [];
        list.push(`${ab.abilityName}: ${ap.reason}`);
        map.set(ap.playerId, list);
      }
    }
    return map;
  }, [activeAbilities]);

  const playerDamageLog = React.useMemo(() => {
    if (!activeReplay || !inspectedPlayer) return { dealt: [], taken: [] };
    const all = (activeReplay.damageEvents ?? []).filter((d) => d.t <= second);
    return {
      dealt: all.filter((d) => d.shooterId === inspectedPlayer.playerId),
      taken: all.filter((d) => d.victimId === inspectedPlayer.playerId),
    };
  }, [activeReplay, inspectedPlayer, second]);

  const roundCommentary = React.useMemo(() => {
    if (!activeReplay || !showCommentary) return null;
    return analyzeRoundTelemetry(activeReplay, inspectedPlayer?.playerId ?? null);
  }, [activeReplay, showCommentary, inspectedPlayer]);

  function openSnapshotInFreeMode() {
    if (!activeReplay || !currentFrame) return;
    setPlaying(false);
    setFreeMap(activeReplay.map);
    const mapped: FreeToken[] = currentFrame.players.map((p) => ({
      id: p.playerId,
      label: p.name,
      agent: p.agent || "jett",
      side: p.side === "attacker" ? "attacker" : "defender",
      nx: p.nx,
      ny: p.ny,
    }));
    if (mapped.length > 0) {
      setFreeTokens(mapped);
      setSelectedFreeTokenId(mapped[0].id);
    }
    setFreeTool("move");
    setBoardMode("free");
  }

  function applyTeamPreset(side: "attacker" | "defender", teamName: string) {
    if (side === "attacker") setAtkTeamPreset(teamName);
    else setDefTeamPreset(teamName);
    if (teamName === "custom") return;
    const roster = teamRosters[teamName];
    if (!roster || roster.length === 0) return;

    let idx = 0;
    setFreeTokens((prev) =>
      prev.map((tk) => {
        if (tk.side !== side) return tk;
        const member = roster[idx % roster.length];
        idx += 1;
        return { ...tk, label: member.name, agent: member.agent || tk.agent };
      })
    );
  }

  function getRelativeCoords(e: React.PointerEvent<HTMLElement>): { nx: number; ny: number } {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { nx: 0.5, ny: 0.5 };
    return {
      nx: Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width)),
      ny: Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height)),
    };
  }

  function handleBoardPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (boardMode !== "free") return;
    const pt = getRelativeCoords(e);
    if (freeTool === "trap" && pendingAbility && selectedFreeToken) {
      const newId = `tr-${Date.now()}`;
      setFreeTraps((prev) => [
        ...prev,
        {
          id: newId,
          abilityId: pendingAbility.id,
          abilityName: pendingAbility.name,
          agent: selectedFreeToken.agent,
          icon: pendingAbility.icon,
          color: AGENT_COLORS[selectedFreeToken.agent] ?? "#00AEEF",
          radiusNorm: pendingAbility.radiusNorm,
          nx: pt.nx,
          ny: pt.ny,
        },
      ]);
      setSelectedTrapId(newId);
      return;
    }
    if (freeTool !== "pen" && freeTool !== "arrow") {
      setSelectedTrapId(null);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke({
      id: `st-${Date.now()}`,
      kind: freeTool,
      color: drawColor,
      points: [pt, pt],
    });
  }

  function handleBoardPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (boardMode !== "free") return;
    const pt = getRelativeCoords(e);
    if (draggingTokenId) {
      setFreeTokens((prev) =>
        prev.map((tk) => (tk.id === draggingTokenId ? { ...tk, nx: pt.nx, ny: pt.ny } : tk))
      );
      return;
    }
    if (draggingTrapId) {
      setFreeTraps((prev) =>
        prev.map((tr) => (tr.id === draggingTrapId ? { ...tr, nx: pt.nx, ny: pt.ny } : tr))
      );
      return;
    }
    if (activeStroke) {
      setActiveStroke((prev) => {
        if (!prev) return null;
        if (prev.kind === "arrow") return { ...prev, points: [prev.points[0], pt] };
        return { ...prev, points: [...prev.points, pt] };
      });
    }
  }

  function handleBoardPointerUp() {
    setDraggingTokenId(null);
    setDraggingTrapId(null);
    if (activeStroke) {
      setStrokes((prev) => [...prev, activeStroke]);
      setActiveStroke(null);
    }
  }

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
        setSelectedRound(firstGame.rounds?.[0]?.roundNumber ?? 1);
      }
    } catch {
      setApiError(
        `Live streaming API not connected (${API_BASE}). Make sure FastAPI is running on port 7860, or select a pre-loaded Cloud9 round.`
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
      setSelectedAbility(null);
    } catch {
      setApiError(`Failed to stream round ${rnum} from ${API_BASE}.`);
    } finally {
      setApiLoading(false);
    }
  }

  const displayMap = boardMode === "free" ? freeMap : activeReplay?.map ?? "ascent";
  const callouts = React.useMemo(
    () => selectVisibleCallouts(mapTransforms[displayMap]?.callouts ?? []),
    [mapTransforms, displayMap]
  );

  const activeMatchMeta = React.useMemo(
    () => catalogMatches.find((m) => m.seriesId === activeReplay?.seriesId) ?? null,
    [catalogMatches, activeReplay]
  );

  const bombStatus = React.useMemo(() => {
    if (boardMode !== "replay" || !activeReplay) return null;
    if (activeReplay.bombDefusedSec !== null && second >= activeReplay.bombDefusedSec) {
      return { label: "SPIKE DEFUSED", color: "#14B8A6" };
    }
    if (activeReplay.bombExplodedSec !== null && second >= activeReplay.bombExplodedSec) {
      return { label: "SPIKE DETONATED", color: "#FF4655" };
    }
    if (activeReplay.bombPlantedSec !== null && second >= activeReplay.bombPlantedSec) {
      return { label: "SPIKE PLANTED", color: "#FF4655" };
    }
    return null;
  }, [boardMode, activeReplay, second]);

  const selectedFreeToken = freeTokens.find((t) => t.id === selectedFreeTokenId) ?? freeTokens[0];
  // ALL 29 agents now get their full ability set from abilities_manifest.json!
  const selectedAgentAbilities = selectedFreeToken
    ? getAgentAllAbilities(selectedFreeToken.agent, byAgentAbilities)
    : [];
  const teamPresetNames = React.useMemo(() => Object.keys(teamRosters).sort(), [teamRosters]);

  const atkTeamName = attackers[0]?.teamName ?? "Attackers";
  const defTeamName = defenders[0]?.teamName ?? "Defenders";

  return (
    <div className="space-y-4">
      {/* Mode Switcher & Quick Controls */}
      <div className="bg-[#16222F]/95 border border-[rgba(236,232,225,0.12)] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#0B131B] p-1 rounded-sm border border-[rgba(236,232,225,0.12)]">
          <button
            type="button"
            onClick={() => setBoardMode("replay")}
            className={`px-3.5 py-1.5 text-xs font-display uppercase rounded-sm flex items-center gap-1.5 cursor-pointer transition ${
              boardMode === "replay"
                ? "bg-[#FF4655] text-[#ECE8E1] font-bold"
                : "text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            VCT Round Replay
          </button>
          <button
            type="button"
            onClick={() => setBoardMode("free")}
            className={`px-3.5 py-1.5 text-xs font-display uppercase rounded-sm flex items-center gap-1.5 cursor-pointer transition ${
              boardMode === "free"
                ? "bg-[#00AEEF] text-[#0F1923] font-bold"
                : "text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            Free Mode (Coach Whiteboard)
          </button>
        </div>

        {boardMode === "replay" ? (
          <div className="flex flex-wrap items-center gap-2">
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
                    setSelectedAbility(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-mono-num rounded-sm border cursor-pointer ${
                    isCur
                      ? "bg-[#00AEEF]/20 border-[#00AEEF] text-[#00AEEF] font-bold"
                      : "bg-[#0B131B] border-[rgba(236,232,225,0.14)] text-[#ECE8E1]"
                  }`}
                >
                  {rep.map.toUpperCase()} R{rep.roundNumber} (#{rep.seriesId})
                </button>
              );
            })}

            {activeReplay && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCommentary((v) => !v)}
                  className={`px-3 py-1 text-xs font-display uppercase rounded-sm border flex items-center gap-1.5 cursor-pointer ${
                    showCommentary
                      ? "bg-[#F59E0B] border-[#F59E0B] text-[#0F1923] font-bold"
                      : "bg-[#0B131B] border-[#F59E0B]/50 text-[#F59E0B]"
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  AI Commentary
                </button>
                <button
                  type="button"
                  onClick={openSnapshotInFreeMode}
                  className="px-3 py-1 text-xs font-display uppercase rounded-sm bg-[#14B8A6] text-[#0F1923] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Open in Free Mode
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Free Mode Map"
              value={freeMap}
              onChange={(e) => setFreeMap(e.target.value)}
              className="bg-[#0B131B] border border-[rgba(236,232,225,0.18)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1] uppercase"
            >
              {ALL_MAPS.map((m) => (
                <option key={m} value={m}>
                  {m.toUpperCase()}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowCallouts((v) => !v)}
              className="px-2.5 py-1.5 text-xs bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm cursor-pointer"
            >
              Callouts: {showCallouts ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFreeTokens(DEFAULT_FREE_TOKENS);
                setFreeTraps([]);
                setStrokes([]);
                setSelectedTrapId(null);
              }}
              className="px-2.5 py-1.5 text-xs bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1] rounded-sm flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All
            </button>
          </div>
        )}
      </div>

      {/* Free Mode Ability & Drawing Toolbar (Works for ALL 30 Agents!) */}
      {boardMode === "free" && (
        <div className="bg-[#16222F]/90 border border-[#00AEEF]/35 rounded-md p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBtn
              active={freeTool === "move"}
              onClick={() => setFreeTool("move")}
              icon={<Move className="w-3.5 h-3.5" />}
              label="Drag"
            />
            <ToolBtn
              active={freeTool === "arrow"}
              onClick={() => setFreeTool("arrow")}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
              label="Arrow"
            />
            <ToolBtn
              active={freeTool === "pen"}
              onClick={() => setFreeTool("pen")}
              icon={<Pencil className="w-3.5 h-3.5" />}
              label="Draw"
            />
            {selectedFreeToken && (
              <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-[rgba(236,232,225,0.15)]">
                <span className="text-[10px] font-display uppercase text-[#00AEEF]">
                  {formatAgentName(selectedFreeToken.agent)} Placeables:
                </span>
                {selectedAgentAbilities.map((ab) => {
                  const active = freeTool === "trap" && pendingAbility?.id === ab.id;
                  return (
                    <button
                      key={ab.id}
                      type="button"
                      onClick={() => {
                        setPendingAbility(ab);
                        setFreeTool("trap");
                      }}
                      className={`px-2 py-1 text-xs rounded-sm border flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? "bg-[#F59E0B] border-[#F59E0B] text-[#0F1923] font-bold"
                          : "bg-[#0B131B] border-[rgba(236,232,225,0.16)] text-[#ECE8E1]"
                      }`}
                    >
                      <img src={ab.icon} alt={ab.name} className="w-4 h-4 object-contain" />
                      {ab.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {["#FF4655", "#00AEEF", "#F59E0B", "#14B8A6"].map((col) => (
              <button
                key={col}
                type="button"
                aria-label={`Color ${col}`}
                onClick={() => setDrawColor(col)}
                style={{ backgroundColor: col }}
                className={`w-5 h-5 rounded-full cursor-pointer ${
                  drawColor === col ? "ring-2 ring-white scale-110" : "opacity-65"
                }`}
              />
            ))}
            {selectedTrapId && (
              <button
                type="button"
                onClick={() => {
                  setFreeTraps((prev) => prev.filter((t) => t.id !== selectedTrapId));
                  setSelectedTrapId(null);
                }}
                className="px-2 py-1 text-xs bg-[#FF4655] text-[#ECE8E1] font-bold rounded-sm cursor-pointer"
              >
                Delete Selected (Del)
              </button>
            )}
            <button
              type="button"
              onClick={() => setStrokes((prev) => prev.slice(0, -1))}
              className="px-2 py-1 text-xs bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => {
                setFreeTraps([]);
                setSelectedTrapId(null);
              }}
              className="px-2 py-1 text-xs bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#F59E0B] rounded-sm cursor-pointer"
            >
              Clear Abilities
            </button>
            <button
              type="button"
              onClick={() => setStrokes([])}
              className="px-2 py-1 text-xs bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#FF4655] rounded-sm flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Ink
            </button>
          </div>
        </div>
      )}

      {/* REPLAY: TRUE 3-COLUMN VCT SPECTATOR BROADCAST LAYOUT */}
      {boardMode === "replay" ? (
        <div className="space-y-4">
          {/* Broadcast Top Scorebug */}
          {activeReplay && (
            <div className="bg-gradient-to-r from-[#FF4655]/15 via-[#16222F] to-[#00AEEF]/15 border border-[rgba(236,232,225,0.14)] rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF4655]" />
                <span className="text-sm font-display uppercase font-bold text-[#ECE8E1]">
                  {atkTeamName}
                </span>
                <span className="text-[10px] font-mono-num text-[#FF4655] uppercase">ATK</span>
              </div>

              <div className="flex flex-wrap items-center gap-3 font-mono-num">
                <span className="text-xs uppercase text-[#8B97A4]">
                  {activeMatchMeta ? `${activeMatchMeta.scheduledStart.slice(0, 10)} · ${activeMatchMeta.event} · ` : ""}
                  {activeReplay.map.toUpperCase()} · ROUND {activeReplay.roundNumber}
                </span>
                <span className="px-2.5 py-0.5 bg-[#0B131B] border border-[rgba(236,232,225,0.18)] rounded-sm text-sm font-bold text-[#ECE8E1]">
                  T+{second}s / {activeReplay.durationSec}s
                </span>
                {bombStatus && (
                  <span
                    style={{ backgroundColor: bombStatus.color }}
                    className="px-2.5 py-0.5 text-xs font-display uppercase text-[#091118] font-bold rounded-sm flex items-center gap-1"
                  >
                    {bombStatus.label.includes("DEFUSED") ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Bomb className="w-3.5 h-3.5" />
                    )}
                    {bombStatus.label}
                  </span>
                )}
                <a
                  href={buildYouTubeVodUrl(
                    activeMatchMeta?.teams ?? `${atkTeamName} vs ${defTeamName}`,
                    activeMatchMeta?.event ?? "",
                    activeReplay.map,
                    activeMatchMeta?.scheduledStart
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 text-[11px] font-display uppercase bg-[#FF4655]/20 border border-[#FF4655]/60 text-[#ECE8E1] hover:bg-[#FF4655]/35 rounded-sm inline-flex items-center gap-1"
                >
                  Official VOD (YT)
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono-num text-[#00AEEF] uppercase">DEF</span>
                <span className="text-sm font-display uppercase font-bold text-[#ECE8E1]">
                  {defTeamName}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#00AEEF]" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT COLUMN: 5 Attackers HUD */}
            <div className="lg:col-span-3 space-y-2">
              <div className="text-[11px] font-display uppercase tracking-widest text-[#FF4655] px-1">
                Attackers ({atkTeamName})
              </div>
              {attackers.map((p) => (
                <BroadcastPlayerRow
                  key={p.playerId}
                  p={p}
                  accent="#FF4655"
                  selected={inspectedPlayer?.playerId === p.playerId}
                  weaponManifest={weaponManifest}
                  onSelect={() => setSelectedPlayerId(p.playerId)}
                />
              ))}
            </div>

            {/* CENTER COLUMN: True-Square Map + Scrubber + Match Streamer */}
            <div className="lg:col-span-6 space-y-3">
              <div
                ref={boardRef}
                className="relative w-full max-w-[600px] aspect-square mx-auto bg-[#091118] border border-[rgba(236,232,225,0.16)] rounded-md overflow-hidden select-none"
              >
                <img
                  src={getMapImageUrl(displayMap)}
                  alt={`${displayMap} map`}
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-fill pointer-events-none opacity-92"
                />

                {showCallouts &&
                  callouts.map((c) =>
                    c.isSite ? (
                      <div
                        key={`${c.label}-${c.nx}-${c.ny}`}
                        style={{ left: `${c.nx * 100}%`, top: `${c.ny * 100}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-2 py-0.5 rounded bg-[#FF4655]/85 border border-white/40 text-xs font-display font-bold text-white shadow"
                      >
                        {c.siteLetter} SITE
                      </div>
                    ) : (
                      <div
                        key={`${c.label}-${c.nx}-${c.ny}`}
                        style={{ left: `${c.nx * 100}%`, top: `${c.ny * 100}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-[#091118]/75 text-[9px] font-display uppercase text-[#ECE8E1]/65 whitespace-nowrap"
                      >
                        {c.label}
                      </div>
                    )
                  )}

                <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full pointer-events-none z-10">
                  {activeAbilities.map((ab, idx) => {
                    const agColor = ab.isUltimate
                      ? "#FACC15"
                      : AGENT_COLORS[ab.agent] ?? (CATEGORY_STYLE[ab.category]?.color ?? "#00AEEF");
                    const aoePx = Math.max(20, Math.min(100, (ab.aoeRadiusNorm ?? 0.04) * 1000));
                    const cx = ab.castNx * 1000;
                    const cy = ab.castNy * 1000;
                    const px = ab.projNx * 1000;
                    const py = ab.projNy * 1000;
                    const isFlashOrStun = ab.category === "flash" || ab.category === "stall";

                    return (
                      <g key={`rab-svg-${idx}`}>
                        {ab.aoeShape === "corridor" ? (
                          <line
                            x1={cx}
                            y1={cy}
                            x2={px}
                            y2={py}
                            stroke={agColor}
                            strokeWidth={aoePx * 0.85}
                            strokeOpacity={0.22}
                            strokeLinecap="round"
                          />
                        ) : (
                          <circle
                            cx={px}
                            cy={py}
                            r={aoePx}
                            fill={agColor}
                            fillOpacity={0.2}
                            stroke={agColor}
                            strokeOpacity={0.55}
                            strokeWidth={ab.isUltimate ? 3 : 1.5}
                          />
                        )}
                        {Math.hypot(px - cx, py - cy) > 12 && (
                          <line
                            x1={cx}
                            y1={cy}
                            x2={px}
                            y2={py}
                            stroke={agColor}
                            strokeWidth="2.5"
                            strokeDasharray="5 3"
                          />
                        )}
                        {isFlashOrStun && second - ab.t <= 1.5 && (
                          <circle
                            cx={px}
                            cy={py}
                            r={22}
                            fill="none"
                            stroke="#FF4655"
                            strokeWidth="3.5"
                          />
                        )}
                      </g>
                    );
                  })}

                  {activeShots.map((sh, idx) => {
                    if (
                      sh.shooterNx === null ||
                      sh.shooterNy === null ||
                      sh.victimNx === null ||
                      sh.victimNy === null
                    )
                      return null;
                    const isHs = sh.hitbox === "head";
                    return (
                      <g key={`shot-${idx}`}>
                        <line
                          x1={sh.shooterNx * 1000}
                          y1={sh.shooterNy * 1000}
                          x2={sh.victimNx * 1000}
                          y2={sh.victimNy * 1000}
                          stroke={isHs ? "#FACC15" : "#ECE8E1"}
                          strokeWidth={isHs ? 3 : 1.8}
                          strokeOpacity="0.85"
                        />
                        <text
                          x={sh.victimNx * 1000}
                          y={sh.victimNy * 1000 - 24}
                          textAnchor="middle"
                          fill={isHs ? "#FACC15" : "#FF4655"}
                          fontSize="14"
                          fontWeight="800"
                        >
                          -{sh.damage} {isHs ? "HEAD" : sh.hitbox.toUpperCase()}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {activeAbilities.map((ab, idx) => {
                  const icon =
                    getAbilityIconUrl(ab.abilityId, ab.agent, abilityManifest) ??
                    getAgentIconUrl(ab.agent);
                  const agColor = ab.isUltimate
                    ? "#FACC15"
                    : AGENT_COLORS[ab.agent] ?? "#00AEEF";
                  const progress = Math.min(1, Math.max(0.2, (second - ab.t + 0.5) / 1.0));
                  const curX = ab.castNx + (ab.projNx - ab.castNx) * progress;
                  const curY = ab.castNy + (ab.projNy - ab.castNy) * progress;
                  const isSel = selectedAbility === ab;
                  return (
                    <button
                      key={`ab-icon-${idx}`}
                      type="button"
                      onClick={() => setSelectedAbility(isSel ? null : ab)}
                      title={`${ab.abilityName} (${ab.playerName}) — Click to see affected players`}
                      style={{
                        left: `${curX * 100}%`,
                        top: `${curY * 100}%`,
                        borderColor: isSel ? "#FFFFFF" : agColor,
                        boxShadow: ab.isUltimate ? "0 0 12px rgba(250,204,21,0.85)" : undefined,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full border-2 bg-[#091118]/95 p-1 transition-all cursor-pointer ${
                        isSel ? "scale-125 ring-2 ring-white" : "hover:scale-115"
                      }`}
                    >
                      <img src={icon} alt={ab.abilityName} className="w-full h-full object-contain" />
                    </button>
                  );
                })}

                {players.map((p) => {
                  const ring = p.side === "attacker" ? "#FF4655" : "#00AEEF";
                  const isSel = inspectedPlayer?.playerId === p.playerId;
                  const affectedList = affectedPlayerReasons.get(p.playerId);
                  return (
                    <button
                      key={p.playerId}
                      type="button"
                      onClick={() => setSelectedPlayerId(p.playerId)}
                      style={{
                        left: `${p.nx * 100}%`,
                        top: `${p.ny * 100}%`,
                        borderColor: isSel ? "#FFFFFF" : ring,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-full border-2 bg-[#091118] transition-all cursor-pointer ${
                        p.alive ? "w-8 h-8 shadow-lg" : "w-6 h-6 opacity-40 grayscale"
                      } ${isSel ? "ring-2 ring-white scale-115 z-30" : "hover:scale-110"}`}
                    >
                      <img
                        src={getAgentIconUrl(p.agent)}
                        alt={p.agent}
                        draggable={false}
                        className="w-full h-full rounded-full object-cover"
                      />
                      {affectedList && affectedList.length > 0 && (
                        <span
                          title={affectedList.join(" | ")}
                          className="absolute -top-3 -right-2 text-[#FACC15] text-xl font-extrabold drop-shadow pointer-events-none"
                        >
                          ★
                        </span>
                      )}
                      <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-1 bg-[#091118]/85 text-[9px] font-mono-num text-[#ECE8E1] rounded whitespace-nowrap pointer-events-none">
                        {p.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scrubber & Cascading Live Match Loader */}
              {activeReplay && (
                <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-md p-3 space-y-2.5 max-w-[600px] mx-auto">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setSecond((s) => Math.max(0, s - 1));
                        }}
                        className="p-1.5 bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm cursor-pointer"
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlaying((p) => !p)}
                        className="px-3 py-1.5 bg-[#FF4655] text-[#ECE8E1] text-xs font-display uppercase font-bold rounded-sm flex items-center gap-1.5 cursor-pointer"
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
                        className="p-1.5 bg-[#0B131B] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm cursor-pointer"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>

                    <input
                      type="range"
                      aria-label="Timeline Scrubber"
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
                          className={`px-2 py-1 text-xs font-mono-num rounded-sm border cursor-pointer ${
                            speed === sp
                              ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
                              : "bg-[#0B131B] border-[rgba(236,232,225,0.15)] text-[#8B97A4]"
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[rgba(236,232,225,0.08)]">
                    <Radio className="w-3.5 h-3.5 text-[#00AEEF]" />
                    <select
                      aria-label="Competition"
                      value={compFilter}
                      onChange={(e) => {
                        setCompFilter(e.target.value);
                        setSeriesGames([]);
                      }}
                      className="bg-[#0B131B] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1] max-w-[160px]"
                    >
                      <option value="all">All Competitions</option>
                      {comps.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Match Number"
                      value={selectedSeriesId}
                      onChange={(e) => setSelectedSeriesId(e.target.value)}
                      className="bg-[#0B131B] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1] flex-1 min-w-[170px]"
                    >
                      {compMatches.slice(0, 120).map((m, idx) => (
                        <option key={m.seriesId} value={m.seriesId}>
                          M{idx + 1}: {m.teams} ({m.scheduledStart.slice(5, 10)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={apiLoading}
                      onClick={() => fetchSeriesGames(selectedSeriesId)}
                      className="px-2.5 py-1 text-xs font-display uppercase bg-[#0B131B] border border-[#00AEEF] text-[#00AEEF] rounded-sm cursor-pointer"
                    >
                      {apiLoading ? "..." : "Load Match"}
                    </button>
                    {seriesGames.length > 0 && (
                      <>
                        <select
                          value={selectedGameId}
                          onChange={(e) => setSelectedGameId(e.target.value)}
                          className="bg-[#0B131B] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1]"
                        >
                          {seriesGames.map((g, gi) => (
                            <option key={g.gameId} value={g.gameId}>
                              G{gi + 1}: {g.map.toUpperCase()}
                            </option>
                          ))}
                        </select>
                        <select
                          value={selectedRound}
                          onChange={(e) => setSelectedRound(Number(e.target.value))}
                          className="bg-[#0B131B] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1]"
                        >
                          {(seriesGames.find((g) => g.gameId === selectedGameId)?.rounds ?? []).map(
                            (r) => (
                              <option key={r.roundNumber} value={r.roundNumber}>
                                R{r.roundNumber}
                              </option>
                            )
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            loadLiveRound(selectedSeriesId, selectedGameId, selectedRound)
                          }
                          className="px-2.5 py-1 text-xs font-display uppercase bg-[#14B8A6] text-[#0F1923] font-bold rounded-sm cursor-pointer"
                        >
                          Go
                        </button>
                      </>
                    )}
                  </div>
                  {apiError && <div className="text-[11px] text-[#F59E0B]">{apiError}</div>}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: 5 Defenders HUD */}
            <div className="lg:col-span-3 space-y-2">
              <div className="text-[11px] font-display uppercase tracking-widest text-[#00AEEF] px-1">
                Defenders ({defTeamName})
              </div>
              {defenders.map((p) => (
                <BroadcastPlayerRow
                  key={p.playerId}
                  p={p}
                  accent="#00AEEF"
                  selected={inspectedPlayer?.playerId === p.playerId}
                  weaponManifest={weaponManifest}
                  onSelect={() => setSelectedPlayerId(p.playerId)}
                />
              ))}
            </div>
          </div>

          {/* Bottom Detail Strip: Clicked Player Hitbox Card, Clicked Ability Impact, AI Commentary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-md p-4 space-y-3">
              {inspectedPlayer ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={getAgentIconUrl(inspectedPlayer.agent)}
                        alt={inspectedPlayer.agent}
                        className="w-10 h-10 rounded-full border-2 border-[#00AEEF]"
                      />
                      <div>
                        <div className="text-sm font-display uppercase font-bold text-[#ECE8E1]">
                          {inspectedPlayer.name} · {formatAgentName(inspectedPlayer.agent)}
                        </div>
                        <div className="text-xs text-[#8B97A4]">
                          {inspectedPlayer.teamName} · {inspectedPlayer.side.toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono-num text-xs">
                      <span className="text-[#14B8A6] font-bold">
                        {inspectedPlayer.alive ? `${inspectedPlayer.hp} HP` : "ELIMINATED"}
                      </span>
                      <span className="mx-1.5 text-[#8B97A4]">·</span>
                      <span className="text-[#00AEEF]">{inspectedPlayer.armor} Armor</span>
                      <span className="mx-1.5 text-[#8B97A4]">·</span>
                      <span className="text-[#F59E0B]">${inspectedPlayer.money}</span>
                    </div>
                  </div>

                  {(playerDamageLog.dealt.length > 0 || playerDamageLog.taken.length > 0) ? (
                    <div className="bg-[#0B131B] p-2.5 rounded-sm space-y-1 text-[11px] font-mono-num">
                      <span className="text-[10px] font-display uppercase text-[#8B97A4] flex items-center gap-1">
                        <Crosshair className="w-3 h-3 text-[#FF4655]" />
                        Hitbox & HP Combat Log (up to T+{second}s)
                      </span>
                      {playerDamageLog.dealt.map((d, i) => (
                        <div key={`dl-${i}`} className="text-[#14B8A6]">
                          T+{Math.round(d.t)}s: Hit {d.victimName} in{" "}
                          <strong>{d.hitbox.toUpperCase()}</strong> (-{d.damage} HP, {d.source})
                        </div>
                      ))}
                      {playerDamageLog.taken.map((d, i) => (
                        <div key={`tk-${i}`} className="text-[#FF4655]">
                          T+{Math.round(d.t)}s: Took -{d.damage} HP ({d.hitbox.toUpperCase()}) from{" "}
                          {d.shooterName} ({d.source})
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-[#8B97A4]">
                      No gunshot damage dealt or taken by {inspectedPlayer.name} up to T+{second}s.
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs text-[#8B97A4] flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Click any player to inspect HP, weapon, hitbox hits, and credits.
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-3">
              {selectedAbility && (
                <div className="bg-[#16222F] border border-[#FACC15]/60 rounded-md p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-display uppercase font-bold text-[#FACC15]">
                      {selectedAbility.abilityName} {selectedAbility.isUltimate ? "(ULTIMATE)" : ""} —{" "}
                      {selectedAbility.playerName}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAbility(null)}
                      className="text-xs text-[#8B97A4] hover:text-[#ECE8E1] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="text-xs bg-[#0B131B] p-2.5 rounded-sm">
                    {selectedAbility.affectedPlayers && selectedAbility.affectedPlayers.length > 0 ? (
                      selectedAbility.affectedPlayers.map((ap, i) => (
                        <div key={i} className="flex justify-between text-[#ECE8E1] font-mono-num">
                          <span>
                            ★ {ap.playerName} ({ap.side.toUpperCase()})
                          </span>
                          <span className="text-[#FACC15]">{ap.reason}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-[#8B97A4]">
                        No damage or kill-assist events linked to this cast in GRID.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {showCommentary && roundCommentary && (
                <div className="bg-[#16222F] border border-[#F59E0B]/50 rounded-md p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-display uppercase tracking-widest text-[#F59E0B] flex items-center gap-1.5">
                      <Bot className="w-4 h-4" />
                      AI Round & Player Analyst
                    </h3>
                    <span className="text-[11px] font-mono-num text-[#8B97A4]">
                      {roundCommentary.headline}
                    </span>
                  </div>
                  {roundCommentary.playerVerdict && (
                    <div className="bg-[#0B131B] border-l-2 border-[#00AEEF] p-2.5 text-xs text-[#ECE8E1]">
                      {roundCommentary.playerVerdict}
                    </div>
                  )}
                  <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                    {roundCommentary.timeline.map((line, idx) => (
                      <div key={idx} className="text-xs flex gap-2 text-[#ECE8E1]/90">
                        <span className="font-mono-num text-[#00AEEF] shrink-0">T+{line.t}s</span>
                        <span>{line.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* FREE MODE: 2-Column Coach Whiteboard */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <div
              ref={boardRef}
              onPointerDown={handleBoardPointerDown}
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardPointerUp}
              className={`relative w-full max-w-[640px] aspect-square mx-auto bg-[#091118] border border-[rgba(236,232,225,0.16)] rounded-md overflow-hidden select-none touch-none ${
                freeTool !== "move" ? "cursor-crosshair" : ""
              }`}
            >
              <img
                src={getMapImageUrl(displayMap)}
                alt={`${displayMap} map`}
                draggable={false}
                className="absolute inset-0 w-full h-full object-fill pointer-events-none opacity-92"
              />
              {showCallouts &&
                callouts.map((c) =>
                  c.isSite ? (
                    <div
                      key={`${c.label}-${c.nx}-${c.ny}`}
                      style={{ left: `${c.nx * 100}%`, top: `${c.ny * 100}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-2 py-0.5 rounded bg-[#FF4655]/85 border border-white/40 text-xs font-display font-bold text-white shadow"
                    >
                      {c.siteLetter} SITE
                    </div>
                  ) : (
                    <div
                      key={`${c.label}-${c.nx}-${c.ny}`}
                      style={{ left: `${c.nx * 100}%`, top: `${c.ny * 100}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-[#091118]/75 text-[10px] font-display uppercase text-[#ECE8E1]/70 whitespace-nowrap"
                    >
                      {c.label}
                    </div>
                  )
                )}

              <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full pointer-events-none z-10">
                <defs>
                  {["#FF4655", "#00AEEF", "#F59E0B", "#14B8A6"].map((col) => (
                    <marker
                      key={col}
                      id={`fwb-arr-${col.slice(1)}`}
                      viewBox="0 0 10 10"
                      refX="7"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill={col} />
                    </marker>
                  ))}
                </defs>
                {freeTraps.map((tr) => (
                  <circle
                    key={`ring-${tr.id}`}
                    cx={tr.nx * 1000}
                    cy={tr.ny * 1000}
                    r={tr.radiusNorm * 1000}
                    fill={tr.color}
                    fillOpacity={selectedTrapId === tr.id ? 0.3 : 0.16}
                    stroke={tr.color}
                    strokeWidth={selectedTrapId === tr.id ? 2.5 : 1.5}
                    strokeDasharray="4 3"
                  />
                ))}
                {[...strokes, ...(activeStroke ? [activeStroke] : [])].map((st) => {
                  if (st.kind === "arrow" && st.points.length >= 2) {
                    const p0 = st.points[0];
                    const p1 = st.points[st.points.length - 1];
                    return (
                      <line
                        key={st.id}
                        x1={p0.nx * 1000}
                        y1={p0.ny * 1000}
                        x2={p1.nx * 1000}
                        y2={p1.ny * 1000}
                        stroke={st.color}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        markerEnd={`url(#fwb-arr-${st.color.slice(1)})`}
                      />
                    );
                  }
                  if (st.kind === "pen" && st.points.length >= 2) {
                    const d = st.points
                      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.nx * 1000} ${p.ny * 1000}`)
                      .join(" ");
                    return (
                      <path
                        key={st.id}
                        d={d}
                        fill="none"
                        stroke={st.color}
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  }
                  return null;
                })}
              </svg>

              {freeTraps.map((tr) => (
                <div
                  key={tr.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedTrapId(tr.id);
                    if (freeTool === "move") setDraggingTrapId(tr.id);
                  }}
                  style={{
                    left: `${tr.nx * 100}%`,
                    top: `${tr.ny * 100}%`,
                    borderColor: selectedTrapId === tr.id ? "#FFFFFF" : tr.color,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full border-2 bg-[#091118]/95 p-1 cursor-grab active:cursor-grabbing shadow-lg"
                >
                  <img
                    src={tr.icon}
                    alt={tr.abilityName}
                    draggable={false}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                  <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-1 bg-[#091118]/90 text-[9px] font-mono-num text-[#ECE8E1] rounded whitespace-nowrap pointer-events-none">
                    {tr.abilityName}
                  </span>
                </div>
              ))}

              {freeTokens.map((tk) => {
                const ring = tk.side === "attacker" ? "#FF4655" : "#00AEEF";
                const isSel = selectedFreeToken?.id === tk.id;
                return (
                  <div
                    key={tk.id}
                    onPointerDown={(e) => {
                      if (freeTool !== "move") return;
                      e.stopPropagation();
                      setSelectedFreeTokenId(tk.id);
                      setSelectedTrapId(null);
                      setDraggingTokenId(tk.id);
                    }}
                    style={{
                      left: `${tk.nx * 100}%`,
                      top: `${tk.ny * 100}%`,
                      borderColor: isSel ? "#FFFFFF" : ring,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border-2 bg-[#091118] shadow-xl select-none ${
                      freeTool === "move"
                        ? "cursor-grab active:cursor-grabbing"
                        : "pointer-events-none"
                    } ${isSel ? "ring-2 ring-white scale-110 z-30" : ""}`}
                  >
                    <img
                      src={getAgentIconUrl(tk.agent)}
                      alt={tk.agent}
                      draggable={false}
                      className="w-full h-full rounded-full object-cover pointer-events-none"
                    />
                    <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-1 bg-[#091118]/90 text-[9px] font-mono-num text-[#ECE8E1] rounded whitespace-nowrap pointer-events-none">
                      {tk.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {/* Team Presets */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-md p-4 space-y-2.5">
              <h3 className="text-xs font-display uppercase tracking-widest text-[#00AEEF] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Load Team Rosters (e.g. Cloud9 vs Sentinels)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] font-display uppercase text-[#FF4655] block mb-1">
                    Attack Team
                  </span>
                  <select
                    value={atkTeamPreset}
                    onChange={(e) => applyTeamPreset("attacker", e.target.value)}
                    className="w-full bg-[#0B131B] border border-[rgba(236,232,225,0.18)] text-xs px-2 py-1.5 rounded-sm text-[#ECE8E1]"
                  >
                    <option value="custom">Custom Attack Roster</option>
                    {teamPresetNames.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] font-display uppercase text-[#00AEEF] block mb-1">
                    Defense Team
                  </span>
                  <select
                    value={defTeamPreset}
                    onChange={(e) => applyTeamPreset("defender", e.target.value)}
                    className="w-full bg-[#0B131B] border border-[rgba(236,232,225,0.18)] text-xs px-2 py-1.5 rounded-sm text-[#ECE8E1]"
                  >
                    <option value="custom">Custom Defense Roster</option>
                    {teamPresetNames.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 10 Player Slots */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-md p-4 space-y-2.5">
              <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
                Select Player (Drag on Map · Place Abilities Above)
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {freeTokens.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => setSelectedFreeTokenId(tk.id)}
                    className={`px-2.5 py-1.5 rounded-sm border text-left flex items-center gap-2 cursor-pointer ${
                      selectedFreeToken?.id === tk.id
                        ? "bg-[#1B2D3E] border-[#ECE8E1]"
                        : "bg-[#0B131B] border-[rgba(236,232,225,0.1)]"
                    }`}
                  >
                    <img
                      src={getAgentIconUrl(tk.agent)}
                      alt={tk.agent}
                      className="w-6 h-6 rounded-full border shrink-0"
                      style={{ borderColor: tk.side === "attacker" ? "#FF4655" : "#00AEEF" }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#ECE8E1] truncate">
                        {tk.label}
                      </div>
                      <div className="text-[10px] text-[#8B97A4] uppercase">
                        {tk.side === "attacker" ? "ATK" : "DEF"} · {formatAgentName(tk.agent)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Clear, Explicit Player Rename & Agent Swap */}
            {selectedFreeToken && (
              <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-md p-4 space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-display uppercase tracking-wider text-[#00AEEF] flex items-center gap-1.5">
                    <Pencil className="w-3.5 h-3.5" />
                    Rename Selected Player (Shown Under Map Icon):
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Rename Selected Player"
                      placeholder="Type player name (e.g. OXY or zekken)..."
                      value={selectedFreeToken.label}
                      onChange={(e) =>
                        setFreeTokens((prev) =>
                          prev.map((t) =>
                            t.id === selectedFreeToken.id ? { ...t, label: e.target.value } : t
                          )
                        )
                      }
                      className="flex-1 bg-[#0B131B] border border-[#00AEEF]/50 px-3 py-1.5 text-xs text-[#ECE8E1] rounded-sm focus:outline-none focus:border-[#00AEEF]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFreeTokens((prev) =>
                          prev.map((t) =>
                            t.id === selectedFreeToken.id
                              ? { ...t, side: t.side === "attacker" ? "defender" : "attacker" }
                              : t
                          )
                        )
                      }
                      className="px-2.5 py-1.5 text-[10px] font-display uppercase bg-[#0B131B] border border-[rgba(236,232,225,0.2)] text-[#ECE8E1] rounded-sm cursor-pointer"
                    >
                      Side: {selectedFreeToken.side.toUpperCase()}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-display uppercase tracking-wider text-[#8B97A4] block">
                    Swap Agent Face for {selectedFreeToken.label || "Player"}:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_AGENTS.map((ag) => (
                      <button
                        key={ag}
                        type="button"
                        title={formatAgentName(ag)}
                        onClick={() =>
                          setFreeTokens((prev) =>
                            prev.map((t) =>
                              t.id === selectedFreeToken.id ? { ...t, agent: ag } : t
                            )
                          )
                        }
                        className={`w-8 h-8 rounded-full border-2 overflow-hidden cursor-pointer ${
                          selectedFreeToken.agent === ag
                            ? "border-[#00AEEF] scale-110"
                            : "border-[rgba(236,232,225,0.15)] opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={getAgentIconUrl(ag)}
                          alt={ag}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function BroadcastPlayerRow({
  p,
  accent,
  selected,
  weaponManifest,
  onSelect,
}: {
  p: ReplayPlayerState;
  accent: string;
  selected: boolean;
  weaponManifest: Record<string, string>;
  onSelect: () => void;
}) {
  const wImg = getWeaponIconUrl(p.equippedWeapon, weaponManifest);
  const hpPct = p.alive ? Math.max(0, Math.min(100, p.hp)) : 0;

  return (
    <button
      type="button"
      onClick={onSelect}
      style={{ borderLeftColor: selected ? "#FFFFFF" : accent }}
      className={`w-full text-left bg-[#16222F] hover:bg-[#1B2A3B] border border-[rgba(236,232,225,0.12)] border-l-4 rounded-sm p-2.5 space-y-1.5 transition cursor-pointer ${
        selected ? "ring-1 ring-white/70" : ""
      } ${!p.alive ? "opacity-45" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={getAgentIconUrl(p.agent)}
            alt={p.agent}
            className="w-7 h-7 rounded-full border border-[rgba(236,232,225,0.2)] shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#ECE8E1] truncate">{p.name}</div>
            <div className="text-[10px] font-mono-num text-[#8B97A4]">
              {p.kills}/{p.deaths}/{p.assists} · ${p.money}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {wImg && (
            <img
              src={wImg}
              alt={p.equippedWeapon}
              title={p.equippedWeapon}
              className="h-4 w-auto object-contain opacity-90"
            />
          )}
          <span className="text-xs font-mono-num font-bold text-[#14B8A6]">
            {p.alive ? p.hp : "0"}
          </span>
          <span className="text-[10px] font-mono-num text-[#00AEEF] flex items-center">
            <Shield className="w-2.5 h-2.5 mr-0.5" />
            {p.armor}
          </span>
        </div>
      </div>

      {/* Live HP Bar */}
      <div className="h-1 bg-[#0B131B] rounded-full overflow-hidden">
        <div
          className="h-full transition-all"
          style={{
            width: `${hpPct}%`,
            backgroundColor: hpPct > 50 ? "#14B8A6" : hpPct > 20 ? "#F59E0B" : "#FF4655",
          }}
        />
      </div>
    </button>
  );
}

function ToolBtn({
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
      className={`px-2.5 py-1 text-xs font-display uppercase rounded-sm border flex items-center gap-1.5 cursor-pointer ${
        active
          ? "bg-[#00AEEF] border-[#00AEEF] text-[#0F1923] font-bold"
          : "bg-[#0B131B] border-[rgba(236,232,225,0.14)] text-[#ECE8E1]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
