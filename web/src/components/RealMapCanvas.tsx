"use client";

import React from "react";
import {
  AGENT_COLORS,
  CATEGORY_STYLE,
  formatAgentName,
  getAbilityIconUrl,
  getAgentIconUrl,
  getMapImageUrl,
  selectVisibleCallouts,
  type MapCallout,
} from "@/lib/assets";
import type { CompactUtilityCluster, WeaponRecord } from "@/lib/types";

interface RealMapCanvasProps {
  mapName: string;
  callouts?: MapCallout[];
  showCallouts?: boolean;
  clusters?: CompactUtilityCluster[];
  weaponRecords?: WeaponRecord[];
  abilityManifest?: Record<string, { icon: string }>;
  timeWindow?: string;
  selectedCluster?: CompactUtilityCluster | null;
  onSelectCluster?: (c: CompactUtilityCluster) => void;
  selectedWeapon?: WeaponRecord | null;
  onSelectWeapon?: (w: WeaponRecord) => void;
  showVectors?: boolean;
  mode?: "utility" | "operator";
  maxPins?: number;
}

export function RealMapCanvas({
  mapName,
  callouts = [],
  showCallouts = true,
  clusters = [],
  weaponRecords = [],
  abilityManifest = {},
  timeWindow = "0-20s",
  selectedCluster,
  onSelectCluster,
  selectedWeapon,
  onSelectWeapon,
  showVectors = true,
  mode = "utility",
  maxPins = 26,
}: RealMapCanvasProps) {
  const wKey =
    timeWindow === "40-70s" || timeWindow === "70s+"
      ? "40s+"
      : timeWindow === "all"
        ? "0-20s"
        : timeWindow;

  const topClusters = React.useMemo(() => {
    return [...clusters].sort((a, b) => b.h - a.h).slice(0, maxPins);
  }, [clusters, maxPins]);

  const visibleCallouts = React.useMemo(() => selectVisibleCallouts(callouts), [callouts]);

  return (
    /* TRUE SQUARE LOCK: prevents horizontal/vertical mismatch between map PNG and % coordinates */
    <div className="relative w-full max-w-[640px] aspect-square mx-auto bg-[#091118] border border-[rgba(236,232,225,0.14)] rounded-sm overflow-hidden select-none">
      <img
        src={getMapImageUrl(mapName)}
        alt={`${mapName} official minimap`}
        draggable={false}
        className="absolute inset-0 w-full h-full object-fill pointer-events-none opacity-92"
      />

      {showCallouts &&
        visibleCallouts.map((c) =>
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
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-1.5 py-0.5 rounded bg-[#091118]/75 text-[10px] font-display uppercase tracking-wider text-[#ECE8E1]/70 whitespace-nowrap"
            >
              {c.label}
            </div>
          )
        )}

      {/* SVG Layer: Light Agent-Colored Shaded AoE Regions + Accurate-Range Arrows */}
      <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full pointer-events-none">
        <defs>
          <marker
            id="cue-arrow-sm"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ECE8E1" fillOpacity="0.85" />
          </marker>
        </defs>

        {mode === "utility" &&
          topClusters.map((c, idx) => {
            const agColor = AGENT_COLORS[c.a] ?? (CATEGORY_STYLE[c.cat]?.color ?? "#00AEEF");
            const cx = c.cx * 1000;
            const cy = c.cy * 1000;
            const px = c.px * 1000;
            const py = c.py * 1000;
            const aoePx = Math.max(18, Math.min(95, (c.rad ?? 0.035) * 1000));
            const isSel = selectedCluster === c;
            const isCorridor = c.shp === "corridor";

            return (
              <g key={`aoe-${idx}`}>
                {isCorridor ? (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={px}
                    y2={py}
                    stroke={agColor}
                    strokeWidth={aoePx * 0.9}
                    strokeOpacity={isSel ? 0.34 : 0.16}
                    strokeLinecap="round"
                  />
                ) : (
                  <circle
                    cx={px}
                    cy={py}
                    r={aoePx}
                    fill={agColor}
                    fillOpacity={isSel ? 0.32 : 0.15}
                    stroke={agColor}
                    strokeOpacity={isSel ? 0.85 : 0.35}
                    strokeWidth={isSel ? 2 : 1}
                  />
                )}

                {showVectors && Math.hypot(px - cx, py - cy) > 14 && (
                  <>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={px}
                      y2={py}
                      stroke={agColor}
                      strokeWidth={isSel ? 2.5 : 1.6}
                      strokeOpacity={isSel ? 0.95 : 0.65}
                      strokeDasharray="4 3"
                      markerEnd="url(#cue-arrow-sm)"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={3.5}
                      fill="#091118"
                      stroke={agColor}
                      strokeWidth="1.8"
                    />
                  </>
                )}
              </g>
            );
          })}
      </svg>

      {/* Utility Mode Pins: Official Ability Icon + Agent Color Ring (Gold for Ultimates!) */}
      {mode === "utility" &&
        topClusters.map((c, idx) => {
          const agColor = c.ult ? "#FACC15" : AGENT_COLORS[c.a] ?? "#00AEEF";
          const iconUrl =
            getAbilityIconUrl(c.ab, c.a, abilityManifest) ?? getAgentIconUrl(c.a);
          const isSel = selectedCluster === c;
          return (
            <button
              key={`ab-pin-${c.gi}-${c.ab}-${idx}`}
              type="button"
              onClick={() => onSelectCluster?.(c)}
              title={`${c.abn} (${formatAgentName(c.a)} · ${c.p}) @ ${c.c} — ${c.h} casts across ${c.rc} rounds`}
              style={{
                left: `${c.px * 100}%`,
                top: `${c.py * 100}%`,
                borderColor: isSel ? "#FFFFFF" : agColor,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-[#091118]/95 p-1 shadow-lg transition-transform hover:scale-125 hover:z-20 cursor-pointer ${
                isSel ? "w-9 h-9 z-20 ring-2 ring-white/60 scale-110" : "w-7 h-7 z-10"
              }`}
            >
              <img
                src={iconUrl}
                alt={c.abn}
                draggable={false}
                className="w-full h-full object-contain"
              />
              {c.h > 1 && (
                <span
                  style={{ backgroundColor: agColor }}
                  className="absolute -bottom-1 -right-1 px-1 min-w-[15px] h-4 rounded-full text-[9px] font-mono-num font-bold text-[#091118] flex items-center justify-center border border-[#091118]"
                >
                  {c.h}
                </span>
              )}
            </button>
          );
        })}

      {/* Operator Mode Pins: Real Agent Face Markers */}
      {mode === "operator" &&
        weaponRecords.slice(0, 60).map((r, idx) => {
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
                borderColor: isSel ? "#FFFFFF" : ringColor,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-[#091118] shadow-lg transition-transform hover:scale-125 hover:z-20 cursor-pointer ${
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

      <div className="absolute top-3 left-3 px-2.5 py-1 bg-[#091118]/85 border border-[rgba(236,232,225,0.16)] rounded-sm pointer-events-none">
        <span className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
          {mapName}
        </span>
      </div>
    </div>
  );
}
