"use client";

import React from "react";
import { CATEGORY_STYLE, getMapSchematic } from "@/lib/maps";
import type { CompactUtilityCluster, WeaponRecord } from "@/lib/types";

interface TacticalMapSvgProps {
  mapName: string;
  clusters?: CompactUtilityCluster[];
  weaponRecords?: WeaponRecord[];
  timeWindow?: string;
  selectedCluster?: CompactUtilityCluster | null;
  onSelectCluster?: (c: CompactUtilityCluster) => void;
  selectedZone?: string | null;
  onSelectZone?: (zone: string | null) => void;
  showVectors?: boolean;
  mode?: "utility" | "operator";
}

export function TacticalMapSvg({
  mapName,
  clusters = [],
  weaponRecords = [],
  timeWindow = "all",
  selectedCluster,
  onSelectCluster,
  selectedZone,
  onSelectZone,
  showVectors = true,
  mode = "utility",
}: TacticalMapSvgProps) {
  const schematic = getMapSchematic(mapName);
  const wKey =
    timeWindow === "40-70s" || timeWindow === "70s+"
      ? "40s+"
      : timeWindow === "all"
        ? "0-20s"
        : timeWindow;

  // Aggregate clusters by visual bin to avoid overlapping SVG noise while preserving top hotspots
  const topClusters = React.useMemo(() => {
    const sorted = [...clusters].sort((a, b) => b.h - a.h);
    return sorted.slice(0, 140);
  }, [clusters]);

  const maxHits = React.useMemo(
    () => Math.max(1, ...topClusters.map((c) => c.h)),
    [topClusters]
  );

  return (
    <div className="relative w-full aspect-square max-h-[620px] bg-[#0B131B] border border-[rgba(236,232,225,0.14)] hud-chamfer overflow-hidden select-none">
      {/* Subtle HUD telemetry header inside map viewport */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2 pointer-events-none">
        <span className="px-2 py-0.5 text-[11px] font-display tracking-widest uppercase bg-[#0F1923]/90 border border-[#FF4655]/50 text-[#ECE8E1]">
          {schematic.displayName} // TACTICAL RADAR
        </span>
        <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#0F1923]/85 border border-[rgba(236,232,225,0.15)] text-[#8B97A4]">
          {mode === "utility"
            ? `${clusters.length.toLocaleString()} CLUSTERS`
            : `${weaponRecords.length} WEAPON ROUNDS`}
        </span>
      </div>

      {selectedZone && onSelectZone && (
        <button
          type="button"
          onClick={() => onSelectZone(null)}
          className="absolute top-3 right-3 z-10 px-2.5 py-1 text-[11px] font-mono-num bg-[#00AEEF]/20 border border-[#00AEEF] text-[#00AEEF] hover:bg-[#00AEEF]/30 transition cursor-pointer"
        >
          ZONE: {selectedZone} ×
        </button>
      )}

      <svg
        viewBox="0 0 1000 1000"
        className="w-full h-full"
        role="img"
        aria-label={`${schematic.displayName} tactical map`}
      >
        <defs>
          <radialGradient id="heat-crimson" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF4655" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FF4655" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="heat-cyan" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#00AEEF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="heat-purple" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="heat-amber" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="heat-teal" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
          </radialGradient>
          <marker
            id="arrow-head"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ECE8E1" fillOpacity="0.7" />
          </marker>
        </defs>

        {/* Tactical grid lines */}
        {Array.from({ length: 9 }).map((_, i) => {
          const p = (i + 1) * 100;
          return (
            <g key={p}>
              <line
                x1={p}
                y1={0}
                x2={p}
                y2={1000}
                stroke="rgba(236,232,225,0.045)"
                strokeWidth="1"
              />
              <line
                x1={0}
                y1={p}
                x2={1000}
                y2={p}
                stroke="rgba(236,232,225,0.045)"
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Connecting tactical lanes */}
        {schematic.lanes.map((lane, idx) => (
          <line
            key={idx}
            x1={lane.x1 * 1000}
            y1={lane.y1 * 1000}
            x2={lane.x2 * 1000}
            y2={lane.y2 * 1000}
            stroke="rgba(139,151,164,0.16)"
            strokeWidth="26"
            strokeLinecap="round"
          />
        ))}

        {/* Schematic zones (clickable Start/End zone filter) */}
        {schematic.zones.map((z) => {
          const isSelected = selectedZone === z.label;
          const fill =
            z.kind === "site"
              ? "rgba(255,70,85,0.07)"
              : z.kind === "spawn"
                ? "rgba(0,174,239,0.06)"
                : "rgba(236,232,225,0.04)";
          const stroke = isSelected
            ? "#00AEEF"
            : z.kind === "site"
              ? "rgba(255,70,85,0.38)"
              : "rgba(236,232,225,0.16)";
          return (
            <g
              key={z.label}
              onClick={() => onSelectZone?.(isSelected ? null : z.label)}
              className={onSelectZone ? "cursor-pointer" : undefined}
            >
              <rect
                x={z.nx * 1000}
                y={z.ny * 1000}
                width={z.w * 1000}
                height={z.h * 1000}
                rx={6}
                fill={fill}
                stroke={stroke}
                strokeWidth={isSelected ? 2.5 : 1.2}
                strokeDasharray={z.kind === "site" ? "6 4" : undefined}
              />
              <text
                x={(z.nx + z.w / 2) * 1000}
                y={(z.ny + z.h / 2) * 1000}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={z.kind === "site" ? "rgba(255,70,85,0.75)" : "rgba(236,232,225,0.42)"}
                fontSize={z.kind === "site" ? "20" : "15"}
                fontWeight="700"
                letterSpacing="2"
              >
                {z.label}
              </text>
            </g>
          );
        })}

        {/* Utility Heatmap + Cast -> Aim Vectors */}
        {mode === "utility" &&
          topClusters.map((c, idx) => {
            const style = CATEGORY_STYLE[c.cat] ?? CATEGORY_STYLE.placeable_sentinel;
            const gradId =
              c.cat === "placeable_sentinel"
                ? "url(#heat-crimson)"
                : c.cat === "recon"
                  ? "url(#heat-cyan)"
                  : c.cat === "smoke"
                    ? "url(#heat-purple)"
                    : c.cat === "stall"
                      ? "url(#heat-amber)"
                      : "url(#heat-teal)";
            const cx = c.cx * 1000;
            const cy = c.cy * 1000;
            const px = c.px * 1000;
            const py = c.py * 1000;
            const radius = 22 + (c.h / maxHits) * 34;
            const isSel = selectedCluster === c;

            return (
              <g
                key={`${c.gi}-${c.ab}-${c.cx}-${c.py}-${idx}`}
                onClick={() => onSelectCluster?.(c)}
                className="cursor-pointer group"
              >
                {/* Density heat halo around projected landing/setup zone */}
                <circle cx={px} cy={py} r={radius} fill={gradId} />

                {/* Visual Lineup Cue: Stand Origin -> Aim Projection */}
                {showVectors && Math.hypot(px - cx, py - cy) > 12 && (
                  <>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={px}
                      y2={py}
                      stroke={style.color}
                      strokeOpacity={isSel ? 0.95 : 0.42}
                      strokeWidth={isSel ? 2.5 : 1.4}
                      strokeDasharray="4 3"
                      markerEnd="url(#arrow-head)"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSel ? 5 : 3}
                      fill="#0F1923"
                      stroke={style.color}
                      strokeWidth="1.8"
                    />
                  </>
                )}

                {/* Projected Target Pin */}
                <circle
                  cx={px}
                  cy={py}
                  r={isSel ? 9 : 4.5 + (c.h / maxHits) * 4.5}
                  fill={style.color}
                  fillOpacity={isSel ? 1 : 0.85}
                  stroke={isSel ? "#ECE8E1" : "#0F1923"}
                  strokeWidth={isSel ? 2.5 : 1.5}
                />
                {c.h >= 3 && (
                  <text
                    x={px}
                    y={py + 1}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#ECE8E1"
                    fontSize="9"
                    fontWeight="700"
                    pointerEvents="none"
                  >
                    {c.h}
                  </text>
                )}
              </g>
            );
          })}

        {/* Operator / Sniper Posture Pins */}
        {mode === "operator" &&
          weaponRecords.slice(0, 180).map((r, idx) => {
            const win = r.windows[wKey] ?? Object.values(r.windows)[0];
            if (!win) return null;
            const x = win.nx * 1000;
            const y = win.ny * 1000;
            const isAgg = win.posture === "Aggressive Forward";
            const color = isAgg ? "#FF4655" : "#00AEEF";
            return (
              <g key={`${r.seriesId}-${r.gameId}-${r.roundNumber}-${r.playerId}-${idx}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={22}
                  fill={isAgg ? "url(#heat-crimson)" : "url(#heat-cyan)"}
                />
                <polygon
                  points={`${x},${y - 8} ${x + 7},${y} ${x},${y + 8} ${x - 7},${y}`}
                  fill={color}
                  stroke="#0F1923"
                  strokeWidth="1.5"
                />
                <title>
                  {`${r.playerName} (${r.agent.toUpperCase()}) • ${r.weapon.toUpperCase()} • ${win.posture} @ ${win.callout} • R${r.roundNumber}`}
                </title>
              </g>
            );
          })}
      </svg>
    </div>
  );
}
