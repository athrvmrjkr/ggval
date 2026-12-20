"use client";

import React from "react";
import { AlertTriangle, Eye, Layers, MapPin } from "lucide-react";
import { TacticalMapSvg } from "./TacticalMapSvg";
import { CATEGORY_STYLE } from "@/lib/maps";
import type { CompactUtilityCluster, FilterState, GameMeta } from "@/lib/types";

interface UtilityRadarViewProps {
  filters: FilterState;
  onSelectMap: (m: string) => void;
  clusters: CompactUtilityCluster[];
  gamesMeta: GameMeta[];
  totalSampledRounds: number;
  loadingClusters: boolean;
}

export function UtilityRadarView({
  filters,
  onSelectMap,
  clusters,
  gamesMeta,
  totalSampledRounds,
  loadingClusters,
}: UtilityRadarViewProps) {
  const [selectedZone, setSelectedZone] = React.useState<string | null>(null);
  const [selectedCluster, setSelectedCluster] =
    React.useState<CompactUtilityCluster | null>(null);
  const [showVectors, setShowVectors] = React.useState(true);

  const activeMap = React.useMemo(() => {
    if (filters.map !== "all") return filters.map;
    // Pick map with highest utility volume under current filters
    const counts = new Map<string, number>();
    for (const c of clusters) {
      const m = gamesMeta[c.gi]?.map;
      if (m) counts.set(m, (counts.get(m) ?? 0) + c.h);
    }
    let best = "ascent";
    let bestN = -1;
    for (const [m, n] of counts.entries()) {
      if (n > bestN) {
        best = m;
        bestN = n;
      }
    }
    return best;
  }, [filters.map, clusters, gamesMeta]);

  const mapClusters = React.useMemo(() => {
    return clusters.filter((c) => {
      const gm = gamesMeta[c.gi];
      if (!gm || gm.map !== activeMap) return false;
      if (selectedZone) {
        const zToken = selectedZone.split(" ")[0].toLowerCase();
        const hitTarget = c.c.toLowerCase().includes(zToken);
        const hitCast = c.c.toLowerCase().includes(zToken);
        if (!hitTarget && !hitCast) return false;
      }
      return true;
    });
  }, [clusters, gamesMeta, activeMap, selectedZone]);

  // Top callout zones with exact hit & round counts
  const zoneRankings = React.useMemo(() => {
    const mapAgg = new Map<
      string,
      { callout: string; hits: number; rounds: number; topAbility: string; cat: string }
    >();
    for (const c of mapClusters) {
      const key = `${c.c}::${c.abn}`;
      const cur = mapAgg.get(key) ?? {
        callout: c.c,
        hits: 0,
        rounds: 0,
        topAbility: `${c.a.toUpperCase()} · ${c.abn}`,
        cat: c.cat,
      };
      cur.hits += c.h;
      cur.rounds += c.rc;
      mapAgg.set(key, cur);
    }
    return Array.from(mapAgg.values())
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 8);
  }, [mapClusters]);

  const availableMaps = React.useMemo(() => {
    const s = new Set<string>();
    for (const c of clusters) {
      const m = gamesMeta[c.gi]?.map;
      if (m) s.add(m);
    }
    return Array.from(s).sort();
  }, [clusters, gamesMeta]);

  const selectedMeta = selectedCluster ? gamesMeta[selectedCluster.gi] : null;

  return (
    <div className="space-y-4">
      {/* Map Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#16222F]/70 border border-[rgba(236,232,225,0.1)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] mr-1">
            ACTIVE MAP:
          </span>
          {(availableMaps.length > 0 ? availableMaps : ["ascent", "lotus", "haven"]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setSelectedCluster(null);
                setSelectedZone(null);
                onSelectMap(m);
              }}
              className={`px-2.5 py-1 text-[11px] font-display uppercase tracking-wider border cursor-pointer transition ${
                activeMap === m
                  ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
                  : "bg-[#0F1923] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowVectors((v) => !v)}
          className={`px-2.5 py-1 text-[11px] font-mono-num border flex items-center gap-1.5 cursor-pointer ${
            showVectors
              ? "bg-[#00AEEF]/15 border-[#00AEEF]/60 text-[#00AEEF]"
              : "bg-[#0F1923] border-[rgba(236,232,225,0.12)] text-[#8B97A4]"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          Aim Vectors: {showVectors ? "ON" : "OFF"}
        </button>
      </div>

      {loadingClusters ? (
        <div className="p-10 text-center border border-[rgba(236,232,225,0.12)] bg-[#16222F]/60 font-mono-num text-sm text-[#8B97A4]">
          Loading 50,895 spatial utility clusters...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Tactical Map Radar */}
          <div className="lg:col-span-7 space-y-2">
            <TacticalMapSvg
              mapName={activeMap}
              clusters={mapClusters}
              selectedCluster={selectedCluster}
              onSelectCluster={setSelectedCluster}
              selectedZone={selectedZone}
              onSelectZone={setSelectedZone}
              showVectors={showVectors}
              mode="utility"
            />
            <div className="flex flex-wrap items-center justify-between text-[11px] text-[#8B97A4] font-mono-num px-1">
              <span>Tip: Click any map site/zone box to filter, or click a pin for exact evidence.</span>
              <span>Hollow dot = Cast Stand · Solid dot = Projected Target</span>
            </div>
          </div>

          {/* Evidence Inspector & Zone Frequency Drawer */}
          <div className="lg:col-span-5 space-y-4">
            {/* Selected Pin Evidence Card */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#00AEEF] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  Evidence Inspector
                </h3>
                {selectedCluster && (
                  <span
                    className="px-2 py-0.5 text-[10px] font-display uppercase"
                    style={{
                      color: (CATEGORY_STYLE[selectedCluster.cat] ?? CATEGORY_STYLE.placeable_sentinel).color,
                      backgroundColor: (CATEGORY_STYLE[selectedCluster.cat] ?? CATEGORY_STYLE.placeable_sentinel).bg,
                    }}
                  >
                    {(CATEGORY_STYLE[selectedCluster.cat] ?? CATEGORY_STYLE.placeable_sentinel).label}
                  </span>
                )}
              </div>

              {selectedCluster && selectedMeta ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-baseline justify-between border-b border-[rgba(236,232,225,0.1)] pb-2">
                    <div>
                      <div className="text-base font-display uppercase font-bold text-[#ECE8E1]">
                        {selectedCluster.p} ({selectedCluster.a.toUpperCase()}) — {selectedCluster.abn}
                      </div>
                      <div className="text-[#8B97A4]">
                        {selectedCluster.t} · {selectedCluster.s.toUpperCase()} · {selectedCluster.tb}
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-lg font-bold text-[#FF4655]">{selectedCluster.h} casts</div>
                      <div className="text-[11px] text-[#8B97A4]">across {selectedCluster.rc} round(s)</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-mono-num text-[11px]">
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)]">
                      <span className="text-[#8B97A4] block">TARGET ZONE</span>
                      <span className="text-[#ECE8E1] font-semibold">{selectedCluster.c}</span>
                    </div>
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)]">
                      <span className="text-[#8B97A4] block">MATCHUP</span>
                      <span className="text-[#ECE8E1] truncate block">{selectedMeta.matchup}</span>
                    </div>
                    <div className="bg-[#0F1923] p-2 border border-[rgba(236,232,225,0.08)] col-span-2">
                      <span className="text-[#8B97A4] block">TOURNAMENT & PATCH</span>
                      <span className="text-[#ECE8E1]">
                        {selectedMeta.event} ({selectedMeta.year}) · Patch {selectedMeta.patch || "N/A"}
                      </span>
                    </div>
                  </div>

                  {selectedCluster.lr && (
                    <div className="flex items-start gap-2 p-2 bg-[#F59E0B]/10 border border-[#F59E0B]/40 text-[11px] text-[#F59E0B]">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        1 Hz Movement Sampling (VCT Americas 2025): position interpolated from 1s intervals; treat micro-coordinates with lower spatial precision.
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#8B97A4]">
                  Click any utility hotspot pin on the {activeMap.toUpperCase()} radar to inspect player attribution, match source, aim vector, and round sample evidence.
                </p>
              )}
            </div>

            {/* Top Utility Callout Zones Table */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#FF4655]" />
                  Top Setup Zones ({activeMap.toUpperCase()})
                </h3>
                <span className="text-[11px] font-mono-num text-[#8B97A4]">
                  {totalSampledRounds} sampled rounds
                </span>
              </div>

              {zoneRankings.length === 0 ? (
                <p className="text-xs text-[#8B97A4]">
                  No utility clusters match the current filters on {activeMap.toUpperCase()}. Try widening Time Window or Category.
                </p>
              ) : (
                <div className="space-y-2">
                  {zoneRankings.map((zr) => {
                    const st = CATEGORY_STYLE[zr.cat] ?? CATEGORY_STYLE.placeable_sentinel;
                    const maxZoneHits = zoneRankings[0]?.hits || 1;
                    return (
                      <div key={`${zr.callout}-${zr.topAbility}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <div className="truncate pr-2">
                            <span className="font-semibold text-[#ECE8E1]">{zr.callout}</span>
                            <span className="text-[#8B97A4] ml-1.5 font-mono-num text-[11px]">
                              {zr.topAbility}
                            </span>
                          </div>
                          <span className="font-mono-num text-[#ECE8E1] shrink-0">
                            {zr.hits} casts <span className="text-[#8B97A4]">({zr.rounds}r)</span>
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#0F1923] overflow-hidden">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.max(8, (zr.hits / maxZoneHits) * 100)}%`,
                              backgroundColor: st.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
