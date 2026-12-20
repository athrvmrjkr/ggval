"use client";

import React from "react";
import {
  ArrowRight,
  Bomb,
  Eraser,
  Hand,
  Move,
  Pause,
  Pencil,
  Play,
  Radio,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Undo2,
  User,
} from "lucide-react";
import {
  ALL_AGENTS,
  ALL_MAPS,
  CATEGORY_STYLE,
  formatAgentName,
  getAgentIconUrl,
  getMapImageUrl,
  type MapTransformInfo,
} from "@/lib/assets";
import type { CatalogMatch, ReplayPlayerState, RoundReplay } from "@/lib/types";

interface ReplayAndFreeBoardProps {
  demoReplays: RoundReplay[];
  catalogMatches: CatalogMatch[];
  mapTransforms: Record<string, MapTransformInfo>;
}

interface FreeToken {
  id: string;
  label: string;
  agent: string;
  side: "attacker" | "defender";
  nx: number;
  ny: number;
}

interface DrawStroke {
  id: string;
  kind: "pen" | "arrow" | "marker";
  color: string;
  points: { nx: number; ny: number }[];
  markerLabel?: string;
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

  // --- Free Mode (Coach Whiteboard) State ---
  const [freeMap, setFreeMap] = React.useState<string>(demoReplays[0]?.map ?? "ascent");
  const [freeTokens, setFreeTokens] = React.useState<FreeToken[]>(DEFAULT_FREE_TOKENS);
  const [selectedFreeTokenId, setSelectedFreeTokenId] = React.useState<string>("a1");
  const [freeTool, setFreeTool] = React.useState<"move" | "arrow" | "pen" | "marker">("move");
  const [drawColor, setDrawColor] = React.useState<string>("#FF4655");
  const [markerType, setMarkerType] = React.useState<string>("SMOKE");
  const [strokes, setStrokes] = React.useState<DrawStroke[]>([]);
  const [activeStroke, setActiveStroke] = React.useState<DrawStroke | null>(null);
  const [draggingTokenId, setDraggingTokenId] = React.useState<string | null>(null);
  const [showCallouts, setShowCallouts] = React.useState<boolean>(true);
  const [notes, setNotes] = React.useState<string>("");

