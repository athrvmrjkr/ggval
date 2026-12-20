"use client";

import React from "react";
import { CATEGORY_STYLE, formatAgentName, getAgentIconUrl, getMapImageUrl, type MapCallout } from "@/lib/assets";
import type { CompactUtilityCluster, WeaponRecord } from "@/lib/types";

interface RealMapCanvasProps {
  mapName: string;
  callouts?: MapCallout[];
  showCallouts?: boolean;
  clusters?: CompactUtilityCluster[];
  weaponRecords?: WeaponRecord[];
  timeWindow?: string;
  selectedCluster?: CompactUtilityCluster | null;
  onSelectCluster?: (c: CompactUtilityCluster) => void;
  selectedWeapon?: WeaponRecord | null;
  onSelectWeapon?: (w: WeaponRecord) => void;
  showVectors?: boolean;
  mode?: "utility" | "operator";
}

export function RealMapCanvas({
  mapName,
  callouts = [],
  showCallouts = true,
  clusters = [],
  weaponRecords = [],
  timeWindow = "0-20s",
  selectedCluster,
  onSelectCluster,
  selectedWeapon,
  onSelectWeapon,
  showVectors = true,
  mode = "utility",
}: RealMapCanvasProps) {
  const wKey =
    timeWindow === "40-70s" || timeWindow === "70s+"
      ? "40s+"
      : timeWindow === "all"
        ? "0-20s"
        : timeWindow;

  const topClusters = React.useMemo(() => {
    return [...clusters].sort((a, b) => b.h - a.h).slice(0, 65);
  }, [clusters]);

  // Deduplicate key callouts so map labels never overlap
  const visibleCallouts = React.useMemo(() => {
    const out: MapCallout[] = [];
    for (const c of callouts) {
      const tooClose = out.some(
        (o) => Math.hypot(o.nx - c.nx, o.ny - c.ny) < 0.11
      );
      if (!tooClose) out.push(c);
    }
    return out;
  }, [callouts]);

  return (
    <div className="relative w-full aspect-square max-h-[660px] bg-[#091118] border border-[rgba(236,232,225,0.14)] rounded-sm overflow-hidden select-none">
      {/* Real VALORANT Minimap Image */}
      <img
        src={getMapImageUrl(mapName)}
        alt={`${mapName} official minimap`}
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-90"
      />

      {/* Official Callout Labels (subtle, non-intrusive) */}
      {showCallouts &&
        visibleCallouts.map((c) => (
          <div
            key={`${c.label}-${c.nx}-${c.ny}`}
            style={{ left: `${c.nx * 100}%`, top: `${c.ny * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-[#091118]/75 text-[10px] font-display uppercase tracking-wider text-[#ECE8E1]/70 whitespace-nowrap"
          >
            {c.label}
          </div>
        ))}

      {/* SVG Layer for Aim Vectors & Heat Halos */}
      <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full pointer-events-none">
        <defs>
          <marker
            id="cue-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ECE8E1" fillOpacity="0.85" />
          </marker>
        </defs>

        {mode === "utility" &&
          topClusters.map((c, idx) => {
            const st = CATEGORY_STYLE[c.cat] ?? CATEGORY_STYLE.placeable_sentinel;
            const cx = c.cx * 1000;
            const cy = c.cy * 1000;
            const px = c.px * 1000;
            const py = c.py * 1000;
            const isSel = selectedCluster === c;
            return (
              <g key={`vec-${idx}`}>
                <circle
                  cx={px}
                  cy={py}
                  r={isSel ? 34 : 22}
                  fill={st.color}
                  fillOpacity={isSel ? 0.28 : 0.14}
                />
                {showVectors && Math.hypot(px - cx, py - cy) > 14 && (
                  <>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={px}
                      y2={py}
                      stroke={st.color}
                      strokeWidth={isSel ? 3 : 1.8}
                      strokeOpacity={isSel ? 0.95 : 0.6}
                      strokeDasharray="5 4"
                      markerEnd="url(#cue-arrow)"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill="#091118"
                      stroke={st.color}
                      strokeWidth="2"
                    />
                  </>
                )}
              </g>
            );
          })}
      </svg>

      {/* Real Agent Face Markers (Utility Mode) */}
      {mode === "utility" &&
        topClusters.map((c, idx) => {
          const st = CATEGORY_STYLE[c.cat] ?? CATEGORY_STYLE.placeable_sentinel;
          const isSel = selectedCluster === c;
          return (
            <button
              key={`pin-${c.gi}-${c.ab}-${idx}`}
              type="button"
              onClick={() => onSelectCluster?.(c)}
              title={`${c.p} (${formatAgentName(c.a)}) · ${c.abn} @ ${c.c} (${c.h} casts across ${c.rc} rounds)`}
              style={{
                left: `${c.px * 100}%`,
                top: `${c.py * 100}%`,
                borderColor: isSel ? "#ECE8E1" : st.color,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-[#0F1923] shadow-lg transition-transform hover:scale-125 hover:z-20 cursor-pointer ${
                isSel ? "w-9 h-9 z-20 ring-2 ring-white/60 scale-110" : "w-7 h-7 z-10"
              }`}
            >
              <img
                src={getAgentIconUrl(c.a)}
                alt={c.a}
                draggable={false}
                className="w-full h-full rounded-full object-cover"
              />
              {c.h > 1 && (
                <span
                  style={{ backgroundColor: st.color }}
                  className="absolute -bottom-1 -right-1 px-1 min-w-[16px] h-4 rounded-full text-[9px] font-mono-num font-bold text-[#0F1923] flex items-center justify-center border border-[#0F1923]"
                >
                  {c.h}
                </span>
              )}
            </button>
          );
        })}

      {/* Real Agent Face Markers (Operator / Sniper Mode) */}
      {mode === "operator" &&
        weaponRecords.slice(0, 120).map((r, idx) => {
          const win = r.windows[wKey] ?? Object.values(r.windows)[0];
          if (!win) return null;
          const isAgg = win.posture === "Aggressive Forward";
          const ringColor = isAgg ? "#FF4655" : "#00AEEF";
          const isSel = selectedWeapon === r;
          return (
            <button
              key={`op-${r.seriesId}-${r.roundNumber}-${r.playerId}-${idx}`}
              type="button"
              onClick={() => onSelectWeapon?.(r)}
              title={`${r.playerName} (${formatAgentName(r.agent)}) · ${r.weapon.toUpperCase()} · ${win.posture} @ ${win.callout}`}
              style={{
                left: `${win.nx * 100}%`,
                top: `${win.ny * 100}%`,
                borderColor: isSel ? "#ECE8E1" : ringColor,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-[#0F1923] shadow-lg transition-transform hover:scale-125 hover:z-20 cursor-pointer ${
                isSel ? "w-9 h-9 z-20 scale-110" : "w-7 h-7 z-10"
              }`}
            >
              <img
                src={getAgentIconUrl(r.agent)}
                alt={r.agent}
                draggable={false}
                className="w-full h-full rounded-full object-cover"
              />
            </button>
          );
        })}

      {/* Top-left minimal map badge */}
      <div className="absolute top-3 left-3 px-2.5 py-1 bg-[#091118]/85 border border-[rgba(236,232,225,0.16)] rounded-sm pointer-events-none">
        <span className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
          {mapName}
        </span>
      </div>
    </div>
  );
}