  const boardRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!activeReplay && demoReplays.length > 0) {
      setActiveReplay(demoReplays[0]);
      setFreeMap(demoReplays[0].map);
    }
  }, [demoReplays, activeReplay]);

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

  const currentFrame = React.useMemo(() => {
    if (!activeReplay || activeReplay.frames.length === 0) return null;
    return (
      activeReplay.frames[Math.min(second, activeReplay.frames.length - 1)] ??
      activeReplay.frames[0]
    );
  }, [activeReplay, second]);

  const players = currentFrame?.players ?? [];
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
    return activeReplay.killEvents.filter((k) => k.t <= second).slice(-4).reverse();
  }, [activeReplay, second]);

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

  function getRelativeCoords(e: React.PointerEvent<HTMLElement>): { nx: number; ny: number } {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { nx: 0.5, ny: 0.5 };
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    return { nx, ny };
  }

  function handleBoardPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (boardMode !== "free") return;
    if (freeTool === "move") return;
    const pt = getRelativeCoords(e);
    if (freeTool === "marker") {
      setStrokes((prev) => [
        ...prev,
        {
          id: `mk-${Date.now()}`,
          kind: "marker",
          color: drawColor,
          points: [pt],
          markerLabel: markerType,
        },
      ]);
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

    if (activeStroke) {
      setActiveStroke((prev) => {
        if (!prev) return null;
        if (prev.kind === "arrow") {
          return { ...prev, points: [prev.points[0], pt] };
        }
        return { ...prev, points: [...prev.points, pt] };
      });
    }
  }

  function handleBoardPointerUp() {
    if (draggingTokenId) {
      setDraggingTokenId(null);
    }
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
        `API unreachable at ${API_BASE}. Run \`uvicorn api.main:app --port 7860\` to stream all 857 matches, or use the pre-loaded Cloud9 rounds.`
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

  const displayMap = boardMode === "free" ? freeMap : activeReplay?.map ?? "ascent";
  const callouts = React.useMemo(() => {
    const raw = mapTransforms[displayMap]?.callouts ?? [];
    const out: typeof raw = [];
    for (const c of raw) {
      if (!out.some((o) => Math.hypot(o.nx - c.nx, o.ny - c.ny) < 0.11)) {
        out.push(c);
      }
    }
    return out;
  }, [mapTransforms, displayMap]);

  const bombPlanted =
    boardMode === "replay" &&
    activeReplay?.bombPlantedSec !== null &&
    activeReplay?.bombPlantedSec !== undefined &&
    second >= activeReplay.bombPlantedSec;

  const selectedFreeToken = freeTokens.find((t) => t.id === selectedFreeTokenId) ?? freeTokens[0];

  return (
    <div className="space-y-4">
      {/* Top Mode Switcher: Replay vs Free Mode Coach Whiteboard */}
      <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-[#0F1923] p-1 rounded-sm border border-[rgba(236,232,225,0.12)]">
          <button
            type="button"
            onClick={() => setBoardMode("replay")}
            className={`px-3 py-1.5 text-xs font-display uppercase rounded-sm flex items-center gap-1.5 cursor-pointer transition ${
              boardMode === "replay"
                ? "bg-[#FF4655] text-[#ECE8E1] font-bold"
                : "text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            Round Replay (GRID Data)
          </button>
          <button
            type="button"
            onClick={() => setBoardMode("free")}
            className={`px-3 py-1.5 text-xs font-display uppercase rounded-sm flex items-center gap-1.5 cursor-pointer transition ${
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
                  }}
                  className={`px-2.5 py-1 text-xs font-mono-num rounded-sm border cursor-pointer ${
                    isCur
                      ? "bg-[#00AEEF]/20 border-[#00AEEF] text-[#00AEEF] font-bold"
                      : "bg-[#0F1923] border-[rgba(236,232,225,0.14)] text-[#ECE8E1]"
                  }`}
                >
                  {rep.map.toUpperCase()} R{rep.roundNumber} (#{rep.seriesId})
                </button>
              );
            })}

            {activeReplay && (
              <button
                type="button"
                onClick={openSnapshotInFreeMode}
                className="px-3 py-1 text-xs font-display uppercase rounded-sm bg-[#14B8A6] text-[#0F1923] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Freeze Into Free Mode
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Free Mode Map"
              value={freeMap}
              onChange={(e) => setFreeMap(e.target.value)}
              className="bg-[#0F1923] border border-[rgba(236,232,225,0.18)] text-xs px-2.5 py-1.5 rounded-sm text-[#ECE8E1] uppercase"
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
              className="px-2.5 py-1.5 text-xs bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm cursor-pointer"
            >
              Callouts: {showCallouts ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFreeTokens(DEFAULT_FREE_TOKENS);
                setStrokes([]);
              }}
              className="px-2.5 py-1.5 text-xs bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#8B97A4] hover:text-[#ECE8E1] rounded-sm flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Board
            </button>
          </div>
        )}
      </div>

      {/* Free Mode Drawing Toolbar */}
      {boardMode === "free" && (
        <div className="bg-[#16222F]/90 border border-[#00AEEF]/35 rounded-sm px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolBtn
              active={freeTool === "move"}
              onClick={() => setFreeTool("move")}
              icon={<Move className="w-3.5 h-3.5" />}
              label="Drag Agents"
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
            <ToolBtn
              active={freeTool === "marker"}
              onClick={() => setFreeTool("marker")}
              icon={<Eraser className="w-3.5 h-3.5" />}
              label="Drop Marker"
            />

            {freeTool === "marker" && (
              <select
                value={markerType}
                onChange={(e) => setMarkerType(e.target.value)}
                className="bg-[#0F1923] border border-[rgba(236,232,225,0.2)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1]"
              >
                <option value="SMOKE">Smoke</option>
                <option value="TRAP">Sentinel Trap</option>
                <option value="RECON">Recon Scan</option>
                <option value="SPIKE">Spike</option>
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={() => setStrokes((prev) => prev.slice(0, -1))}
              className="px-2 py-1 text-xs bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => setStrokes([])}
              className="px-2 py-1 text-xs bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#FF4655] rounded-sm flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Ink
            </button>
          </div>
        </div>
      )}

      {/* Main Split: Real Map Board (Left) + Inspector / Roster / Coach Notes (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div
            ref={boardRef}
            onPointerDown={handleBoardPointerDown}
            onPointerMove={handleBoardPointerMove}
            onPointerUp={handleBoardPointerUp}
            className={`relative w-full aspect-square max-h-[660px] bg-[#091118] border border-[rgba(236,232,225,0.15)] rounded-sm overflow-hidden select-none touch-none ${
              boardMode === "free" && freeTool !== "move" ? "cursor-crosshair" : ""
            }`}
          >
            {/* Official Map Image */}
            <img
              src={getMapImageUrl(displayMap)}
              alt={`${displayMap} map`}
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-90"
            />

            {/* Callouts */}
            {showCallouts &&
              callouts.map((c) => (
                <div
                  key={`${c.label}-${c.nx}-${c.ny}`}
                  style={{ left: `${c.nx * 100}%`, top: `${c.ny * 100}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-[#091118]/75 text-[10px] font-display uppercase text-[#ECE8E1]/70 whitespace-nowrap"
                >
                  {c.label}
                </div>
              ))}

            {/* Top HUD Stamp */}
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2 pointer-events-none">
              <span className="px-2.5 py-1 text-xs font-display uppercase bg-[#091118]/85 border border-[rgba(236,232,225,0.16)] text-[#ECE8E1] rounded-sm">
                {displayMap} {boardMode === "replay" && activeReplay ? `· R${activeReplay.roundNumber} · T+${second}s` : "· FREE MODE"}
              </span>
              {bombPlanted && (
                <span className="px-2 py-1 text-xs font-display uppercase bg-[#FF4655] text-[#ECE8E1] font-bold rounded-sm flex items-center gap-1 animate-pulse">
                  <Bomb className="w-3.5 h-3.5" />
                  SPIKE PLANTED
                </span>
              )}
            </div>

            {/* SVG Layer for Replay Ability Vectors + Whiteboard Drawings */}
            <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full pointer-events-none z-10">
              <defs>
                {["#FF4655", "#00AEEF", "#F59E0B", "#14B8A6"].map((col) => (
                  <marker
                    key={col}
                    id={`wb-arr-${col.slice(1)}`}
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

              {/* Replay ability vectors */}
              {boardMode === "replay" &&
                activeAbilities.map((ab, idx) => {
                  const st = CATEGORY_STYLE[ab.category] ?? { color: "#F59E0B" };
                  return (
                    <g key={`rab-${idx}`}>
                      <line
                        x1={ab.castNx * 1000}
                        y1={ab.castNy * 1000}
                        x2={ab.projNx * 1000}
                        y2={ab.projNy * 1000}
                        stroke={st.color}
                        strokeWidth="3"
                        strokeDasharray="5 3"
                      />
                      <circle
                        cx={ab.projNx * 1000}
                        cy={ab.projNy * 1000}
                        r={14}
                        fill={st.color}
                        fillOpacity="0.28"
                        stroke={st.color}
                        strokeWidth="2"
                      />
                    </g>
                  );
                })}

              {/* Whiteboard Arrows & Pen Strokes */}
              {boardMode === "free" &&
                [...strokes, ...(activeStroke ? [activeStroke] : [])].map((st) => {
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
                        markerEnd={`url(#wb-arr-${st.color.slice(1)})`}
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
                  if (st.kind === "marker" && st.points[0]) {
                    const p = st.points[0];
                    return (
                      <g key={st.id}>
                        <circle
                          cx={p.nx * 1000}
                          cy={p.ny * 1000}
                          r={26}
                          fill={st.color}
                          fillOpacity="0.24"
                          stroke={st.color}
                          strokeWidth="2.5"
                          strokeDasharray="4 3"
                        />
                        <text
                          x={p.nx * 1000}
                          y={p.ny * 1000 + 1}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#ECE8E1"
                          fontSize="12"
                          fontWeight="800"
                        >
                          {st.markerLabel}
                        </text>
                      </g>
                    );
                  }
                  return null;
                })}
            </svg>

            {/* Replay Mode: 10 Real Agent Face Tokens */}
            {boardMode === "replay" &&
              players.map((p) => {
                const isAtk = p.side === "attacker";
                const ring = isAtk ? "#FF4655" : "#00AEEF";
                const isSel = inspectedPlayer?.playerId === p.playerId;
                return (
                  <button
                    key={p.playerId}
                    type="button"
                    onClick={() => setSelectedPlayerId(p.playerId)}
                    style={{
                      left: `${p.nx * 100}%`,
                      top: `${p.ny * 100}%`,
                      borderColor: isSel ? "#ECE8E1" : ring,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-full border-2 bg-[#091118] transition-all cursor-pointer ${
                      p.alive ? "w-9 h-9 shadow-lg" : "w-7 h-7 opacity-40 grayscale"
                    } ${isSel ? "ring-2 ring-white scale-115 z-30" : "hover:scale-110"}`}
                  >
                    <img
                      src={getAgentIconUrl(p.agent)}
                      alt={p.agent}
                      draggable={false}
                      className="w-full h-full rounded-full object-cover"
                    />
                    <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-1 bg-[#091118]/85 text-[9px] font-mono-num text-[#ECE8E1] rounded whitespace-nowrap pointer-events-none">
                      {p.name}
                    </span>
                  </button>
                );
              })}

            {/* Free Mode: 10 Draggable Real Agent Face Tokens */}
            {boardMode === "free" &&
              freeTokens.map((tk) => {
                const ring = tk.side === "attacker" ? "#FF4655" : "#00AEEF";
                const isSel = selectedFreeToken?.id === tk.id;
                return (
                  <div
                    key={tk.id}
                    onPointerDown={(e) => {
                      if (freeTool !== "move") return;
                      e.stopPropagation();
                      setSelectedFreeTokenId(tk.id);
                      setDraggingTokenId(tk.id);
                    }}
                    style={{
                      left: `${tk.nx * 100}%`,
                      top: `${tk.ny * 100}%`,
                      borderColor: isSel ? "#ECE8E1" : ring,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border-2 bg-[#091118] shadow-xl select-none ${
                      freeTool === "move" ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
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

          {/* Replay Timeline Controls OR Live 857-Series Loader */}
          {boardMode === "replay" && activeReplay && (
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setSecond((s) => Math.max(0, s - 1));
                    }}
                    className="p-1.5 bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm cursor-pointer"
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
                    className="p-1.5 bg-[#0F1923] border border-[rgba(236,232,225,0.15)] text-[#ECE8E1] rounded-sm cursor-pointer"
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
                          : "bg-[#0F1923] border-[rgba(236,232,225,0.15)] text-[#8B97A4]"
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Stream any of the 857 matches */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[rgba(236,232,225,0.08)]">
                <Radio className="w-3.5 h-3.5 text-[#00AEEF]" />
                <select
                  value={selectedSeriesId}
                  onChange={(e) => setSelectedSeriesId(e.target.value)}
                  className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1] flex-1 min-w-[200px]"
                >
                  {catalogMatches.slice(0, 120).map((m) => (
                    <option key={m.seriesId} value={m.seriesId}>
                      [{m.year}] {m.teams} (#{m.seriesId})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={apiLoading}
                  onClick={() => fetchSeriesGames(selectedSeriesId)}
                  className="px-2.5 py-1 text-xs font-display uppercase bg-[#0F1923] border border-[#00AEEF] text-[#00AEEF] rounded-sm cursor-pointer"
                >
                  {apiLoading ? "Loading..." : "Load Live Match"}
                </button>
                {seriesGames.length > 0 && (
                  <>
                    <select
                      value={selectedGameId}
                      onChange={(e) => setSelectedGameId(e.target.value)}
                      className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1]"
                    >
                      {seriesGames.map((g) => (
                        <option key={g.gameId} value={g.gameId}>
                          {g.map.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedRound}
                      onChange={(e) => setSelectedRound(Number(e.target.value))}
                      className="bg-[#0F1923] border border-[rgba(236,232,225,0.16)] text-xs px-2 py-1 rounded-sm text-[#ECE8E1]"
                    >
                      {(seriesGames.find((g) => g.gameId === selectedGameId)?.rounds ?? []).map((r) => (
                        <option key={r.roundNumber} value={r.roundNumber}>
                          R{r.roundNumber}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => loadLiveRound(selectedSeriesId, selectedGameId, selectedRound)}
                      className="px-2.5 py-1 text-xs font-display uppercase bg-[#14B8A6] text-[#0F1923] font-bold rounded-sm cursor-pointer"
                    >
                      Play
                    </button>
                  </>
                )}
              </div>
              {apiError && <div className="text-[11px] text-[#F59E0B]">{apiError}</div>}
            </div>
          )}
        </div>

        {/* Right Side Panel: Player Inspector (Replay) OR Token & Notes Panel (Free Mode) */}
        <div className="lg:col-span-5 space-y-4">
          {boardMode === "replay" ? (
            <>
              <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-3">
                {inspectedPlayer ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img
                          src={getAgentIconUrl(inspectedPlayer.agent)}
                          alt={inspectedPlayer.agent}
                          className="w-11 h-11 rounded-full border-2 border-[#00AEEF]"
                        />
                        <div>
                          <div className="text-base font-display uppercase font-bold text-[#ECE8E1]">
                            {inspectedPlayer.name} · {formatAgentName(inspectedPlayer.agent)}
                          </div>
                          <div className="text-xs text-[#8B97A4]">
                            {inspectedPlayer.teamName} · {inspectedPlayer.side.toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono-num text-xs">
                        <div className="text-[#14B8A6] font-bold">
                          {inspectedPlayer.alive ? `${inspectedPlayer.hp} HP` : "ELIMINATED"}
                        </div>
                        <div className="text-[#8B97A4] flex items-center justify-end gap-1">
                          <Shield className="w-3 h-3 text-[#00AEEF]" />
                          {inspectedPlayer.armor} · ${inspectedPlayer.money}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#8B97A4] mr-1">Weapons:</span>
                      {inspectedPlayer.weapons.map((w) => (
                        <span
                          key={w}
                          className={`px-2 py-0.5 text-[11px] font-mono-num uppercase rounded-sm border ${
                            w === inspectedPlayer.equippedWeapon
                              ? "bg-[#FF4655]/20 border-[#FF4655] text-[#ECE8E1] font-bold"
                              : "bg-[#0F1923] border-[rgba(236,232,225,0.14)] text-[#8B97A4]"
                          }`}
                        >
                          {w}
                        </span>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[11px]">
                      {inspectedPlayer.abilities.map((ab) => (
                        <div
                          key={ab.id}
                          className="bg-[#0F1923] px-2.5 py-1 rounded-sm flex items-center justify-between"
                        >
                          <span className="truncate text-[#ECE8E1]">{ab.id}</span>
                          <span className="text-[#00AEEF] font-bold">{ab.charges}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-[#8B97A4] flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Click any agent face on the map to inspect HP, weapon, shield, and credits.
                  </div>
                )}
              </div>

              {/* Clean 10-Player Roster List */}
              <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-2">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
                  Live Players (T+{second}s)
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {players.map((p) => {
                    const isSel = inspectedPlayer?.playerId === p.playerId;
                    return (
                      <button
                        key={p.playerId}
                        type="button"
                        onClick={() => setSelectedPlayerId(p.playerId)}
                        className={`px-2.5 py-1.5 rounded-sm border text-left flex items-center gap-2 cursor-pointer ${
                          isSel
                            ? "bg-[#1B2938] border-[#ECE8E1]"
                            : "bg-[#0F1923] border-[rgba(236,232,225,0.1)]"
                        } ${!p.alive ? "opacity-45" : ""}`}
                      >
                        <img
                          src={getAgentIconUrl(p.agent)}
                          alt={p.agent}
                          className="w-6 h-6 rounded-full shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#ECE8E1] truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] font-mono-num text-[#8B97A4] uppercase truncate">
                            {p.equippedWeapon} · {p.alive ? `${p.hp}HP` : "DEAD"}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {recentKills.length > 0 && (
                  <div className="pt-2 border-t border-[rgba(236,232,225,0.08)] space-y-1 text-[11px] font-mono-num">
                    {recentKills.map((k, idx) => (
                      <div key={idx} className="flex justify-between text-[#8B97A4]">
                        <span>
                          <strong className="text-[#00AEEF]">{k.killerName}</strong> [{k.killerWeapon}] →{" "}
                          <strong className="text-[#FF4655]">{k.victimName}</strong>
                        </span>
                        <span>T+{Math.round(k.t)}s</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Free Mode Side Controls: Swap Any Agent Face + Coach Notes */
            <div className="space-y-4">
              <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-3">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#00AEEF]">
                  1. Select Player Token & Drag on Map
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {freeTokens.map((tk) => (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => setSelectedFreeTokenId(tk.id)}
                      className={`px-2.5 py-1.5 rounded-sm border text-left flex items-center gap-2 cursor-pointer ${
                        selectedFreeToken?.id === tk.id
                          ? "bg-[#1B2938] border-[#ECE8E1]"
                          : "bg-[#0F1923] border-[rgba(236,232,225,0.1)]"
                      }`}
                    >
                      <img
                        src={getAgentIconUrl(tk.agent)}
                        alt={tk.agent}
                        className="w-6 h-6 rounded-full border shrink-0"
                        style={{
                          borderColor: tk.side === "attacker" ? "#FF4655" : "#00AEEF",
                        }}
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

              {selectedFreeToken && (
                <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
                      2. Swap Agent for {selectedFreeToken.label}
                    </h3>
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
                      className="px-2 py-0.5 text-[10px] font-display uppercase bg-[#0F1923] border border-[rgba(236,232,225,0.2)] text-[#ECE8E1] rounded-sm cursor-pointer"
                    >
                      Flip Side ({selectedFreeToken.side.toUpperCase()})
                    </button>
                  </div>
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
              )}

              <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-2">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
                  3. Coach Review Notes (What Went Wrong / Right)
                </h3>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write talking points for players (e.g., Omen hold Market instead of peeking Mid at 0:18)..."
                  className="w-full bg-[#0F1923] border border-[rgba(236,232,225,0.16)] rounded-sm p-2.5 text-xs text-[#ECE8E1] focus:outline-none focus:border-[#00AEEF]"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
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
          : "bg-[#0F1923] border-[rgba(236,232,225,0.14)] text-[#ECE8E1]"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
